import { NextResponse } from "next/server";
import { getOptionalAuthContext } from "@/lib/auth/server";
import { queryLeaderboard, type LeaderboardCategory } from "@/lib/ranking/engine";
import { isSupabaseConfigured } from "@/lib/env";

const VALID_CATEGORIES = new Set<LeaderboardCategory>([
  "global",
  "india",
  "state",
  "jee_main",
  "jee_advanced",
  "weekly",
  "monthly",
  "friends",
]);

export async function GET(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({
      rows: [],
      total: 0,
      currentUserRow: null,
      periodLabel: "All-time",
    });
  }

  const { searchParams } = new URL(request.url);
  const rawCategory = (searchParams.get("category") ?? "global") as LeaderboardCategory;
  const category: LeaderboardCategory = VALID_CATEGORIES.has(rawCategory)
    ? rawCategory
    : "global";
  const state = searchParams.get("state");
  const page = Number(searchParams.get("page") ?? 1);
  const pageSize = Number(searchParams.get("pageSize") ?? 20);

  const authCtx = await getOptionalAuthContext();

  const data = await queryLeaderboard({
    category,
    state,
    page: Number.isFinite(page) ? page : 1,
    pageSize: Number.isFinite(pageSize) ? pageSize : 20,
    currentUserId: authCtx?.userId ?? null,
  });

  return NextResponse.json(data);
}
