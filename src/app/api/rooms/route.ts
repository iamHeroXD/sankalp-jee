import { NextResponse } from "next/server";
import { getAuthenticatedApiUser } from "@/lib/auth/server";
import { createRoomSchema } from "@/lib/validation/schemas";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { generateInviteCode, listVisibleRoomsForUser } from "@/lib/rooms/engine";
import { checkRateLimit } from "@/lib/security/rate-limit";

export async function GET() {
  const authUser = await getAuthenticatedApiUser();
  if (!authUser) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const rooms = await listVisibleRoomsForUser(authUser.userId);
  return NextResponse.json(rooms);
}

export async function POST(request: Request) {
  const authUser = await getAuthenticatedApiUser();
  if (!authUser) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const rl = await checkRateLimit(`create-room:${authUser.userId}`, 5, 3600);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Room creation limit reached. Try again in ${rl.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = createRoomSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid room details." },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const admin = createSupabaseAdminClient();
  const inviteCode = generateInviteCode();

  const { data: room, error: roomErr } = await admin
    .from("study_rooms")
    .insert({
      owner_id: authUser.userId,
      name: data.name,
      description: data.description,
      visibility: data.visibility,
      invite_code: inviteCode,
      subject_id: data.subjectId ?? null,
      daily_target_minutes: data.dailyTargetMinutes,
      max_members: data.maxMembers,
    })
    .select("*")
    .single();

  if (roomErr || !room) {
    return NextResponse.json({ error: "Could not create study room." }, { status: 500 });
  }

  await admin.from("room_members").insert({
    room_id: room.id,
    user_id: authUser.userId,
    role: "owner",
  });

  return NextResponse.json({ ok: true, room }, { status: 201 });
}
