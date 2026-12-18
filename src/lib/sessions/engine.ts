import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getIstDateKey } from "@/lib/utils";
import {
  awardXpIdempotent,
  calculateSessionXp,
  evaluateAndUnlockAchievements,
  getXpRulesFromDb,
  type XpRulesConfig,
} from "@/lib/xp/engine";
import { syncUserChallenges } from "@/lib/challenges/engine";
import { recalculateUserLeaderboardEntries } from "@/lib/ranking/engine";
import type { StudySessionRecord } from "@/types/domain";

/**
 * Pure server-timestamp elapsed seconds calculation.
 * Never trusts client timers or setInterval counts.
 */
export function computeSessionElapsedSeconds(
  session: Pick<
    StudySessionRecord,
    "status" | "accumulated_seconds" | "active_segment_started_at" | "planned_duration_seconds"
  >,
  nowMs: number = Date.now()
): number {
  let total = Math.max(0, session.accumulated_seconds || 0);
  if (session.status === "active" && session.active_segment_started_at) {
    const segStartMs = new Date(session.active_segment_started_at).getTime();
    if (!Number.isNaN(segStartMs) && nowMs > segStartMs) {
      total += Math.floor((nowMs - segStartMs) / 1000);
    }
  }
  return total;
}

export async function getActiveSessionForUser(userId: string): Promise<{
  session: StudySessionRecord | null;
  elapsedSeconds: number;
  serverNow: string;
}> {
  const admin = createSupabaseAdminClient();
  const { data: activeSession } = await admin
    .from("study_sessions")
    .select(
      `
      *,
      subject:subjects(id, slug, name, short_code, accent_token),
      chapter:chapters(id, slug, name, branch)
    `
    )
    .eq("user_id", userId)
    .in("status", ["active", "paused"])
    .maybeSingle();

  const nowMs = Date.now();
  const elapsedSeconds = activeSession
    ? computeSessionElapsedSeconds(activeSession as StudySessionRecord, nowMs)
    : 0;

  return {
    session: (activeSession as StudySessionRecord | null) ?? null,
    elapsedSeconds,
    serverNow: new Date(nowMs).toISOString(),
  };
}

/**
 * Validates and bounds server-computed duration against anti-cheat caps and planned timer limits.
 */
export function validateSessionDuration(
  rawElapsedSeconds: number,
  plannedDurationSeconds: number | null,
  rules: XpRulesConfig
): {
  validatedSeconds: number;
  isFlagged: boolean;
  flagReason: string | null;
} {
  let validated = Math.max(0, Math.floor(rawElapsedSeconds));
  let isFlagged = false;
  let flagReason: string | null = null;

  // For timed countdown modes (Pomodoro / Deep Focus / Extended / Custom),
  // cap validated duration at planned_duration_seconds + 120s grace if browser slept slightly past end.
  if (plannedDurationSeconds && validated > plannedDurationSeconds + 120) {
    validated = plannedDurationSeconds;
  }

  // Flag abnormally long single sessions (> 6 hours by default) for review without auto-banning
  const suspiciousSeconds = rules.suspicious_session_minutes * 60;
  if (validated > suspiciousSeconds) {
    isFlagged = true;
    flagReason = `Single session exceeded ${rules.suspicious_session_minutes} minutes.`;
    validated = suspiciousSeconds;
  }

  return { validatedSeconds: validated, isFlagged, flagReason };
}

export function computeNextStreak(params: {
  lastStudyDate: string | null;
  currentStreak: number;
  longestStreak: number;
  todayKey: string;
}): { currentStreak: number; longestStreak: number; lastStudyDate: string } {
  const { lastStudyDate, currentStreak, longestStreak, todayKey } = params;
  if (!lastStudyDate) {
    const next = 1;
    return { currentStreak: next, longestStreak: Math.max(longestStreak, next), lastStudyDate: todayKey };
  }
  if (lastStudyDate === todayKey) {
    const next = Math.max(1, currentStreak);
    return { currentStreak: next, longestStreak: Math.max(longestStreak, next), lastStudyDate: todayKey };
  }

  const prevMs = new Date(`${lastStudyDate}T00:00:00Z`).getTime();
  const todayMs = new Date(`${todayKey}T00:00:00Z`).getTime();
  const diffDays = Math.round((todayMs - prevMs) / 86400000);

  const next = diffDays === 1 ? currentStreak + 1 : 1;
  return {
    currentStreak: next,
    longestStreak: Math.max(longestStreak, next),
    lastStudyDate: todayKey,
  };
}

