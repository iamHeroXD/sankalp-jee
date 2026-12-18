import { describe, expect, it } from "vitest";
import {
  calculateSessionXp,
  computeLevelForXp,
  DEFAULT_XP_RULES,
  getNextLevelProgress,
} from "@/lib/xp/engine";

describe("XP and Level Engine", () => {
  it("awards XP proportional to validated focus minutes and enforces daily eligible caps", () => {
    // 25-minute session -> 25 XP
    expect(calculateSessionXp(1500, 0, DEFAULT_XP_RULES)).toEqual({
      eligibleSeconds: 1500,
      xpAmount: 25,
    });

    // Under 1 minute -> 0 XP
    expect(calculateSessionXp(45, 0, DEFAULT_XP_RULES)).toEqual({
      eligibleSeconds: 0,
      xpAmount: 0,
    });

    // Near 16h daily cap (57600s): only 600s left
    expect(calculateSessionXp(3000, 57000, DEFAULT_XP_RULES)).toEqual({
      eligibleSeconds: 600,
      xpAmount: 10,
    });
  });

  it("maps XP totals to the 5 aspirant levels cleanly", () => {
    expect(computeLevelForXp(0)).toBe("Beginner");
    expect(computeLevelForXp(250)).toBe("Focused Aspirant");
    expect(computeLevelForXp(1000)).toBe("Consistent Aspirant");
    expect(computeLevelForXp(3000)).toBe("Focus Master");
    expect(computeLevelForXp(7500)).toBe("Elite Aspirant");

    const progress = getNextLevelProgress(625);
    expect(progress.currentLevel).toBe("Focused Aspirant");
    expect(progress.nextLevel).toBe("Consistent Aspirant");
    expect(progress.progressPercent).toBe(50);
  });
});
