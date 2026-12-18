import { NextResponse } from "next/server";
import { getAuthenticatedApiUser } from "@/lib/auth/server";
import { sessionIdSchema } from "@/lib/validation/schemas";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { computeSessionElapsedSeconds } from "@/lib/sessions/engine";
import type { StudySessionRecord } from "@/types/domain";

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

  const parsed = sessionIdSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid session ID." }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { data: session } = await admin
    .from("study_sessions")
    .select("*")
    .eq("id", parsed.data.sessionId)
    .eq("user_id", authUser.userId)
    .maybeSingle();

  if (!session || session.status !== "active") {
    return NextResponse.json({ error: "Active session not found." }, { status: 404 });
  }

  const now = new Date();
  const nowIso = now.toISOString();
  const elapsed = computeSessionElapsedSeconds(session as StudySessionRecord, now.getTime());

  const { data: updated, error } = await admin
    .from("study_sessions")
    .update({
      status: "paused",
      accumulated_seconds: elapsed,
      active_segment_started_at: null,
      paused_at: nowIso,
    })
    .eq("id", session.id)
    .eq("user_id", authUser.userId)
    .eq("status", "active")
    .select(
      `
      *,
      subject:subjects(id, slug, name, short_code, accent_token),
      chapter:chapters(id, slug, name, branch)
    `
    )
    .maybeSingle();

  if (error || !updated) {
    return NextResponse.json({ error: "Could not pause session." }, { status: 409 });
  }

  if (session.room_id) {
    await admin
      .from("room_members")
      .update({ is_focusing: false, last_active_at: nowIso })
      .eq("room_id", session.room_id)
      .eq("user_id", authUser.userId);
  }

  return NextResponse.json({
    session: updated,
    elapsedSeconds: elapsed,
    serverNow: nowIso,
  });
}
