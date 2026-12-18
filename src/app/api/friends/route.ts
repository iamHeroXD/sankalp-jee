import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedApiUser } from "@/lib/auth/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const friendActionSchema = z.object({
  action: z.enum(["request", "accept", "decline"]),
  username: z.string().trim().min(3).max(20).optional(),
  friendshipId: z.string().uuid().optional(),
});

export async function GET() {
  const authUser = await getAuthenticatedApiUser();
  if (!authUser) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const admin = createSupabaseAdminClient();
  const { data } = await admin
    .from("friendships")
    .select(
      `
      id,
      status,
      requester_id,
      addressee_id,
      requester:profiles!friendships_requester_id_fkey(id, username, display_name, level, total_xp),
      addressee:profiles!friendships_addressee_id_fkey(id, username, display_name, level, total_xp)
    `
    )
    .or(`requester_id.eq.${authUser.userId},addressee_id.eq.${authUser.userId}`)
    .order("updated_at", { ascending: false });

  return NextResponse.json({ friendships: data ?? [] });
}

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

  const parsed = friendActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid friend request." }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();

  if (parsed.data.action === "request") {
    if (!parsed.data.username) {
      return NextResponse.json({ error: "Username is required." }, { status: 400 });
    }
    const { data: target } = await admin
      .from("profiles")
      .select("id, username")
      .eq("username_lower", parsed.data.username.toLowerCase())
      .maybeSingle();

    if (!target) {
      return NextResponse.json({ error: "Aspirant not found." }, { status: 404 });
    }
    if (target.id === authUser.userId) {
      return NextResponse.json({ error: "Cannot add yourself as a friend." }, { status: 400 });
    }

    const { data: existing } = await admin
      .from("friendships")
      .select("id, status")
      .or(
        `and(requester_id.eq.${authUser.userId},addressee_id.eq.${target.id}),and(requester_id.eq.${target.id},addressee_id.eq.${authUser.userId})`
      )
      .maybeSingle();

    if (existing) {
      return NextResponse.json(
        { error: `Connection already ${existing.status}.` },
        { status: 409 }
      );
    }

    await admin.from("friendships").insert({
      requester_id: authUser.userId,
      addressee_id: target.id,
      status: "pending",
    });

    await admin.from("notifications").insert({
      user_id: target.id,
      type: "friend",
      title: "New Friend Request",
      body: `@${authUser.profile?.username ?? "aspirant"} wants to connect on your study leaderboard.`,
      href: "/profile",
    });

    return NextResponse.json({ ok: true }, { status: 201 });
  }

  if (!parsed.data.friendshipId) {
    return NextResponse.json({ error: "Friendship ID is required." }, { status: 400 });
  }

  const nextStatus = parsed.data.action === "accept" ? "accepted" : "declined";
  const { error } = await admin
    .from("friendships")
    .update({ status: nextStatus })
    .eq("id", parsed.data.friendshipId)
    .eq("addressee_id", authUser.userId);

  if (error) {
    return NextResponse.json({ error: "Could not update request." }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
