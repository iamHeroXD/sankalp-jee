import { NextResponse } from "next/server";
import { getAuthenticatedApiUser } from "@/lib/auth/server";
import { startSessionSchema } from "@/lib/validation/schemas";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { TIMER_PRESETS } from "@/constants/jee";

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

  const parsed = startSessionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid session parameters." },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const admin = createSupabaseAdminClient();

  // Enforce single open session
  const { data: existingOpen } = await admin
    .from("study_sessions")
    .select("id")
    .eq("user_id", authUser.userId)
    .in("status", ["active", "paused"])
    .maybeSingle();

  if (existingOpen) {
    return NextResponse.json(
      { error: "You already have an active or paused session. Finish or cancel it first." },
      { status: 409 }
    );
  }

  // Validate subject & optional chapter relationship
  const { data: subject } = await admin
    .from("subjects")
    .select("id, name, is_active")
    .eq("id", data.subjectId)
    .eq("is_active", true)
    .maybeSingle();

  if (!subject) {
    return NextResponse.json({ error: "Selected subject not found." }, { status: 400 });
  }

  if (data.chapterId) {
    const { data: chapter } = await admin
      .from("chapters")
      .select("id, subject_id")
      .eq("id", data.chapterId)
      .eq("subject_id", data.subjectId)
      .eq("is_active", true)
      .maybeSingle();

    if (!chapter) {
      return NextResponse.json(
        { error: "Selected chapter does not belong to the chosen subject." },
        { status: 400 }
      );
    }
  }

  // Validate room membership if starting in a room
  if (data.roomId) {
    const { data: membership } = await admin
      .from("room_members")
      .select("id")
      .eq("room_id", data.roomId)
      .eq("user_id", authUser.userId)
      .maybeSingle();

    if (!membership) {
      return NextResponse.json(
        { error: "You must join this study room before focusing in it." },
        { status: 403 }
      );
    }
  }

  const preset = TIMER_PRESETS[data.timerMode];
  const plannedSeconds =
    data.timerMode === "stopwatch"
      ? null
      : data.timerMode === "custom"
        ? (data.plannedDurationMinutes ?? 45) * 60
        : (preset.focusMinutes ?? 25) * 60;

  const nowIso = new Date().toISOString();

  const { data: created, error: createErr } = await admin
    .from("study_sessions")
    .insert({
      user_id: authUser.userId,
      subject_id: data.subjectId,
      chapter_id: data.chapterId ?? null,
      room_id: data.roomId ?? null,
      activity_type: data.activityType,
      timer_mode: data.timerMode,
      planned_duration_seconds: plannedSeconds,
      personal_goal: data.personalGoal,
      status: "active",
      started_at: nowIso,
      active_segment_started_at: nowIso,
      accumulated_seconds: 0,
    })
    .select(
      `
      *,
      subject:subjects(id, slug, name, short_code, accent_token),
      chapter:chapters(id, slug, name, branch)
    `
    )
    .single();

  if (createErr) {
    if (createErr.code === "23505") {
      return NextResponse.json(
        { error: "An active session already exists." },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: "Could not start session." }, { status: 500 });
  }

  if (data.roomId) {
    await admin
      .from("room_members")
      .update({
        is_focusing: true,
        current_subject: subject.name,
        last_active_at: nowIso,
      })
      .eq("room_id", data.roomId)
      .eq("user_id", authUser.userId);
  }

  return NextResponse.json(
    { session: created, elapsedSeconds: 0, serverNow: nowIso },
    { status: 201 }
  );
}
