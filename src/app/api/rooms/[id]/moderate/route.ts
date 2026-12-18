import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedApiUser } from "@/lib/auth/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const moderateSchema = z.object({
  action: z.enum(["remove_member", "archive_room", "invite_user"]),
  targetUserId: z.string().uuid().optional(),
  username: z.string().trim().min(3).max(20).optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const authUser = await getAuthenticatedApiUser();
  if (!authUser) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { id: roomId } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = moderateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid moderation action." }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { data: room } = await admin
    .from("study_rooms")
    .select("*")
    .eq("id", roomId)
    .maybeSingle();

  if (!room) {
    return NextResponse.json({ error: "Room not found." }, { status: 404 });
  }

  if (parsed.data.action === "invite_user") {
    // Members can invite friends by username if room is public, or owner can invite to private room
    if (room.visibility === "private" && room.owner_id !== authUser.userId) {
      return NextResponse.json(
        { error: "Only the room owner can invite users to a private room." },
        { status: 403 }
      );
    }
    if (!parsed.data.username) {
      return NextResponse.json({ error: "Username is required." }, { status: 400 });
    }
    const { data: targetProfile } = await admin
      .from("profiles")
      .select("id, username")
      .eq("username_lower", parsed.data.username.toLowerCase())
      .maybeSingle();

    if (!targetProfile) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    await admin.from("notifications").insert({
      user_id: targetProfile.id,
      type: "room",
      title: `Study Room Invite: ${room.name}`,
      body: `Use invite code ${room.invite_code} to join ${room.name}.`,
      href: `/rooms?code=${room.invite_code}`,
    });

    return NextResponse.json({ ok: true, invitedUsername: targetProfile.username });
  }

  if (room.owner_id !== authUser.userId) {
    return NextResponse.json({ error: "Owner authorization required." }, { status: 403 });
  }

  if (parsed.data.action === "archive_room") {
    await admin.from("study_rooms").update({ is_archived: true }).eq("id", roomId);
    return NextResponse.json({ ok: true });
  }

  if (parsed.data.action === "remove_member" && parsed.data.targetUserId) {
    if (parsed.data.targetUserId === authUser.userId) {
      return NextResponse.json({ error: "Owner cannot remove themselves." }, { status: 400 });
    }
    await admin
      .from("room_members")
      .delete()
      .eq("room_id", roomId)
      .eq("user_id", parsed.data.targetUserId);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Invalid request." }, { status: 400 });
}
