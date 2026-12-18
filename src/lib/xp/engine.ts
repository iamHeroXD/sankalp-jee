import { LEVEL_THRESHOLDS } from "@/constants/jee";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { AspirantLevel } from "@/types/domain";

export interface XpRulesConfig {
  xp_per_minute: number;
  min_session_minutes: number;
  daily_eligible_cap_minutes: number;
  suspicious_session_minutes: number;
  daily_goal_bonus_xp: number;
}

export const DEFAULT_XP_RULES: XpRulesConfig = {
  xp_per_minute: 1,
  min_session_minutes: 1,
  daily_eligible_cap_minutes: 960, // 16 hours/day max eligible
  suspicious_session_minutes: 360, // 6+ hours single session flagged for review
  daily_goal_bonus_xp: 40,
};

export function computeLevelForXp(totalXp: number): AspirantLevel {
  const safeXp = Math.max(0, Math.floor(totalXp));
  let current: AspirantLevel = "Beginner";
  for (const tier of LEVEL_THRESHOLDS) {
    if (safeXp >= tier.minXp) {
      current = tier.level;
    }
  }
  return current;
}

export function getNextLevelProgress(totalXp: number): {
  currentLevel: AspirantLevel;
  nextLevel: AspirantLevel | null;
  currentMinXp: number;
  nextXp: number | null;
  progressPercent: number;
} {
  const safeXp = Math.max(0, Math.floor(totalXp));
  let index = 0;
  for (let i = 0; i < LEVEL_THRESHOLDS.length; i += 1) {
    if (safeXp >= LEVEL_THRESHOLDS[i].minXp) {
      index = i;
    }
  }
  const current = LEVEL_THRESHOLDS[index];
  const next = LEVEL_THRESHOLDS[index + 1] ?? null;
  if (!next) {
    return {
      currentLevel: current.level,
      nextLevel: null,
      currentMinXp: current.minXp,
      nextXp: null,
      progressPercent: 100,
    };
  }
  const span = next.minXp - current.minXp;
  const gained = safeXp - current.minXp;
  return {
    currentLevel: current.level,
    nextLevel: next.level,
    currentMinXp: current.minXp,
    nextXp: next.minXp,
    progressPercent: Math.min(100, Math.max(0, Math.round((gained / span) * 100))),
  };
}

export function calculateSessionXp(
  validatedSeconds: number,
  alreadyEligibleSecondsToday: number,
  rules: XpRulesConfig = DEFAULT_XP_RULES
): {
  eligibleSeconds: number;
  xpAmount: number;
} {
  const minSeconds = rules.min_session_minutes * 60;
  if (validatedSeconds < minSeconds) {
    return { eligibleSeconds: 0, xpAmount: 0 };
  }
  const dailyCapSeconds = rules.daily_eligible_cap_minutes * 60;
  const remainingCap = Math.max(0, dailyCapSeconds - alreadyEligibleSecondsToday);
  const eligibleSeconds = Math.min(validatedSeconds, remainingCap);
  const eligibleMinutes = Math.floor(eligibleSeconds / 60);
  const xpAmount = Math.max(0, Math.round(eligibleMinutes * rules.xp_per_minute));
  return { eligibleSeconds, xpAmount };
}

export async function getXpRulesFromDb(): Promise<XpRulesConfig> {
  const admin = createSupabaseAdminClient();
  const { data } = await admin
    .from("platform_configs")
    .select("value")
    .eq("key", "xp_rules")
    .maybeSingle();

  if (!data?.value) return DEFAULT_XP_RULES;
  return {
    ...DEFAULT_XP_RULES,
    ...(data.value as Partial<XpRulesConfig>),
  };
}

