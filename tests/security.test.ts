import fs from "fs";
import path from "path";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/server", () => ({
  getAuthenticatedApiUser: vi.fn().mockResolvedValue(null),
  getOptionalAuthContext: vi.fn().mockResolvedValue(null),
}));

import { POST as startSessionPost } from "@/app/api/sessions/start/route";
import { POST as finishSessionPost } from "@/app/api/sessions/finish/route";
import { GET as analyticsGet } from "@/app/api/analytics/route";
import { GET as challengesGet } from "@/app/api/challenges/route";
import { POST as joinRoomPost } from "@/app/api/rooms/join/route";
import { PATCH as settingsPatch } from "@/app/api/settings/route";

describe("Security, Authorization, and RLS Verification", () => {
  it("rejects unauthenticated requests across all protected endpoints", async () => {
    const req = (body: unknown) =>
      new Request("http://localhost:3000/api/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

    expect((await startSessionPost(req({}))).status).toBe(401);
    expect((await finishSessionPost(req({}))).status).toBe(401);
    expect((await analyticsGet(new Request("http://localhost:3000/api/analytics"))).status).toBe(401);
    expect((await challengesGet()).status).toBe(401);
    expect((await joinRoomPost(req({ roomId: "00000000-0000-0000-0000-000000000000" }))).status).toBe(401);
    expect((await settingsPatch(req({}))).status).toBe(401);
  });

  it("enables RLS on all tables and prevents public access to private auth_identities and sessions", () => {
    const rlsSql = fs.readFileSync(
      path.resolve(process.cwd(), "supabase/migrations/0002_rls_and_policies.sql"),
      "utf-8"
    );

    const requiredTables = [
      "profiles",
      "auth_identities",
      "rate_limit_buckets",
      "exam_profiles",
      "subjects",
      "chapters",
      "study_rooms",
      "room_members",
      "study_sessions",
      "daily_stats",
      "challenges",
      "user_challenges",
      "xp_transactions",
      "achievements",
      "user_achievements",
      "friendships",
      "leaderboard_entries",
      "notifications",
      "reports",
      "platform_configs",
    ];

    for (const table of requiredTables) {
      expect(rlsSql).toContain(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY;`);
    }

    // auth_identities must have zero permissive policies
    expect(rlsSql).not.toMatch(/ON public\.auth_identities FOR/i);
    // study_sessions only readable by owner
    expect(rlsSql).toContain("USING (auth.uid() = user_id)");
    // xp_transactions never has INSERT/UPDATE policies for authenticated users
    expect(rlsSql).not.toMatch(/ON public\.xp_transactions FOR (INSERT|UPDATE|DELETE)/i);
  });
});
