import { requireOnboardedContext } from "@/lib/auth/server";
import { AppShell } from "@/components/layout/AppShell";
import { DashboardClient } from "@/components/dashboard/DashboardClient";
import { getUserAnalytics } from "@/lib/analytics/engine";
import { syncUserChallenges } from "@/lib/challenges/engine";
import { queryLeaderboard } from "@/lib/ranking/engine";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getIstDateKey } from "@/lib/utils";

export default async function DashboardPage() {
  const ctx = await requireOnboardedContext();
  const admin = createSupabaseAdminClient();
  const todayKey = getIstDateKey();

  const [analytics, challengesRes, globalLb, indiaLb, weeklyLb, todayStat] =
    await Promise.all([
      getUserAnalytics(ctx.userId, "30d"),
      syncUserChallenges(ctx.userId),
      queryLeaderboard({ category: "global", page: 1, pageSize: 5, currentUserId: ctx.userId }),
      queryLeaderboard({ category: "india", page: 1, pageSize: 50, currentUserId: ctx.userId }),
      queryLeaderboard({ category: "weekly", page: 1, pageSize: 50, currentUserId: ctx.userId }),
      admin
        .from("daily_stats")
        .select("session_count")
        .eq("user_id", ctx.userId)
        .eq("stat_date", todayKey)
        .maybeSingle(),
    ]);

  return (
    <AppShell profile={ctx.profile}>
      <DashboardClient
        profile={ctx.profile}
        examProfile={ctx.examProfile}
        analytics={analytics}
        challenges={challengesRes.challenges}
        globalRank={globalLb.currentUserRow}
        indiaRank={indiaLb.currentUserRow}
        weeklyRank={weeklyLb.currentUserRow}
        topAspirants={globalLb.rows}
        todaySessionsCount={todayStat.data?.session_count ?? 0}
      />
    </AppShell>
  );
}
