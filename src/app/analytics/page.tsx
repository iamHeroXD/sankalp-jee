import { requireOnboardedContext } from "@/lib/auth/server";
import { AppShell } from "@/components/layout/AppShell";
import { AnalyticsClient } from "@/components/analytics/AnalyticsClient";
import { getUserAnalytics } from "@/lib/analytics/engine";

export default async function AnalyticsPage() {
  const ctx = await requireOnboardedContext();
  const initialData = await getUserAnalytics(ctx.userId, "30d");

  return (
    <AppShell profile={ctx.profile}>
      <AnalyticsClient initialData={initialData} />
    </AppShell>
  );
}
