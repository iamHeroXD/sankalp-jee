import { NextResponse } from "next/server";
import { getAuthenticatedApiUser } from "@/lib/auth/server";
import { syncUserChallenges } from "@/lib/challenges/engine";

export async function GET() {
  const authUser = await getAuthenticatedApiUser();
  if (!authUser) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const result = await syncUserChallenges(authUser.userId);
  return NextResponse.json(result);
}
