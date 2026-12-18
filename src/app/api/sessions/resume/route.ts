import { NextResponse } from "next/server";
import { getAuthenticatedApiUser } from "@/lib/auth/server";
import { sessionIdSchema } from "@/lib/validation/schemas";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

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
    .select("*, subject:subjects(name)")
    .eq("id", parsed.data.sessionId)
    .eq("user_id", authUser.userId)
    .maybeSingle();

  if (!session || session.status !== "paused") {
    return NextResponse.json({ error: "Paused session not found." }, { status: 404 });
  }

  const nowIso = new Date().toISOString();
  const { data: updated, error } = await admin
    .from("study_sessions")
    .update({
      status: "active",
      active_segment_started_at: nowIso,
      paused_at: null,
    })
    .eq("id", session.id)
    .eq("user_id", authUser.userId)
    .eq("status", "paused")
    .select(
      `
      *,
      subject:subjects(id, slug, name, short_code, accent_token),
      chapter:chapters(id, slug, name, branch)
    `
    )
    .maybeSingle();

  if (error || !updated) {
    return NextResponse.json({ error: "Could not resume session." }, { status: 409 });
  }

  if (session.room_id) {
    const subjName = (session.subject as { name?: string } | null)?.name ?? null;
    await admin
      .from("room_members")
      .update({
        is_focusing: true,
        current_subject: subjName,
        last_active_at: nowIso,
      })
      .eq("room_id", session.room_id)
      .eq("user_id", authUser.userId);
  }

  return NextResponse.json({
    session: updated,
    elapsedSeconds: updated.accumulated_seconds,
    serverNow: nowIso,
  });
}
