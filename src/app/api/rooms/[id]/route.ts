import { NextResponse } from "next/server";
import { getAuthenticatedApiUser } from "@/lib/auth/server";
import { getRoomDetailsForMember } from "@/lib/rooms/engine";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const authUser = await getAuthenticatedApiUser();
  if (!authUser) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { id } = await context.params;
  const details = await getRoomDetailsForMember(id, authUser.userId);
  if (!details) {
    return NextResponse.json(
      { error: "Room not found or access denied." },
      { status: 404 }
    );
  }

  return NextResponse.json(details);
}
