import { requireOnboardedContext } from "@/lib/auth/server";
import { AppShell } from "@/components/layout/AppShell";
import { ProfileView } from "@/components/profile/ProfileView";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { AchievementRecord } from "@/types/domain";

export default async function PersonalProfilePage() {
  const ctx = await requireOnboardedContext();
  const admin = createSupabaseAdminClient();

  const [
    { data: achievementsRaw },
    { data: unlockedRaw },
    { data: dailyStats },
    { data: xpLedger },
    { data: friendships },
  ] = await Promise.all([
    admin
      .from("achievements")
      .select("*")
      .eq("is_active", true)
      .order("display_order", { ascending: true }),
    admin
      .from("user_achievements")
      .select("achievement_id, unlocked_at")
      .eq("user_id", ctx.userId),
    admin.from("daily_stats").select("eligible_seconds").eq("user_id", ctx.userId),
    admin
      .from("xp_transactions")
      .select("id, amount, source_type, description, created_at")
      .eq("user_id", ctx.userId)
      .order("created_at", { ascending: false })
      .limit(20),
    admin
      .from("friendships")
      .select(
        `
        id, status, requester_id, addressee_id,
        requester:profiles!friendships_requester_id_fkey(id, username, display_name, level),
        addressee:profiles!friendships_addressee_id_fkey(id, username, display_name, level)
      `
      )
      .or(`requester_id.eq.${ctx.userId},addressee_id.eq.${ctx.userId}`)
      .order("updated_at", { ascending: false }),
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

  return (
    <AppShell profile={ctx.profile}>
      <ProfileView
        profile={ctx.profile}
        examProfile={ctx.examProfile}
        achievements={achievements}
        totalValidatedMinutes={totalValidatedMinutes}
        isOwner={true}
        xpLedger={xpLedger ?? []}
        initialFriendships={(friendships as unknown as never[]) ?? []}
      />
    </AppShell>
  );
}
