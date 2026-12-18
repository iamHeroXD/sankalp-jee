import { NextResponse } from "next/server";
import { getAuthenticatedApiUser } from "@/lib/auth/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function GET() {
  const authUser = await getAuthenticatedApiUser();
  if (!authUser) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const admin = createSupabaseAdminClient();
  const { data } = await admin
    .from("notifications")
    .select("*")
    .eq("user_id", authUser.userId)
    .order("created_at", { ascending: false })
    .limit(25);

  return NextResponse.json({ notifications: data ?? [] });
}

export async function PATCH() {
  const authUser = await getAuthenticatedApiUser();
  if (!authUser) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const admin = createSupabaseAdminClient();
  await admin
    .from("notifications")
    .update({ is_read: true })
    .eq("user_id", authUser.userId)
    .eq("is_read", false);

  return NextResponse.json({ ok: true });
}
