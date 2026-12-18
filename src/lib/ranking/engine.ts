import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getIsoWeekKey, getIstDateKey, getMonthKey } from "@/lib/utils";
import type { AspirantLevel, LeaderboardRow, TargetExam } from "@/types/domain";

export interface RankingWeights {
  focus_activity: number;
  daily_consistency: number;
  challenge_completion: number;
  subject_balance: number;
}

export const DEFAULT_RANKING_WEIGHTS: RankingWeights = {
  focus_activity: 0.4,
  daily_consistency: 0.3,
  challenge_completion: 0.2,
  subject_balance: 0.1,
};

export interface ScoreInputs {
  validatedMinutes: number;
  targetMinutesInPeriod: number;
  daysGoalMet: number;
  totalDaysInPeriod: number;
  challengesCompleted: number;
  totalChallengesReference: number;
  physicsMinutes: number;
  chemistryMinutes: number;
  mathematicsMinutes: number;
}

/**
 * Pure, deterministic hybrid ranking score calculator (0..1000 scale).
 * - Focus activity (40% default): normalized validated study minutes vs target
 * - Daily consistency (30% default): fraction of days meeting daily goal
 * - Challenge completion (20% default): completed challenges vs benchmark
 * - Subject balance (10% default): Shannon-like / min-to-mean PCM balance
 */
export function computeHybridScore(
  input: ScoreInputs,
  weights: RankingWeights = DEFAULT_RANKING_WEIGHTS
): {
  focusScore: number;
  consistencyScore: number;
  challengeScore: number;
  balanceScore: number;
  competitiveScore: number;
} {
  const focusRatio =
    input.targetMinutesInPeriod > 0
      ? Math.min(1.5, input.validatedMinutes / input.targetMinutesInPeriod) / 1.5
      : 0;
  const focusScore = Number((focusRatio * 1000).toFixed(2));

  const consistencyRatio =
    input.totalDaysInPeriod > 0
      ? Math.min(1, input.daysGoalMet / input.totalDaysInPeriod)
      : 0;
  const consistencyScore = Number((consistencyRatio * 1000).toFixed(2));

  const challengeRatio =
    input.totalChallengesReference > 0
      ? Math.min(1, input.challengesCompleted / input.totalChallengesReference)
      : 0;
  const challengeScore = Number((challengeRatio * 1000).toFixed(2));

  const pcm = [input.physicsMinutes, input.chemistryMinutes, input.mathematicsMinutes];
  const totalPcm = pcm[0] + pcm[1] + pcm[2];
  let balanceRatio = 0;
  if (totalPcm > 0) {
    // 1 - normalized standard deviation from uniform 1/3 share
    const shares = pcm.map((v) => v / totalPcm);
    const deviation = shares.reduce((acc, s) => acc + Math.abs(s - 1 / 3), 0);
    // Max possible L1 deviation from (1/3,1/3,1/3) is 4/3
    balanceRatio = Math.max(0, 1 - deviation / (4 / 3));
  }
  const balanceScore = Number((balanceRatio * 1000).toFixed(2));

  const competitiveScore = Number(
    (
      focusScore * weights.focus_activity +
      consistencyScore * weights.daily_consistency +
      challengeScore * weights.challenge_completion +
      balanceScore * weights.subject_balance
    ).toFixed(2)
  );

  return {
    focusScore,
    consistencyScore,
    challengeScore,
    balanceScore,
    competitiveScore,
  };
}

export async function getRankingWeights(): Promise<RankingWeights> {
  const admin = createSupabaseAdminClient();
  const { data } = await admin
    .from("platform_configs")
    .select("value")
    .eq("key", "ranking_weights")
    .maybeSingle();

  if (!data?.value) return DEFAULT_RANKING_WEIGHTS;
  return {
    ...DEFAULT_RANKING_WEIGHTS,
    ...(data.value as Partial<RankingWeights>),
  };
}

