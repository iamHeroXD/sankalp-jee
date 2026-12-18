import { NextResponse } from "next/server";
import { getAuthenticatedApiUser } from "@/lib/auth/server";
import { getUserAnalytics, type AnalyticsRange } from "@/lib/analytics/engine";

const VALID_RANGES = new Set<AnalyticsRange>(["7d", "30d", "90d", "all"]);

export async function GET(request: Request) {
  const authUser = await getAuthenticatedApiUser();
  if (!authUser) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const rawRange = (searchParams.get("range") ?? "30d") as AnalyticsRange;
  const range: AnalyticsRange = VALID_RANGES.has(rawRange) ? rawRange : "30d";

  const summary = await getUserAnalytics(authUser.userId, range);
  return NextResponse.json(summary);
}
