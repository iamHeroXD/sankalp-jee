import { NextResponse } from "next/server";
import { getAuthenticatedApiUser } from "@/lib/auth/server";
import { onboardingSchema } from "@/lib/validation/schemas";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { recalculateUserLeaderboardEntries } from "@/lib/ranking/engine";

export async function POST(request: Request) {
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

  const parsed = onboardingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid onboarding input." },
      { status: 400 }
    );
  }

  const {
    displayName,
    targetExam,
    attemptYear,
    state,
    dailyTargetMinutes,
    preferredTheme,
    focusSubjects,
  } = parsed.data;

  const admin = createSupabaseAdminClient();

  const [{ error: profileErr }, { error: examErr }] = await Promise.all([
    admin
      .from("profiles")
      .update({
        display_name: displayName,
        state: state || null,
        daily_target_minutes: dailyTargetMinutes,
        preferred_theme: preferredTheme,
        onboarding_completed: true,
      })
      .eq("id", authUser.userId),
    admin.from("exam_profiles").upsert(
      {
        user_id: authUser.userId,
        target_exam: targetExam,
        attempt_year: attemptYear,
        focus_subjects: focusSubjects,
      },
      { onConflict: "user_id" }
    ),
  ]);

  if (profileErr || examErr) {
    return NextResponse.json(
      { error: "Failed to save onboarding preferences." },
      { status: 500 }
    );
  }

  await recalculateUserLeaderboardEntries(authUser.userId);

  const response = NextResponse.json({ ok: true, redirectTo: "/dashboard" });
  response.cookies.set("sankalp_theme", preferredTheme, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
  return response;
}
