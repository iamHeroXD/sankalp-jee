import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getIstDateKey } from "@/lib/utils";

export type AnalyticsRange = "7d" | "30d" | "90d" | "all";

export interface AnalyticsSummary {
  range: AnalyticsRange;
  totalLifetimeMinutes: number;
  todayMinutes: number;
  weeklyMinutes: number;
  monthlyMinutes: number;
  rangeMinutes: number;
  completedSessionsCount: number;
  dailyGoalRate: number;
  challengesCompletedCount: number;
  dailySeries: Array<{
    date: string;
    label: string;
    physicsMinutes: number;
    chemistryMinutes: number;
    mathematicsMinutes: number;
    totalMinutes: number;
    targetMinutes: number;
    goalMet: boolean;
  }>;
  monthlySeries: Array<{
    month: string;
    totalMinutes: number;
    sessions: number;
  }>;
  subjectDistribution: Array<{
    subject: string;
    minutes: number;
    percentage: number;
    color: string;
  }>;
  chapterDistribution: Array<{
    chapterName: string;
    subjectName: string;
    minutes: number;
    sessions: number;
  }>;
  recentSessions: Array<{
    id: string;
    subjectName: string;
    chapterName: string | null;
    activityType: string;
    minutes: number;
    xpAwarded: number;
    endedAt: string;
    isFlagged: boolean;
  }>;
}

