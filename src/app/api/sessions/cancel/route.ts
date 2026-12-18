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
  const nowIso = new Date().toISOString();

  const { data: cancelled, error } = await admin
    .from("study_sessions")
    .update({
      status: "cancelled",
      ended_at: nowIso,
      active_segment_started_at: null,
      paused_at: null,
    })
    .eq("id", parsed.data.sessionId)
    .eq("user_id", authUser.userId)
    .in("status", ["active", "paused"])
    .select("id, room_id")
    .maybeSingle();

  if (error || !cancelled) {
    return NextResponse.json({ error: "No active session to cancel." }, { status: 404 });
  }

  if (cancelled.room_id) {
    await admin
      .from("room_members")
      .update({ is_focusing: false, current_subject: null, last_active_at: nowIso })
      .eq("room_id", cancelled.room_id)
      .eq("user_id", authUser.userId);
  }

  return NextResponse.json({ ok: true });
}
