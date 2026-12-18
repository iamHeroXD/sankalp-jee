import crypto from "crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { RoomMemberRecord, StudyRoomRecord } from "@/types/domain";

export function generateInviteCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 8; i += 1) {
    code += chars[crypto.randomInt(0, chars.length)];
  }
  return code;
}

export async function listVisibleRoomsForUser(userId: string): Promise<{
  publicRooms: StudyRoomRecord[];
  myRooms: StudyRoomRecord[];
}> {
  const admin = createSupabaseAdminClient();

  const [{ data: publicRaw }, { data: memberRows }] = await Promise.all([
    admin
      .from("study_rooms")
      .select("*, subject:subjects(name)")
      .eq("visibility", "public")
      .eq("is_archived", false)
      .order("created_at", { ascending: false })
      .limit(40),
    admin
      .from("room_members")
      .select("room_id, study_rooms(*, subject:subjects(name))")
      .eq("user_id", userId),
  ]);

  const myRoomIds = new Set<string>();
  const myRoomsRaw: Array<Record<string, unknown>> = [];
  for (const row of memberRows ?? []) {
    const room = row.study_rooms as unknown as Record<string, unknown> | null;
    if (room && !room.is_archived) {
      myRoomIds.add(room.id as string);
      myRoomsRaw.push(room);
    }
  }

  const allIds = Array.from(
    new Set([
      ...(publicRaw ?? []).map((r) => r.id),
      ...myRoomsRaw.map((r) => r.id as string),
    ])
  );

  const countsByRoom = new Map<string, { members: number; focusing: number }>();
  if (allIds.length > 0) {
    const { data: members } = await admin
      .from("room_members")
      .select("room_id, is_focusing")
      .in("room_id", allIds);

    for (const m of members ?? []) {
      const c = countsByRoom.get(m.room_id) ?? { members: 0, focusing: 0 };
      c.members += 1;
      if (m.is_focusing) c.focusing += 1;
      countsByRoom.set(m.room_id, c);
    }
  }

  const mapRoom = (r: Record<string, unknown>): StudyRoomRecord => {
    const c = countsByRoom.get(r.id as string) ?? { members: 0, focusing: 0 };
    const subj = r.subject as { name?: string } | null;
    return {
      id: r.id as string,
      owner_id: r.owner_id as string,
      name: r.name as string,
      description: (r.description as string) ?? "",
      visibility: r.visibility as "public" | "private",
      invite_code: r.invite_code as string,
      subject_id: (r.subject_id as string | null) ?? null,
      daily_target_minutes: (r.daily_target_minutes as number) ?? 180,
      max_members: (r.max_members as number) ?? 50,
      is_archived: Boolean(r.is_archived),
      created_at: r.created_at as string,
      subject_name: subj?.name ?? "All Subjects",
      member_count: c.members,
      active_focus_count: c.focusing,
    };
  };

  return {
    publicRooms: (publicRaw ?? []).map((r) => mapRoom(r as unknown as Record<string, unknown>)),
    myRooms: myRoomsRaw.map(mapRoom),
  };
}

export async function getRoomDetailsForMember(
  roomId: string,
  userId: string
): Promise<{
  room: StudyRoomRecord;
  members: RoomMemberRecord[];
  isMember: boolean;
  myRole: "owner" | "moderator" | "member" | null;
} | null> {
  const admin = createSupabaseAdminClient();

  const { data: room } = await admin
    .from("study_rooms")
    .select("*, subject:subjects(name)")
    .eq("id", roomId)
    .eq("is_archived", false)
    .maybeSingle();

  if (!room) return null;

  const { data: membersRaw } = await admin
    .from("room_members")
    .select(
      `
      *,
      profile:profiles(username, display_name, avatar_seed, level)
    `
    )
    .eq("room_id", roomId)
    .order("is_focusing", { ascending: false })
    .order("session_minutes_in_room", { ascending: false });

  const members = (membersRaw ?? []) as unknown as RoomMemberRecord[];
  const self = members.find((m) => m.user_id === userId) ?? null;

  // Enforce private room authorization: only members or owner can view private rooms
  if (room.visibility === "private" && !self && room.owner_id !== userId) {
    return null;
  }

  const subj = room.subject as { name?: string } | null;

  return {
    room: {
      id: room.id,
      owner_id: room.owner_id,
      name: room.name,
      description: room.description,
      visibility: room.visibility,
      invite_code: room.invite_code,
      subject_id: room.subject_id,
      daily_target_minutes: room.daily_target_minutes,
      max_members: room.max_members,
      is_archived: room.is_archived,
      created_at: room.created_at,
      subject_name: subj?.name ?? "All Subjects",
      member_count: members.length,
      active_focus_count: members.filter((m) => m.is_focusing).length,
    },
    members,
    isMember: Boolean(self),
    myRole: self?.role ?? null,
  };
}
