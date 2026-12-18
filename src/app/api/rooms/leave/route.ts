import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedApiUser } from "@/lib/auth/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const leaveSchema = z.object({
  roomId: z.string().uuid(),
});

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

  const parsed = leaveSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid room ID." }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { data: room } = await admin
    .from("study_rooms")
    .select("owner_id")
    .eq("id", parsed.data.roomId)
    .maybeSingle();

  if (!room) {
    return NextResponse.json({ error: "Room not found." }, { status: 404 });
  }

  if (room.owner_id === authUser.userId) {
    // Archive room when owner leaves so no orphaned rooms remain
    await admin
      .from("study_rooms")
      .update({ is_archived: true })
      .eq("id", parsed.data.roomId);
  }

  await admin
    .from("room_members")
    .delete()
    .eq("room_id", parsed.data.roomId)
    .eq("user_id", authUser.userId);

  return NextResponse.json({ ok: true });
}
