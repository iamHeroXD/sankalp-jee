import { describe, expect, it } from "vitest";
import {
  computeNextStreak,
  computeSessionElapsedSeconds,
  validateSessionDuration,
} from "@/lib/sessions/engine";
import { DEFAULT_XP_RULES } from "@/lib/xp/engine";

describe("Focus Session Engine", () => {
  it("computes accurate server-timestamp elapsed seconds for active and paused sessions", () => {
    const nowMs = new Date("2026-12-18T10:30:00.000Z").getTime();

    const activeElapsed = computeSessionElapsedSeconds(
      {
        status: "active",
        accumulated_seconds: 600,
        active_segment_started_at: "2026-12-18T10:20:00.000Z",
        planned_duration_seconds: 1500,
      },
      nowMs
    );
    expect(activeElapsed).toBe(1200);

    const pausedElapsed = computeSessionElapsedSeconds(
      {
        status: "paused",
        accumulated_seconds: 900,
        active_segment_started_at: null,
        planned_duration_seconds: 1500,
      },
      nowMs
    );
    expect(pausedElapsed).toBe(900);
  });

  it("bounds timed sessions and flags abnormally long sessions", () => {
    const bounded = validateSessionDuration(2400, 1500, DEFAULT_XP_RULES);
    expect(bounded.validatedSeconds).toBe(1500);
    expect(bounded.isFlagged).toBe(false);

    const suspicious = validateSessionDuration(30_000, null, DEFAULT_XP_RULES);
    expect(suspicious.isFlagged).toBe(true);
    expect(suspicious.validatedSeconds).toBe(DEFAULT_XP_RULES.suspicious_session_minutes * 60);
  });

  it("computes consecutive daily streaks accurately", () => {
    expect(
      computeNextStreak({
        lastStudyDate: null,
        currentStreak: 0,
        longestStreak: 0,
        todayKey: "2026-12-18",
      })
    ).toEqual({ currentStreak: 1, longestStreak: 1, lastStudyDate: "2026-12-18" });

    expect(
      computeNextStreak({
        lastStudyDate: "2026-12-17",
        currentStreak: 4,
        longestStreak: 6,
        todayKey: "2026-12-18",
      })
    ).toEqual({ currentStreak: 5, longestStreak: 6, lastStudyDate: "2026-12-18" });

    // Missed a day resets streak to 1 while preserving longestStreak
    expect(
      computeNextStreak({
        lastStudyDate: "2026-12-15",
        currentStreak: 4,
        longestStreak: 10,
        todayKey: "2026-12-18",
      })
    ).toEqual({ currentStreak: 1, longestStreak: 10, lastStudyDate: "2026-12-18" });
  });
});
