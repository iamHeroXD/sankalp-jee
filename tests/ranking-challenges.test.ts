import { describe, expect, it } from "vitest";
import { computeHybridScore, DEFAULT_RANKING_WEIGHTS } from "@/lib/ranking/engine";
import { evaluateChallengeProgress } from "@/lib/challenges/engine";

describe("Ranking and Challenge Engines", () => {
  it("computes balanced hybrid competitive scores prioritizing PCM balance and consistency", () => {
    const balanced = computeHybridScore(
      {
        validatedMinutes: 1680,
        targetMinutesInPeriod: 1680,
        daysGoalMet: 7,
        totalDaysInPeriod: 7,
        challengesCompleted: 5,
        totalChallengesReference: 7,
        physicsMinutes: 560,
        chemistryMinutes: 560,
        mathematicsMinutes: 560,
      },
      DEFAULT_RANKING_WEIGHTS
    );

    const skewed = computeHybridScore(
      {
        validatedMinutes: 1680,
        targetMinutesInPeriod: 1680,
        daysGoalMet: 7,
        totalDaysInPeriod: 7,
        challengesCompleted: 5,
        totalChallengesReference: 7,
        physicsMinutes: 1680,
        chemistryMinutes: 0,
        mathematicsMinutes: 0,
      },
      DEFAULT_RANKING_WEIGHTS
    );

    expect(balanced.balanceScore).toBe(1000);
    expect(skewed.balanceScore).toBe(0);
    expect(balanced.competitiveScore).toBeGreaterThan(skewed.competitiveScore);
  });

  it("evaluates daily and weekly challenge progress automatically from validated sessions", () => {
    const sessions = [
      {
        subjectSlug: "physics",
        activityType: "Problem solving",
        validatedSeconds: 3000,
        statDate: "2026-12-18",
      },
      {
        subjectSlug: "physics",
        activityType: "Revision",
        validatedSeconds: 1800,
        statDate: "2026-12-18",
      },
      {
        subjectSlug: "chemistry",
        activityType: "Revision",
        validatedSeconds: 1500,
        statDate: "2026-12-17",
      },
      {
        subjectSlug: "mathematics",
        activityType: "Practice",
        validatedSeconds: 2700,
        statDate: "2026-12-16",
      },
    ];

    expect(
      evaluateChallengeProgress({
        metricType: "subject_sessions",
        subjectSlug: "physics",
        activityType: null,
        goalValue: 2,
        sessionsInPeriod: sessions,
        todayGoalMet: false,
      })
    ).toEqual({ progress: 2, isCompleted: true });

    expect(
      evaluateChallengeProgress({
        metricType: "all_subjects_studied",
        subjectSlug: null,
        activityType: null,
        goalValue: 3,
        sessionsInPeriod: sessions,
        todayGoalMet: false,
      })
    ).toEqual({ progress: 3, isCompleted: true });

    expect(
      evaluateChallengeProgress({
        metricType: "active_days",
        subjectSlug: null,
        activityType: null,
        goalValue: 5,
        sessionsInPeriod: sessions,
        todayGoalMet: false,
      })
    ).toEqual({ progress: 3, isCompleted: false });
  });
});