export async function awardXpIdempotent(params: {
  userId: string;
  amount: number;
  sourceType: "session" | "daily_goal" | "challenge" | "achievement";
  sourceId?: string | null;
  description: string;
  idempotencyKey: string;
}): Promise<{ awarded: boolean; newTotalXp: number; newLevel: AspirantLevel }> {
  const { userId, amount, sourceType, sourceId = null, description, idempotencyKey } = params;
  const admin = createSupabaseAdminClient();

  if (amount <= 0) {
    const { data: prof } = await admin
      .from("profiles")
      .select("total_xp, level")
      .eq("id", userId)
      .single();
    return {
      awarded: false,
      newTotalXp: prof?.total_xp ?? 0,
      newLevel: (prof?.level as AspirantLevel) ?? "Beginner",
    };
  }

  // Insert with unique idempotency_key so duplicate XP can never happen
  const { error: insertErr } = await admin.from("xp_transactions").insert({
    user_id: userId,
    amount,
    source_type: sourceType,
    source_id: sourceId,
    description,
    idempotency_key: idempotencyKey,
  });

  if (insertErr) {
    // 23505 = unique_violation -> already awarded idempotently
    if (insertErr.code === "23505") {
      const { data: prof } = await admin
        .from("profiles")
        .select("total_xp, level")
        .eq("id", userId)
        .single();
      return {
        awarded: false,
        newTotalXp: prof?.total_xp ?? 0,
        newLevel: (prof?.level as AspirantLevel) ?? "Beginner",
      };
    }
    throw insertErr;
  }

  // Recompute sum directly from immutable ledger to guarantee consistency
  const { data: ledgerRows } = await admin
    .from("xp_transactions")
    .select("amount")
    .eq("user_id", userId);

  const totalXp = (ledgerRows ?? []).reduce((sum, r) => sum + (r.amount ?? 0), 0);
  const newLevel = computeLevelForXp(totalXp);

  await admin
    .from("profiles")
    .update({ total_xp: totalXp, level: newLevel })
    .eq("id", userId);

  return { awarded: true, newTotalXp: totalXp, newLevel };
}

export async function evaluateAndUnlockAchievements(userId: string): Promise<string[]> {
  const admin = createSupabaseAdminClient();

  const [
    { data: achievements },
    { data: unlockedRows },
    { data: profile },
    { count: totalSessionsCount },
    { data: dailyStats },
    { count: completedChallengesCount },
  ] = await Promise.all([
    admin.from("achievements").select("*").eq("is_active", true),
    admin.from("user_achievements").select("achievement_id").eq("user_id", userId),
    admin.from("profiles").select("longest_streak, current_streak").eq("id", userId).single(),
    admin
      .from("study_sessions")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("status", "completed")
      .gte("validated_seconds", 60),
    admin
      .from("daily_stats")
      .select("eligible_seconds, physics_seconds, chemistry_seconds, mathematics_seconds")
      .eq("user_id", userId),
    admin
      .from("user_challenges")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("is_completed", true),
  ]);

  const unlockedSet = new Set((unlockedRows ?? []).map((u) => u.achievement_id));
  const stats = dailyStats ?? [];
  const totals = stats.reduce(
    (acc, row) => {
      acc.totalMinutes += Math.floor((row.eligible_seconds ?? 0) / 60);
      acc.physicsMinutes += Math.floor((row.physics_seconds ?? 0) / 60);
      acc.chemistryMinutes += Math.floor((row.chemistry_seconds ?? 0) / 60);
      acc.mathematicsMinutes += Math.floor((row.mathematics_seconds ?? 0) / 60);
      return acc;
    },
    { totalMinutes: 0, physicsMinutes: 0, chemistryMinutes: 0, mathematicsMinutes: 0 }
  );

  const newlyUnlockedTitles: string[] = [];

  for (const ach of achievements ?? []) {
    if (unlockedSet.has(ach.id)) continue;

    let met = false;
    switch (ach.criteria_type) {
      case "total_sessions":
        met = (totalSessionsCount ?? 0) >= ach.criteria_value;
        break;
      case "streak_days":
        met = Math.max(profile?.longest_streak ?? 0, profile?.current_streak ?? 0) >= ach.criteria_value;
        break;
      case "physics_minutes":
        met = totals.physicsMinutes >= ach.criteria_value;
        break;
      case "chemistry_minutes":
        met = totals.chemistryMinutes >= ach.criteria_value;
        break;
      case "mathematics_minutes":
        met = totals.mathematicsMinutes >= ach.criteria_value;
        break;
      case "total_minutes":
        met = totals.totalMinutes >= ach.criteria_value;
        break;
      case "completed_challenges":
        met = (completedChallengesCount ?? 0) >= ach.criteria_value;
        break;
      default:
        met = false;
    }

    if (met) {
      const { error } = await admin.from("user_achievements").insert({
        user_id: userId,
        achievement_id: ach.id,
      });

      if (!error) {
        newlyUnlockedTitles.push(ach.title);
        if (ach.xp_reward > 0) {
          await awardXpIdempotent({
            userId,
            amount: ach.xp_reward,
            sourceType: "achievement",
            sourceId: ach.id,
            description: `Achievement unlocked: ${ach.title}`,
            idempotencyKey: `achievement:${userId}:${ach.id}`,
          });
        }
        await admin.from("notifications").insert({
          user_id: userId,
          type: "achievement",
          title: `Achievement Unlocked: ${ach.title}`,
          body: `${ach.description} (+${ach.xp_reward} XP)`,
          href: "/profile",
        });
      }
    }
  }

  return newlyUnlockedTitles;
}