export async function getUserAnalytics(
  userId: string,
  range: AnalyticsRange = "30d"
): Promise<AnalyticsSummary> {
  const admin = createSupabaseAdminClient();
  const now = new Date();
  const todayKey = getIstDateKey(now);

  const daysBack = range === "7d" ? 7 : range === "30d" ? 30 : range === "90d" ? 90 : 3650;
  const rangeStart = new Date(now.getTime() - (daysBack - 1) * 86400000);
  const rangeStartKey = range === "all" ? "2020-01-01" : getIstDateKey(rangeStart);

  const weekStartKey = getIstDateKey(new Date(now.getTime() - 6 * 86400000));
  const monthStartKey = todayKey.slice(0, 7) + "-01";

  const [{ data: allDaily }, { data: completedSessions }, { count: challengesCompleted }] =
    await Promise.all([
      admin
        .from("daily_stats")
        .select("*")
        .eq("user_id", userId)
        .order("stat_date", { ascending: true }),
      admin
        .from("study_sessions")
        .select(
          `
          id,
          activity_type,
          validated_seconds,
          xp_awarded,
          ended_at,
          is_flagged,
          subject:subjects(name, slug),
          chapter:chapters(name)
        `
        )
        .eq("user_id", userId)
        .eq("status", "completed")
        .gte("validated_seconds", 60)
        .order("ended_at", { ascending: false })
        .limit(300),
      admin
        .from("user_challenges")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("is_completed", true),
    ]);

  const dailyRows = allDaily ?? [];
  const sessions = completedSessions ?? [];

  const totalLifetimeMinutes = dailyRows.reduce(
    (sum, r) => sum + Math.floor((r.eligible_seconds ?? 0) / 60),
    0
  );
  const todayMinutes = dailyRows
    .filter((r) => r.stat_date === todayKey)
    .reduce((sum, r) => sum + Math.floor((r.eligible_seconds ?? 0) / 60), 0);
  const weeklyMinutes = dailyRows
    .filter((r) => r.stat_date >= weekStartKey)
    .reduce((sum, r) => sum + Math.floor((r.eligible_seconds ?? 0) / 60), 0);
  const monthlyMinutes = dailyRows
    .filter((r) => r.stat_date >= monthStartKey)
    .reduce((sum, r) => sum + Math.floor((r.eligible_seconds ?? 0) / 60), 0);

  const filteredDaily = dailyRows.filter((r) => r.stat_date >= rangeStartKey);
  const rangeMinutes = filteredDaily.reduce(
    (sum, r) => sum + Math.floor((r.eligible_seconds ?? 0) / 60),
    0
  );

  // Build continuous daily series for 7d/30d/90d (or existing dates for all)
  const dailyMap = new Map(filteredDaily.map((r) => [r.stat_date, r]));
  const dailySeries: AnalyticsSummary["dailySeries"] = [];

  if (range === "all") {
    for (const r of filteredDaily) {
      const phy = Math.floor((r.physics_seconds ?? 0) / 60);
      const chem = Math.floor((r.chemistry_seconds ?? 0) / 60);
      const math = Math.floor((r.mathematics_seconds ?? 0) / 60);
      dailySeries.push({
        date: r.stat_date,
        label: r.stat_date.slice(5),
        physicsMinutes: phy,
        chemistryMinutes: chem,
        mathematicsMinutes: math,
        totalMinutes: Math.floor((r.eligible_seconds ?? 0) / 60),
        targetMinutes: r.target_minutes ?? 240,
        goalMet: Boolean(r.goal_met),
      });
    }
  } else {
    for (let i = daysBack - 1; i >= 0; i -= 1) {
      const d = new Date(now.getTime() - i * 86400000);
      const key = getIstDateKey(d);
      const r = dailyMap.get(key);
      dailySeries.push({
        date: key,
        label: key.slice(5),
        physicsMinutes: Math.floor((r?.physics_seconds ?? 0) / 60),
        chemistryMinutes: Math.floor((r?.chemistry_seconds ?? 0) / 60),
        mathematicsMinutes: Math.floor((r?.mathematics_seconds ?? 0) / 60),
        totalMinutes: Math.floor((r?.eligible_seconds ?? 0) / 60),
        targetMinutes: r?.target_minutes ?? 240,
        goalMet: Boolean(r?.goal_met),
      });
    }
  }

  // Monthly activity rollup
  const monthlyMap = new Map<string, { totalMinutes: number; sessions: number }>();
  for (const r of dailyRows) {
    const mKey = r.stat_date.slice(0, 7);
    const cur = monthlyMap.get(mKey) ?? { totalMinutes: 0, sessions: 0 };
    cur.totalMinutes += Math.floor((r.eligible_seconds ?? 0) / 60);
    cur.sessions += r.session_count ?? 0;
    monthlyMap.set(mKey, cur);
  }
  const monthlySeries = Array.from(monthlyMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-12)
    .map(([month, val]) => ({ month, ...val }));

  // Subject distribution over selected range
  const phyRange = filteredDaily.reduce((s, r) => s + Math.floor((r.physics_seconds ?? 0) / 60), 0);
  const chemRange = filteredDaily.reduce((s, r) => s + Math.floor((r.chemistry_seconds ?? 0) / 60), 0);
  const mathRange = filteredDaily.reduce((s, r) => s + Math.floor((r.mathematics_seconds ?? 0) / 60), 0);
  const sumSubject = Math.max(1, phyRange + chemRange + mathRange);

  const subjectDistribution = [
    {
      subject: "Physics",
      minutes: phyRange,
      percentage: phyRange + chemRange + mathRange > 0 ? Math.round((phyRange / sumSubject) * 100) : 0,
      color: "#D6A45C",
    },
    {
      subject: "Chemistry",
      minutes: chemRange,
      percentage: phyRange + chemRange + mathRange > 0 ? Math.round((chemRange / sumSubject) * 100) : 0,
      color: "#8EA99A",
    },
    {
      subject: "Mathematics",
      minutes: mathRange,
      percentage: phyRange + chemRange + mathRange > 0 ? Math.round((mathRange / sumSubject) * 100) : 0,
      color: "#95A7C7",
    },
  ];

  // Filter sessions in range for chapter distribution & count
  const sessionsInRange = sessions.filter((s) => {
    if (!s.ended_at) return false;
    return getIstDateKey(new Date(s.ended_at)) >= rangeStartKey;
  });

  const chapterMap = new Map<
    string,
    { chapterName: string; subjectName: string; minutes: number; sessions: number }
  >();

  for (const s of sessionsInRange) {
    const subj = (s.subject as unknown as { name?: string } | null)?.name ?? "General";
    const chap = (s.chapter as unknown as { name?: string } | null)?.name ?? "General / Unspecified";
    const key = `${subj}::${chap}`;
    const entry = chapterMap.get(key) ?? {
      chapterName: chap,
      subjectName: subj,
      minutes: 0,
      sessions: 0,
    };
    entry.minutes += Math.floor((s.validated_seconds ?? 0) / 60);
    entry.sessions += 1;
    chapterMap.set(key, entry);
  }

  const chapterDistribution = Array.from(chapterMap.values())
    .sort((a, b) => b.minutes - a.minutes)
    .slice(0, 10);

  const daysWithGoal = filteredDaily.filter((d) => d.goal_met).length;
  const activeDenominator = range === "all" ? Math.max(1, filteredDaily.length) : daysBack;
  const dailyGoalRate =
    filteredDaily.length > 0 ? Math.round((daysWithGoal / activeDenominator) * 100) : 0;

  const recentSessions = sessions.slice(0, 15).map((s) => ({
    id: s.id,
    subjectName: (s.subject as unknown as { name?: string } | null)?.name ?? "Study",
    chapterName: (s.chapter as unknown as { name?: string } | null)?.name ?? null,
    activityType: s.activity_type,
    minutes: Math.floor((s.validated_seconds ?? 0) / 60),
    xpAwarded: s.xp_awarded ?? 0,
    endedAt: s.ended_at ?? "",
    isFlagged: Boolean(s.is_flagged),
  }));

  return {
    range,
    totalLifetimeMinutes,
    todayMinutes,
    weeklyMinutes,
    monthlyMinutes,
    rangeMinutes,
    completedSessionsCount: sessionsInRange.length,
    dailyGoalRate,
    challengesCompletedCount: challengesCompleted ?? 0,
    dailySeries,
    monthlySeries,
    subjectDistribution,
    chapterDistribution,
    recentSessions,
  };
}
