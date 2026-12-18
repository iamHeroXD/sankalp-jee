import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getIsoWeekKey, getIstDateKey } from "@/lib/utils";
import { awardXpIdempotent } from "@/lib/xp/engine";
import type { ChallengeRecord } from "@/types/domain";

export function getChallengePeriodKey(
  challengeType: "daily" | "weekly",
  referenceDate: Date = new Date()
): string {
  return challengeType === "daily"
    ? getIstDateKey(referenceDate)
    : getIsoWeekKey(referenceDate);
}

export function getWeekStartIstIso(referenceDate: Date = new Date()): string {
  const istDateStr = getIstDateKey(referenceDate);
  const [y, m, d] = istDateStr.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  const dayOfWeek = utc.getUTCDay(); // 0=Sun..6=Sat
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  utc.setUTCDate(utc.getUTCDate() + diffToMonday);
  return utc.toISOString().slice(0, 10);
}

export interface ChallengeEvalInput {
  metricType: string;
  subjectSlug: string | null;
  activityType: string | null;
  goalValue: number;
  sessionsInPeriod: Array<{
    subjectSlug: string;
    activityType: string;
    validatedSeconds: number;
    statDate: string;
  }>;
  todayGoalMet: boolean;
}

export function evaluateChallengeProgress(input: ChallengeEvalInput): {
  progress: number;
  isCompleted: boolean;
} {
  const { metricType, subjectSlug, activityType, goalValue, sessionsInPeriod, todayGoalMet } =
    input;

  let progress = 0;

  switch (metricType) {
    case "subject_sessions": {
      progress = sessionsInPeriod.filter(
        (s) =>
          (!subjectSlug || s.subjectSlug === subjectSlug) &&
          (!activityType || s.activityType === activityType)
      ).length;
      break;
    }
    case "subject_minutes": {
      const secs = sessionsInPeriod
        .filter(
          (s) =>
            (!subjectSlug || s.subjectSlug === subjectSlug) &&
            (!activityType || s.activityType === activityType)
        )
        .reduce((sum, s) => sum + s.validatedSeconds, 0);
      progress = Math.floor(secs / 60);
      break;
    }
    case "total_sessions": {
      progress = sessionsInPeriod.length;
      break;
    }
    case "total_minutes": {
      const secs = sessionsInPeriod.reduce((sum, s) => sum + s.validatedSeconds, 0);
      progress = Math.floor(secs / 60);
      break;
    }
    case "daily_goal_met": {
      progress = todayGoalMet ? 1 : 0;
      break;
    }
    case "all_subjects_studied": {
      const uniqueSubjects = new Set(sessionsInPeriod.map((s) => s.subjectSlug));
      progress = uniqueSubjects.size;
      break;
    }
    case "active_days": {
      const uniqueDays = new Set(sessionsInPeriod.map((s) => s.statDate));
      progress = uniqueDays.size;
      break;
    }
    case "revision_sessions": {
      progress = sessionsInPeriod.filter((s) => s.activityType === "Revision").length;
      break;
    }
    default:
      progress = 0;
  }

  return {
    progress: Math.min(goalValue, Math.max(0, progress)),
    isCompleted: progress >= goalValue,
  };
}

