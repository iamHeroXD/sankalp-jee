import { requireOnboardedContext } from "@/lib/auth/server";
import { AppShell } from "@/components/layout/AppShell";
import { SettingsClient } from "@/components/settings/SettingsClient";

export default async function SettingsPage() {
  const ctx = await requireOnboardedContext();

  return (
    <AppShell profile={ctx.profile}>
      <SettingsClient profile={ctx.profile} examProfile={ctx.examProfile} />
    </AppShell>
  );
}