export async function recalculateUserLeaderboardEntries(
  userId: string,
  referenceDate: Date = new Date()
): Promise<void> {
  const admin = createSupabaseAdminClient();
  const weights = await getRankingWeights();
  const todayKey = getIstDateKey(referenceDate);
  const weekKey = getIsoWeekKey(referenceDate);
  const monthKey = getMonthKey(referenceDate);

  const [
    { data: profile },
    { data: dailyStats },
    { data: userChallenges },
  ] = await Promise.all([
    admin.from("profiles").select("total_xp, daily_target_minutes").eq("id", userId).single(),
    admin.from("daily_stats").select("*").eq("user_id", userId),
    admin
      .from("user_challenges")
      .select("period_key, is_completed")
      .eq("user_id", userId)
      .eq("is_completed", true),
  ]);

  if (!profile) return;

  const stats = dailyStats ?? [];
  const dailyTarget = profile.daily_target_minutes || 240;

  // Helper to aggregate a slice of daily_stats
  const aggregatePeriod = (
    periodType: "all_time" | "weekly" | "monthly",
    periodKey: string,
    filteredStats: typeof stats,
    daysInPeriod: number,
    challengesCompleted: number,
    challengesRef: number
  ) => {
    const totals = filteredStats.reduce(
      (acc, row) => {
        acc.eligibleSeconds += row.eligible_seconds ?? 0;
        acc.physicsSeconds += row.physics_seconds ?? 0;
        acc.chemistrySeconds += row.chemistry_seconds ?? 0;
        acc.mathematicsSeconds += row.mathematics_seconds ?? 0;
        if (row.goal_met) acc.daysGoalMet += 1;
        return acc;
      },
      {
        eligibleSeconds: 0,
        physicsSeconds: 0,
        chemistrySeconds: 0,
        mathematicsSeconds: 0,
        daysGoalMet: 0,
      }
    );

    const validatedMinutes = Math.floor(totals.eligibleSeconds / 60);
    const scores = computeHybridScore(
      {
        validatedMinutes,
        targetMinutesInPeriod: dailyTarget * Math.max(1, daysInPeriod),
        daysGoalMet: totals.daysGoalMet,
        totalDaysInPeriod: Math.max(1, daysInPeriod),
        challengesCompleted,
        totalChallengesReference: challengesRef,
        physicsMinutes: Math.floor(totals.physicsSeconds / 60),
        chemistryMinutes: Math.floor(totals.chemistrySeconds / 60),
        mathematicsMinutes: Math.floor(totals.mathematicsSeconds / 60),
      },
      weights
    );

    return {
      user_id: userId,
      period_type: periodType,
      period_key: periodKey,
      focus_score: scores.focusScore,
      consistency_score: scores.consistencyScore,
      challenge_score: scores.challengeScore,
      balance_score: scores.balanceScore,
      competitive_score: scores.competitiveScore,
      total_xp: profile.total_xp,
      validated_minutes: validatedMinutes,
      snapshot_at: new Date().toISOString(),
    };
  };

  // Compute weekly window start
  const istNow = new Date(todayKey + "T00:00:00Z");
  const dow = istNow.getUTCDay();
  const diffToMon = dow === 0 ? -6 : 1 - dow;
  const weekStart = new Date(istNow);
  weekStart.setUTCDate(weekStart.getUTCDate() + diffToMon);
  const weekStartKey = weekStart.toISOString().slice(0, 10);

  const weeklyStats = stats.filter((s) => s.stat_date >= weekStartKey && s.stat_date <= todayKey);
  const monthlyStats = stats.filter((s) => s.stat_date.startsWith(monthKey));

  const allCompletedChallenges = (userChallenges ?? []).length;
  const weeklyCompletedChallenges = (userChallenges ?? []).filter(
    (c) => c.period_key === weekKey || c.period_key >= weekStartKey
  ).length;
  const monthlyCompletedChallenges = (userChallenges ?? []).filter(
    (c) => c.period_key.startsWith(monthKey) || c.period_key === weekKey
  ).length;

  const entries = [
    aggregatePeriod("all_time", "all", stats, Math.max(7, stats.length), allCompletedChallenges, 10),
    aggregatePeriod("weekly", weekKey, weeklyStats, 7, weeklyCompletedChallenges, 7),
    aggregatePeriod("monthly", monthKey, monthlyStats, 30, monthlyCompletedChallenges, 20),
  ];

  for (const entry of entries) {
    const { data: existing } = await admin
      .from("leaderboard_entries")
      .select("rank_position")
      .eq("user_id", userId)
      .eq("period_type", entry.period_type)
      .eq("period_key", entry.period_key)
      .maybeSingle();

    await admin.from("leaderboard_entries").upsert(
      {
        ...entry,
        previous_rank: existing?.rank_position ?? null,
      },
      { onConflict: "user_id,period_type,period_key" }
    );
  }
}

export type LeaderboardCategory =
  | "global"
  | "india"
  | "state"
  | "jee_main"
  | "jee_advanced"
  | "weekly"
  | "monthly"
  | "friends";

export interface LeaderboardQueryParams {
  category: LeaderboardCategory;
  state?: string | null;
  page?: number;
  pageSize?: number;
  currentUserId?: string | null;
}

