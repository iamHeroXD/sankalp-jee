import { NextResponse } from "next/server";
import { getAuthenticatedApiUser } from "@/lib/auth/server";
import { joinRoomSchema } from "@/lib/validation/schemas";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit } from "@/lib/security/rate-limit";

export async function POST(request: Request) {
  const authUser = await getAuthenticatedApiUser();
  if (!authUser) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const rl = await checkRateLimit(`join-room:${authUser.userId}`, 20, 300);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many room join attempts. Wait ${rl.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = joinRoomSchema.safeParse(body);
  if (!parsed.success || (!parsed.data.roomId && !parsed.data.inviteCode)) {
    return NextResponse.json(
      { error: "Provide a room ID or invite code." },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdminClient();
  let query = admin.from("study_rooms").select("*").eq("is_archived", false);

  if (parsed.data.inviteCode) {
    query = query.eq("invite_code", parsed.data.inviteCode.toUpperCase());
  } else if (parsed.data.roomId) {
    query = query.eq("id", parsed.data.roomId);
  }

  const { data: room } = await query.maybeSingle();
  if (!room) {
    return NextResponse.json({ error: "Study room not found." }, { status: 404 });
  }

  // Check authorization for private rooms
  if (
    room.visibility === "private" &&
    room.owner_id !== authUser.userId &&
    parsed.data.inviteCode?.toUpperCase() !== room.invite_code
  ) {
    return NextResponse.json(
      { error: "This is a private room. A valid invite code is required." },
      { status: 403 }
    );
  }

  const { data: existingMember } = await admin
    .from("room_members")
    .select("id")
    .eq("room_id", room.id)
    .eq("user_id", authUser.userId)
    .maybeSingle();

  if (existingMember) {
    return NextResponse.json({ ok: true, roomId: room.id });
  }

  const { count } = await admin
    .from("room_members")
    .select("id", { count: "exact", head: true })
    .eq("room_id", room.id);

  if ((count ?? 0) >= room.max_members) {
    return NextResponse.json({ error: "This study room is currently full." }, { status: 409 });
  }

  const { error: joinErr } = await admin.from("room_members").insert({
    room_id: room.id,
    user_id: authUser.userId,
    role: room.owner_id === authUser.userId ? "owner" : "member",
  });

  if (joinErr) {
    return NextResponse.json({ error: "Could not join study room." }, { status: 500 });
  }

  return NextResponse.json({ ok: true, roomId: room.id });
}
