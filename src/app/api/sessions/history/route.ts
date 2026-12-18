import { NextResponse } from "next/server";
import { getAuthenticatedApiUser } from "@/lib/auth/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function GET(request: Request) {
  const authUser = await getAuthenticatedApiUser();
  if (!authUser) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const limit = Math.min(50, Math.max(5, Number(searchParams.get("limit") ?? 20)));

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("study_sessions")
    .select(
      `
      *,
      subject:subjects(id, slug, name, short_code, accent_token),
      chapter:chapters(id, slug, name, branch)
    `
    )
    .eq("user_id", authUser.userId)
    .eq("status", "completed")
    .order("ended_at", { ascending: false })
    .limit(limit);

  if (error) {
    return NextResponse.json({ error: "Failed to fetch session history." }, { status: 500 });
  }

  return NextResponse.json({ sessions: data ?? [] });
}