export async function syncUserChallenges(
  userId: string,
  referenceDate: Date = new Date()
): Promise<{ completedNow: string[]; challenges: ChallengeRecord[] }> {
  const admin = createSupabaseAdminClient();
  const todayKey = getIstDateKey(referenceDate);
  const weekKey = getIsoWeekKey(referenceDate);
  const weekStartDate = getWeekStartIstIso(referenceDate);

  // Fetch active challenges for today's date window
  const [{ data: challenges }, { data: subjects }, { data: recentSessions }, { data: todayStat }] =
    await Promise.all([
      admin
        .from("challenges")
        .select("*")
        .eq("is_active", true)
        .lte("start_date", todayKey)
        .gte("end_date", todayKey)
        .order("challenge_type", { ascending: true }),
      admin.from("subjects").select("id, slug"),
      admin
        .from("study_sessions")
        .select("id, subject_id, activity_type, validated_seconds, ended_at")
        .eq("user_id", userId)
        .eq("status", "completed")
        .gte("validated_seconds", 60)
        .gte("ended_at", `${weekStartDate}T00:00:00+05:30`),
      admin
        .from("daily_stats")
        .select("goal_met")
        .eq("user_id", userId)
        .eq("stat_date", todayKey)
        .maybeSingle(),
    ]);

  const subjectSlugById = new Map((subjects ?? []).map((s) => [s.id, s.slug]));
  const normalizedSessions = (recentSessions ?? []).map((s) => ({
    subjectSlug: subjectSlugById.get(s.subject_id) ?? "unknown",
    activityType: s.activity_type as string,
    validatedSeconds: s.validated_seconds ?? 0,
    statDate: s.ended_at ? getIstDateKey(new Date(s.ended_at)) : todayKey,
  }));

  const dailySessions = normalizedSessions.filter((s) => s.statDate === todayKey);
  const todayGoalMet = Boolean(todayStat?.goal_met);

  const { data: existingRows } = await admin
    .from("user_challenges")
    .select("*")
    .eq("user_id", userId)
    .in("period_key", [todayKey, weekKey]);

  const existingByComposite = new Map(
    (existingRows ?? []).map((r) => [`${r.challenge_id}:${r.period_key}`, r])
  );

  const completedNow: string[] = [];
  const results: ChallengeRecord[] = [];

  for (const ch of challenges ?? []) {
    const periodKey = ch.challenge_type === "daily" ? todayKey : weekKey;
    const pool = ch.challenge_type === "daily" ? dailySessions : normalizedSessions;

    const { progress, isCompleted } = evaluateChallengeProgress({
      metricType: ch.metric_type,
      subjectSlug: ch.subject_slug,
      activityType: ch.activity_type,
      goalValue: ch.goal_value,
      sessionsInPeriod: pool,
      todayGoalMet,
    });

    const existing = existingByComposite.get(`${ch.id}:${periodKey}`);
    const wasCompleted = Boolean(existing?.is_completed);
    const alreadyClaimed = Boolean(existing?.reward_claimed);

    if (
      !existing ||
      existing.progress !== progress ||
      existing.is_completed !== isCompleted
    ) {
      await admin.from("user_challenges").upsert(
        {
          user_id: userId,
          challenge_id: ch.id,
          period_key: periodKey,
          progress,
          is_completed: isCompleted,
          completed_at: isCompleted
            ? existing?.completed_at ?? new Date().toISOString()
            : null,
          reward_claimed: alreadyClaimed || isCompleted,
          reward_claimed_at:
            alreadyClaimed || isCompleted
              ? existing?.reward_claimed_at ?? new Date().toISOString()
              : null,
        },
        { onConflict: "user_id,challenge_id,period_key" }
      );
    }

    let rewardClaimed = alreadyClaimed;

    // Idempotent automatic reward on completion
    if (isCompleted && !alreadyClaimed) {
      const awardRes = await awardXpIdempotent({
        userId,
        amount: ch.xp_reward,
        sourceType: "challenge",
        sourceId: ch.id,
        description: `Completed ${ch.challenge_type} challenge: ${ch.title}`,
        idempotencyKey: `challenge:${userId}:${ch.id}:${periodKey}`,
      });
      rewardClaimed = true;
      if (awardRes.awarded && !wasCompleted) {
        completedNow.push(ch.title);
        await admin.from("notifications").insert({
          user_id: userId,
          type: "challenge",
          title: `Challenge Completed: ${ch.title}`,
          body: `You earned +${ch.xp_reward} XP for completing this ${ch.challenge_type} challenge.`,
          href: "/challenges",
        });
      }
    }

    results.push({
      id: ch.id,
      slug: ch.slug,
      title: ch.title,
      description: ch.description,
      challenge_type: ch.challenge_type,
      metric_type: ch.metric_type,
      subject_slug: ch.subject_slug,
      activity_type: ch.activity_type,
      goal_value: ch.goal_value,
      xp_reward: ch.xp_reward,
      start_date: ch.start_date,
      end_date: ch.end_date,
      progress,
      is_completed: isCompleted,
      reward_claimed: rewardClaimed,
      period_key: periodKey,
    });
  }

  return { completedNow, challenges: results };
}
