"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, Compass } from "lucide-react";
import {
  EXAM_OPTIONS,
  getConfigurableAttemptYears,
  INDIAN_STATES_AND_UTS,
} from "@/constants/jee";
import { useTheme } from "@/components/theme/ThemeProvider";
import { ClayBadge, ClayButton, ClayCard } from "@/components/ui/clay";
import type { TargetExam, ThemeMode } from "@/types/domain";

const SUBJECT_CHOICES = ["Physics", "Chemistry", "Mathematics"] as const;

export function OnboardingForm({
  username,
  initialDisplayName,
  initialTheme,
}: {
  username: string;
  initialDisplayName: string;
  initialTheme: ThemeMode;
}) {
  const router = useRouter();
  const { setTheme } = useTheme();
  const attemptYears = getConfigurableAttemptYears();

  const [displayName, setDisplayName] = useState(initialDisplayName || username);
  const [targetExam, setTargetExam] = useState<TargetExam>("Both");
  const [attemptYear, setAttemptYear] = useState<number>(attemptYears[1] ?? attemptYears[0]);
  const [state, setState] = useState<string>("");
  const [dailyTargetMinutes, setDailyTargetMinutes] = useState<number>(240);
  const [preferredTheme, setPreferredTheme] = useState<ThemeMode>(initialTheme);
  const [focusSubjects, setFocusSubjects] = useState<string[]>([
    "Physics",
    "Chemistry",
    "Mathematics",
  ]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const toggleSubject = (subj: string) => {
    setFocusSubjects((prev) => {
      if (prev.includes(subj)) {
        if (prev.length === 1) return prev;
        return prev.filter((s) => s !== subj);
      }
      return [...prev, subj];
    });
  };

  const handleThemePick = (next: ThemeMode) => {
    setPreferredTheme(next);
    setTheme(next);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);

    try {
      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: displayName.trim(),
          targetExam,
          attemptYear,
          state: state || null,
          dailyTargetMinutes,
          preferredTheme,
          focusSubjects,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not complete onboarding.");
        return;
      }
      router.push(data.redirectTo || "/dashboard");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <ClayCard variant="elevated" className="w-full max-w-2xl p-6 sm:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--clay-border)] pb-4">
        <div className="flex items-center gap-3">
          <div className="clay-inset flex h-10 w-10 items-center justify-center rounded-xl text-[var(--accent)]">
            <Compass className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">Personalize your preparation</h1>
            <p className="text-xs text-[var(--text-secondary)]">
              Set your JEE target and daily focus goal. You can update this anytime.
            </p>
          </div>
        </div>
        <ClayBadge tone="accent">@{username}</ClayBadge>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[var(--error)]/35 bg-[var(--error)]/12 px-4 py-3 text-xs font-medium text-[var(--error)]"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="onb-name" className="block text-xs font-semibold text-[var(--text-secondary)]">
              Display name
            </label>
            <input
              id="onb-name"
              type="text"
              required
              minLength={2}
              maxLength={40}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="clay-input w-full px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="onb-state" className="block text-xs font-semibold text-[var(--text-secondary)]">
              State / UT (optional, for regional rank)
            </label>
            <select
              id="onb-state"
              value={state}
              onChange={(e) => setState(e.target.value)}
              className="clay-input w-full px-3.5 py-2.5 text-sm"
            >
              <option value="">Prefer not to specify</option>
              {INDIAN_STATES_AND_UTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-[var(--text-secondary)]">
              Target examination
            </span>
            <div className="grid grid-cols-3 gap-2">
              {EXAM_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setTargetExam(opt)}
                  className={
                    targetExam === opt
                      ? "clay-button-accent py-2.5 px-2 text-xs font-semibold cursor-pointer"
                      : "clay-button py-2.5 px-2 text-xs font-medium cursor-pointer"
                  }
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="onb-year" className="block text-xs font-semibold text-[var(--text-secondary)]">
              Attempt year
            </label>
            <select
              id="onb-year"
              value={attemptYear}
              onChange={(e) => setAttemptYear(Number(e.target.value))}
              className="clay-input w-full px-3.5 py-2.5 text-sm font-mono"
            >
              {attemptYears.map((yr) => (
                <option key={yr} value={yr}>
                  JEE {yr}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-2">
          <span className="block text-xs font-semibold text-[var(--text-secondary)]">
            Focus subjects
          </span>
          <div className="flex flex-wrap gap-2.5">
            {SUBJECT_CHOICES.map((subj) => {
              const selected = focusSubjects.includes(subj);
              return (
                <button
                  key={subj}
                  type="button"
                  onClick={() => toggleSubject(subj)}
                  className={
                    selected
                      ? "clay-button-accent inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold cursor-pointer"
                      : "clay-button inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium cursor-pointer"
                  }
                >
                  {selected && <CheckCircle2 className="h-3.5 w-3.5" />}
                  <span>{subj}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="clay-inset rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <label htmlFor="onb-target" className="text-xs font-semibold text-[var(--text-secondary)]">
              Daily personal study target
            </label>
            <span className="font-mono text-sm font-bold text-[var(--accent)]">
              {Math.floor(dailyTargetMinutes / 60)}h {dailyTargetMinutes % 60}m ({dailyTargetMinutes}m)
            </span>
          </div>
          <input
            id="onb-target"
            type="range"
            min={60}
            max={600}
            step={30}
            value={dailyTargetMinutes}
            onChange={(e) => setDailyTargetMinutes(Number(e.target.value))}
            className="w-full accent-[var(--accent)] cursor-pointer"
          />
          <div className="flex justify-between text-[11px] text-[var(--text-secondary)]">
            <span>1h (Light)</span>
            <span>4h (Balanced)</span>
            <span>8h (Intensive)</span>
            <span>10h (Peak)</span>
          </div>
        </div>

        <div className="space-y-2">
          <span className="block text-xs font-semibold text-[var(--text-secondary)]">
            Preferred appearance
          </span>
          <div className="grid grid-cols-2 gap-3">
            {(["dark", "light"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => handleThemePick(mode)}
                className={
                  preferredTheme === mode
                    ? "clay-button-accent py-2.5 text-xs font-semibold capitalize cursor-pointer"
                    : "clay-button py-2.5 text-xs font-medium capitalize cursor-pointer"
                }
              >
                {mode} theme
              </button>
            ))}
          </div>
        </div>

        <ClayButton
          type="submit"
          variant="accent"
          size="lg"
          disabled={saving}
          className="w-full"
        >
          <span>{saving ? "Saving setup..." : "Enter dashboard"}</span>
          <ArrowRight className="h-4 w-4" />
        </ClayButton>
      </form>
    </ClayCard>
  );
}
