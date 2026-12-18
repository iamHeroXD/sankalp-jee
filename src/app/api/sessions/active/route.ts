import { NextResponse } from "next/server";
import { getAuthenticatedApiUser } from "@/lib/auth/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { computeSessionElapsedSeconds } from "@/lib/sessions/engine";
import type { StudySessionRecord } from "@/types/domain";

export async function GET() {
  const authUser = await getAuthenticatedApiUser();
  if (!authUser) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const admin = createSupabaseAdminClient();
  const { data: session } = await admin
    .from("study_sessions")
    .select(
      `
      *,
      subject:subjects(id, slug, name, short_code, accent_token),
      chapter:chapters(id, slug, name, branch)
    `
    )
    .eq("user_id", authUser.userId)
    .in("status", ["active", "paused"])
    .maybeSingle();

  if (!session) {
    return NextResponse.json({ session: null, serverNow: new Date().toISOString() });
  }

  const nowMs = Date.now();
  const elapsedSeconds = computeSessionElapsedSeconds(
    session as StudySessionRecord,
    nowMs
  );

  return NextResponse.json({
    session,
    elapsedSeconds,
    serverNow: new Date(nowMs).toISOString(),
  });
}
