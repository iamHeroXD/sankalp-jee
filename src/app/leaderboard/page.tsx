import { getOptionalAuthContext } from "@/lib/auth/server";
import { AppShell } from "@/components/layout/AppShell";
import { PublicNav } from "@/components/layout/PublicNav";
import { LeaderboardClient } from "@/components/leaderboard/LeaderboardClient";
import { queryLeaderboard } from "@/lib/ranking/engine";
import { isSupabaseConfigured } from "@/lib/env";

export default async function LeaderboardPage() {
  const authCtx = await getOptionalAuthContext();

  const data = isSupabaseConfigured()
    ? await queryLeaderboard({
        category: "global",
        page: 1,
        pageSize: 20,
        currentUserId: authCtx?.userId ?? null,
      })
    : {
        rows: [],
        total: 0,
        currentUserRow: null,
        periodLabel: "All-time",
      };

  const content = (
    <LeaderboardClient
      initialRows={data.rows}
      initialTotal={data.total}
      initialCurrentUserRow={data.currentUserRow}
      initialPeriodLabel={data.periodLabel}
      isAuthenticated={Boolean(authCtx)}
      userState={authCtx?.profile?.state ?? null}
    />
  );

  if (authCtx?.profile?.onboarding_completed) {
    return <AppShell profile={authCtx.profile}>{content}</AppShell>;
  }

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-primary)]">
      <PublicNav isAuthenticated={Boolean(authCtx)} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {content}
      </main>
    </div>
  );
}
