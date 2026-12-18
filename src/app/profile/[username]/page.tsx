import { notFound } from "next/navigation";
import { Lock } from "lucide-react";
import { getOptionalAuthContext } from "@/lib/auth/server";
import { AppShell } from "@/components/layout/AppShell";
import { PublicNav } from "@/components/layout/PublicNav";
import { ProfileView } from "@/components/profile/ProfileView";
import { ClayCard } from "@/components/ui/clay";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/env";
import type { AchievementRecord, ExamProfile, Profile } from "@/types/domain";

export default async function PublicProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  if (!isSupabaseConfigured()) {
    notFound();
  }

  const authCtx = await getOptionalAuthContext();
  const admin = createSupabaseAdminClient();

  const { data: targetProfile } = await admin
    .from("profiles")
    .select("*")
    .eq("username_lower", username.toLowerCase())
    .maybeSingle();

  if (!targetProfile) {
    notFound();
  }

  const isOwner = authCtx?.userId === targetProfile.id;

  const wrapLayout = (node: React.ReactNode) => {
    if (authCtx?.profile?.onboarding_completed) {
      return <AppShell profile={authCtx.profile}>{node}</AppShell>;
    }
    return (
      <div className="min-h-screen flex flex-col bg-[var(--bg-primary)]">
        <PublicNav isAuthenticated={Boolean(authCtx)} />
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
          {node}
        </main>
      </div>
    );
  };

  if (!targetProfile.is_profile_public && !isOwner) {
    return wrapLayout(
      <ClayCard variant="elevated" className="mx-auto max-w-md p-10 text-center space-y-3">
        <Lock className="mx-auto h-8 w-8 text-[var(--text-secondary)]" />
        <h1 className="text-xl font-bold">@{targetProfile.username}</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          This aspirant has set their profile to private.
        </p>
      </ClayCard>
    );
  }

  const [{ data: examProfile }, { data: achievementsRaw }, { data: unlockedRaw }, { data: dailyStats }] =
    await Promise.all([
      admin.from("exam_profiles").select("*").eq("user_id", targetProfile.id).maybeSingle(),
      admin
        .from("achievements")
        .select("*")
        .eq("is_active", true)
        .order("display_order", { ascending: true }),
      admin
        .from("user_achievements")
        .select("achievement_id, unlocked_at")
        .eq("user_id", targetProfile.id),
      admin
        .from("daily_stats")
        .select("eligible_seconds")
        .eq("user_id", targetProfile.id),
    ]);

  const unlockedMap = new Map(
    (unlockedRaw ?? []).map((u) => [u.achievement_id, u.unlocked_at])
  );
  const achievements: AchievementRecord[] = (achievementsRaw ?? []).map((a) => ({
    ...a,
    unlocked: unlockedMap.has(a.id),
    unlocked_at: unlockedMap.get(a.id) ?? null,
  }));
  const totalValidatedMinutes = Math.floor(
    (dailyStats ?? []).reduce((s, r) => s + (r.eligible_seconds ?? 0), 0) / 60
  );

  return wrapLayout(
    <ProfileView
      profile={targetProfile as Profile}
      examProfile={(examProfile as ExamProfile | null) ?? null}
      achievements={achievements}
      totalValidatedMinutes={totalValidatedMinutes}
      isOwner={isOwner}
    />
  );
}
