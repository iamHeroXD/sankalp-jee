import { NextResponse } from "next/server";
import { getAuthenticatedApiUser } from "@/lib/auth/server";
import { profileSettingsSchema } from "@/lib/validation/schemas";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { recalculateUserLeaderboardEntries } from "@/lib/ranking/engine";

export async function PATCH(request: Request) {
  const authUser = await getAuthenticatedApiUser();
  if (!authUser) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = profileSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid settings." },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const admin = createSupabaseAdminClient();

  const [{ error: pErr }, { error: eErr }] = await Promise.all([
    admin
      .from("profiles")
      .update({
        display_name: data.displayName,
        bio: data.bio,
        state: data.state || null,
        daily_target_minutes: data.dailyTargetMinutes,
        preferred_theme: data.preferredTheme,
        is_leaderboard_public: data.isLeaderboardPublic,
        is_profile_public: data.isProfilePublic,
      })
      .eq("id", authUser.userId),
    admin.from("exam_profiles").upsert(
      {
        user_id: authUser.userId,
        target_exam: data.targetExam,
        attempt_year: data.attemptYear,
      },
      { onConflict: "user_id" }
    ),
  ]);

  if (pErr || eErr) {
    return NextResponse.json({ error: "Could not save settings." }, { status: 500 });
  }

  await recalculateUserLeaderboardEntries(authUser.userId);

  const response = NextResponse.json({ ok: true });
  response.cookies.set("sankalp_theme", data.preferredTheme, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
  return response;
}