export interface FinishSessionResult {
  session: StudySessionRecord;
  xpEarned: number;
  dailyGoalBonusXp: number;
  completedChallenges: string[];
  unlockedAchievements: string[];
  todayTotalMinutes: number;
  dailyTargetMinutes: number;
  newTotalXp: number;
  newLevel: string;
}

export async function completeStudySession(params: {
  userId: string;
  sessionId: string;
  notes?: string;
}): Promise<FinishSessionResult> {
  const admin = createSupabaseAdminClient();
  const now = new Date();
  const nowIso = now.toISOString();
  const todayKey = getIstDateKey(now);

  // Fetch session owned by user
  const { data: session, error: sessErr } = await admin
    .from("study_sessions")
    .select(
      `
      *,
      subject:subjects(id, slug, name, short_code, accent_token),
      chapter:chapters(id, slug, name, branch)
    `
    )
    .eq("id", params.sessionId)
    .eq("user_id", params.userId)
    .single();

  if (sessErr || !session) {
    throw new Error("Active session not found.");
  }

  if (session.status === "completed") {
    throw new Error("This session has already been completed.");
  }
  if (session.status === "cancelled") {
    throw new Error("Cancelled sessions cannot be completed.");
  }

  const rules = await getXpRulesFromDb();
  const rawElapsed = computeSessionElapsedSeconds(session as StudySessionRecord, now.getTime());
  const { validatedSeconds, isFlagged, flagReason } = validateSessionDuration(
    rawElapsed,
    session.planned_duration_seconds,
    rules
  );

  // Atomic conditional status transition so concurrent finish requests cannot double-reward
  const { data: updatedSession, error: updateErr } = await admin
    .from("study_sessions")
    .update({
      status: "completed",
      ended_at: nowIso,
      active_segment_started_at: null,
      paused_at: null,
      accumulated_seconds: rawElapsed,
      validated_seconds: validatedSeconds,
      notes: params.notes !== undefined ? params.notes : session.notes,
      is_flagged: isFlagged,
      flag_reason: flagReason,
    })
    .eq("id", params.sessionId)
    .eq("user_id", params.userId)
    .in("status", ["active", "paused"])
    .select(
      `
      *,
      subject:subjects(id, slug, name, short_code, accent_token),
      chapter:chapters(id, slug, name, branch)
    `
    )
    .maybeSingle();

  if (updateErr || !updatedSession) {
    throw new Error("Session was already finalized.");
  }

  // Fetch profile & today's daily_stats
  const [{ data: profile }, { data: existingDaily }] = await Promise.all([
    admin.from("profiles").select("*").eq("id", params.userId).single(),
    admin
      .from("daily_stats")
      .select("*")
      .eq("user_id", params.userId)
      .eq("stat_date", todayKey)
      .maybeSingle(),
  ]);

  const dailyTargetMinutes = profile?.daily_target_minutes ?? 240;
  const alreadyEligibleToday = existingDaily?.eligible_seconds ?? 0;

  const { eligibleSeconds, xpAmount } = calculateSessionXp(
    validatedSeconds,
    alreadyEligibleToday,
    rules
  );

  const subjectSlug =
    (updatedSession.subject as { slug?: string } | null)?.slug ?? "physics";

  const nextTotalSeconds = (existingDaily?.total_seconds ?? 0) + validatedSeconds;
  const nextEligibleSeconds = alreadyEligibleToday + eligibleSeconds;
  const nextSessionCount =
    (existingDaily?.session_count ?? 0) + (validatedSeconds >= rules.min_session_minutes * 60 ? 1 : 0);

  const phyAdd = subjectSlug === "physics" ? eligibleSeconds : 0;
  const chemAdd = subjectSlug === "chemistry" ? eligibleSeconds : 0;
  const mathAdd = subjectSlug === "mathematics" ? eligibleSeconds : 0;
  const goalMet = Math.floor(nextEligibleSeconds / 60) >= dailyTargetMinutes;

  // Award session XP idempotently
  let sessionXpAwarded = 0;
  let newTotalXp = profile?.total_xp ?? 0;
  let newLevel = profile?.level ?? "Beginner";

  if (xpAmount > 0) {
    const res = await awardXpIdempotent({
      userId: params.userId,
      amount: xpAmount,
      sourceType: "session",
      sourceId: updatedSession.id,
      description: `Completed ${Math.floor(eligibleSeconds / 60)}m ${updatedSession.subject?.name ?? "study"} session`,
      idempotencyKey: `session:${updatedSession.id}`,
    });
    sessionXpAwarded = res.awarded ? xpAmount : 0;
    newTotalXp = res.newTotalXp;
    newLevel = res.newLevel;

    await admin
      .from("study_sessions")
      .update({ xp_awarded: xpAmount })
      .eq("id", updatedSession.id);
  }

  // Daily Goal bonus XP (once per day)
  let dailyGoalBonusXp = 0;
  let goalXpAwarded = Boolean(existingDaily?.goal_xp_awarded);
  if (goalMet && !goalXpAwarded && rules.daily_goal_bonus_xp > 0) {
    const bonusRes = await awardXpIdempotent({
      userId: params.userId,
      amount: rules.daily_goal_bonus_xp,
      sourceType: "daily_goal",
      sourceId: null,
      description: `Reached daily focus target (${dailyTargetMinutes}m) on ${todayKey}`,
      idempotencyKey: `daily_goal:${params.userId}:${todayKey}`,
    });
    if (bonusRes.awarded) {
      dailyGoalBonusXp = rules.daily_goal_bonus_xp;
      newTotalXp = bonusRes.newTotalXp;
      newLevel = bonusRes.newLevel;
    }
    goalXpAwarded = true;
  }

  // Upsert daily_stats
  await admin.from("daily_stats").upsert(
    {
      user_id: params.userId,
      stat_date: todayKey,
      total_seconds: nextTotalSeconds,
      eligible_seconds: nextEligibleSeconds,
      session_count: nextSessionCount,
      physics_seconds: (existingDaily?.physics_seconds ?? 0) + phyAdd,
      chemistry_seconds: (existingDaily?.chemistry_seconds ?? 0) + chemAdd,
      mathematics_seconds: (existingDaily?.mathematics_seconds ?? 0) + mathAdd,
      target_minutes: dailyTargetMinutes,
      goal_met: goalMet,
      goal_xp_awarded: goalXpAwarded,
      xp_earned: (existingDaily?.xp_earned ?? 0) + sessionXpAwarded + dailyGoalBonusXp,
    },
    { onConflict: "user_id,stat_date" }
  );

  // Update streak if session met minimum threshold
  if (validatedSeconds >= rules.min_session_minutes * 60 && profile) {
    const streakUpdate = computeNextStreak({
      lastStudyDate: profile.last_study_date,
      currentStreak: profile.current_streak,
      longestStreak: profile.longest_streak,
      todayKey,
    });
    await admin
      .from("profiles")
      .update({
        current_streak: streakUpdate.currentStreak,
        longest_streak: streakUpdate.longestStreak,
        last_study_date: streakUpdate.lastStudyDate,
      })
      .eq("id", params.userId);
  }

  // Update room presence if session was linked to a room
  if (updatedSession.room_id) {
    const { data: member } = await admin
      .from("room_members")
      .select("session_minutes_in_room")
      .eq("room_id", updatedSession.room_id)
      .eq("user_id", params.userId)
      .maybeSingle();

    if (member) {
      await admin
        .from("room_members")
        .update({
          is_focusing: false,
          current_subject: null,
          session_minutes_in_room:
            (member.session_minutes_in_room ?? 0) + Math.floor(eligibleSeconds / 60),
          last_active_at: nowIso,
        })
        .eq("room_id", updatedSession.room_id)
        .eq("user_id", params.userId);
    }
  } else {
    // Clear any lingering room focus flags for this user
    await admin
      .from("room_members")
      .update({ is_focusing: false, current_subject: null, last_active_at: nowIso })
      .eq("user_id", params.userId)
      .eq("is_focusing", true);
  }

  // Sync challenges, unlock achievements, and refresh leaderboard entries
  const { completedNow } = await syncUserChallenges(params.userId, now);
  const unlockedAchievements = await evaluateAndUnlockAchievements(params.userId);
  await recalculateUserLeaderboardEntries(params.userId, now);

  // Read latest profile totals after challenge/achievement awards
  const { data: refreshedProfile } = await admin
    .from("profiles")
    .select("total_xp, level")
    .eq("id", params.userId)
    .single();

  return {
    session: {
      ...(updatedSession as StudySessionRecord),
      xp_awarded: xpAmount,
    },
    xpEarned: sessionXpAwarded,
    dailyGoalBonusXp,
    completedChallenges: completedNow,
    unlockedAchievements,
    todayTotalMinutes: Math.floor(nextEligibleSeconds / 60),
    dailyTargetMinutes,
    newTotalXp: refreshedProfile?.total_xp ?? newTotalXp,
    newLevel: refreshedProfile?.level ?? newLevel,
  };
}