export async function queryLeaderboard(params: LeaderboardQueryParams): Promise<{
  rows: LeaderboardRow[];
  total: number;
  currentUserRow: LeaderboardRow | null;
  periodLabel: string;
}> {
  const admin = createSupabaseAdminClient();
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(50, Math.max(5, params.pageSize ?? 20));
  const now = new Date();

  const periodType: "all_time" | "weekly" | "monthly" =
    params.category === "weekly"
      ? "weekly"
      : params.category === "monthly"
        ? "monthly"
        : "all_time";

  const periodKey =
    periodType === "weekly"
      ? getIsoWeekKey(now)
      : periodType === "monthly"
        ? getMonthKey(now)
        : "all";

  let friendIds: Set<string> | null = null;
  if (params.category === "friends") {
    if (!params.currentUserId) {
      return { rows: [], total: 0, currentUserRow: null, periodLabel: "Friends" };
    }
    const { data: friendships } = await admin
      .from("friendships")
      .select("requester_id, addressee_id")
      .eq("status", "accepted")
      .or(`requester_id.eq.${params.currentUserId},addressee_id.eq.${params.currentUserId}`);

    friendIds = new Set<string>([params.currentUserId]);
    for (const f of friendships ?? []) {
      friendIds.add(f.requester_id);
      friendIds.add(f.addressee_id);
    }
  }

  const { data: rawEntries } = await admin
    .from("leaderboard_entries")
    .select(
      `
      user_id,
      competitive_score,
      total_xp,
      validated_minutes,
      previous_rank,
      profiles!inner (
        username,
        display_name,
        avatar_seed,
        state,
        level,
        is_leaderboard_public,
        onboarding_completed,
        exam_profiles (
          target_exam
        )
      )
    `
    )
    .eq("period_type", periodType)
    .eq("period_key", periodKey)
    .order("competitive_score", { ascending: false })
    .order("total_xp", { ascending: false })
    .limit(500);

  const filtered: LeaderboardRow[] = [];

  for (const row of rawEntries ?? []) {
    const prof = row.profiles as unknown as {
      username: string;
      display_name: string;
      avatar_seed: string;
      state: string | null;
      level: AspirantLevel;
      is_leaderboard_public: boolean;
      onboarding_completed: boolean;
      exam_profiles: { target_exam: TargetExam } | { target_exam: TargetExam }[] | null;
    };

    if (!prof || !prof.onboarding_completed) continue;

    // Privacy check: exclude opted-out users from public rankings (only visible to themselves in personal summary)
    const isSelf = params.currentUserId === row.user_id;
    if (!prof.is_leaderboard_public && !isSelf) continue;
    // In public categories, only rank users who opted in (still compute personal rank separately if needed)
    if (!prof.is_leaderboard_public) continue;

    const examObj = Array.isArray(prof.exam_profiles)
      ? prof.exam_profiles[0]
      : prof.exam_profiles;
    const targetExam: TargetExam = examObj?.target_exam ?? "Both";

    if (params.category === "india" && !prof.state) continue;
    if (params.category === "state" && params.state && prof.state !== params.state) continue;
    if (params.category === "jee_main" && targetExam !== "JEE Main" && targetExam !== "Both")
      continue;
    if (params.category === "jee_advanced" && targetExam !== "JEE Advanced" && targetExam !== "Both")
      continue;
    if (friendIds && !friendIds.has(row.user_id)) continue;

    const rank = filtered.length + 1;
    const prev = row.previous_rank ?? null;
    const rankDelta = prev ? prev - rank : 0;

    filtered.push({
      rank,
      previous_rank: prev,
      rank_delta: rankDelta,
      user_id: row.user_id,
      username: prof.username,
      display_name: prof.display_name || prof.username,
      avatar_seed: prof.avatar_seed,
      state: prof.state,
      target_exam: targetExam,
      level: prof.level,
      total_xp: row.total_xp,
      competitive_score: Number(row.competitive_score),
      validated_minutes: row.validated_minutes,
      is_current_user: isSelf,
    });
  }

  const total = filtered.length;
  const start = (page - 1) * pageSize;
  const pagedRows = filtered.slice(start, start + pageSize);
  const currentUserRow = params.currentUserId
    ? filtered.find((r) => r.user_id === params.currentUserId) ?? null
    : null;

  const periodLabel =
    periodType === "weekly"
      ? `Weekly (${periodKey})`
      : periodType === "monthly"
        ? `Monthly (${periodKey})`
        : "All-time";

  return {
    rows: pagedRows,
    total,
    currentUserRow,
    periodLabel,
  };
}
