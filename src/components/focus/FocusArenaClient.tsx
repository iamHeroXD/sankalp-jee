"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Coffee,
  Pause,
  Play,
  RotateCcw,
  Square,
  Target,
  Timer,
  XCircle,
} from "lucide-react";
import { STUDY_ACTIVITIES, TIMER_PRESETS } from "@/constants/jee";
import { ClayBadge, ClayButton, ClayCard, ClayProgressBar } from "@/components/ui/clay";
import { formatDuration, formatMinutesReadable } from "@/lib/utils";
import type {
  ChapterRecord,
  StudyActivity,
  StudyRoomRecord,
  StudySessionRecord,
  SubjectRecord,
  TimerMode,
} from "@/types/domain";
import type { FinishSessionResult } from "@/lib/sessions/engine";

interface FocusArenaClientProps {
  subjects: SubjectRecord[];
  chapters: ChapterRecord[];
  myRooms: StudyRoomRecord[];
  initialSession: StudySessionRecord | null;
  initialElapsedSeconds: number;
  initialServerNow: string;
  initialRoomId?: string | null;
  dailyTargetMinutes: number;
}

export function FocusArenaClient({
  subjects,
  chapters,
  myRooms,
  initialSession,
  initialElapsedSeconds,
  initialServerNow,
  initialRoomId = null,
  dailyTargetMinutes,
}: FocusArenaClientProps) {
  const [session, setSession] = useState<StudySessionRecord | null>(initialSession);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(initialElapsedSeconds);
  const [serverOffsetMs, setServerOffsetMs] = useState<number>(() => {
    const srv = new Date(initialServerNow).getTime();
    return Number.isNaN(srv) ? 0 : Date.now() - srv;
  });

  // Pre-start form state
  const [subjectId, setSubjectId] = useState<string>(subjects[0]?.id ?? "");
  const [chapterId, setChapterId] = useState<string>(
    () => chapters.find((c) => c.subject_id === subjects[0]?.id)?.id ?? ""
  );
  const [activityType, setActivityType] = useState<StudyActivity>("Problem solving");
  const [timerMode, setTimerMode] = useState<TimerMode>("deep_focus");
  const [customMinutes, setCustomMinutes] = useState<number>(45);
  const [personalGoal, setPersonalGoal] = useState<string>("");
  const [roomId, setRoomId] = useState<string>(initialRoomId ?? "");

  // Active controls
  const [notes, setNotes] = useState<string>(initialSession?.notes ?? "");
  const [confirmCancel, setConfirmCancel] = useState<boolean>(false);
  const [busy, setBusy] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingFinishRetry, setPendingFinishRetry] = useState<boolean>(false);

  // Completion & break state
  const [completionResult, setCompletionResult] = useState<FinishSessionResult | null>(null);
  const [breakRemainingSeconds, setBreakRemainingSeconds] = useState<number | null>(null);
  const autoFinishedRef = useRef<string | null>(null);

  const filteredChapters = useMemo(
    () => chapters.filter((c) => c.subject_id === subjectId),
    [chapters, subjectId]
  );

  const handleSelectSubject = (nextSubjectId: string) => {
    setSubjectId(nextSubjectId);
    const firstChapter = chapters.find((c) => c.subject_id === nextSubjectId);
    setChapterId(firstChapter?.id ?? "");
  };

  const computeLiveElapsed = useCallback(
    (s: StudySessionRecord | null, offsetMs: number): number => {
      if (!s) return 0;
      let total = s.accumulated_seconds || 0;
      if (s.status === "active" && s.active_segment_started_at) {
        const estimatedServerNowMs = Date.now() - offsetMs;
        const segStartMs = new Date(s.active_segment_started_at).getTime();
        if (!Number.isNaN(segStartMs) && estimatedServerNowMs > segStartMs) {
          total += Math.floor((estimatedServerNowMs - segStartMs) / 1000);
        }
      }
      return total;
    },
    []
  );

  const syncActiveSessionFromServer = useCallback(async () => {
    try {
      const res = await fetch("/api/sessions/active", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data.serverNow) {
        const srv = new Date(data.serverNow).getTime();
        if (!Number.isNaN(srv)) {
          setServerOffsetMs(Date.now() - srv);
        }
      }
      setSession(data.session ?? null);
      if (data.session) {
        setElapsedSeconds(data.elapsedSeconds ?? 0);
      }
    } catch {
      // Retain local display on transient offline glitch
    }
  }, []);

  // Re-sync when browser wakes from suspension / tab focus
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "visible" && session) {
        syncActiveSessionFromServer();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [session, syncActiveSessionFromServer]);

  // Warn before closing tab if session is active
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (session && session.status === "active") {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [session]);

  const handleFinish = useCallback(async () => {
    if (!session || busy) return;
    setBusy(true);
    setError(null);
    setPendingFinishRetry(false);

    try {
      const res = await fetch("/api/sessions/finish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: session.id, notes }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Your session could not be saved. Try reconnecting.");
        setPendingFinishRetry(true);
        return;
      }

      const mode = session.timer_mode;
      setSession(null);
      setCompletionResult(data.result);
      setNotes("");
      const breakMins = TIMER_PRESETS[mode]?.breakMinutes ?? 5;
      setBreakRemainingSeconds(breakMins * 60);
    } catch {
      setError("Your session could not be saved. Try reconnecting.");
      setPendingFinishRetry(true);
    } finally {
      setBusy(false);
    }
  }, [session, busy, notes]);

  // Accurate timestamp-derived display tick (every 250ms, never accumulates drift)
  useEffect(() => {
    if (!session || session.status !== "active") return;
    const tick = () => {
      const next = computeLiveElapsed(session, serverOffsetMs);
      setElapsedSeconds(next);

      if (
        session.planned_duration_seconds &&
        next >= session.planned_duration_seconds &&
        autoFinishedRef.current !== session.id
      ) {
        autoFinishedRef.current = session.id;
        handleFinish();
      }
    };
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [session, serverOffsetMs, computeLiveElapsed, handleFinish]);

  // Break countdown tick
  useEffect(() => {
    if (breakRemainingSeconds === null || breakRemainingSeconds <= 0) return;
    const id = setInterval(() => {
      setBreakRemainingSeconds((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [breakRemainingSeconds]);

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCompletionResult(null);
    setBreakRemainingSeconds(null);
    setBusy(true);

    try {
      const res = await fetch("/api/sessions/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subjectId,
          chapterId: chapterId || null,
          roomId: roomId || null,
          activityType,
          timerMode,
          plannedDurationMinutes: timerMode === "custom" ? customMinutes : undefined,
          personalGoal: personalGoal.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not start session.");
        if (res.status === 409) {
          await syncActiveSessionFromServer();
        }
        return;
      }

      const srv = new Date(data.serverNow).getTime();
      if (!Number.isNaN(srv)) setServerOffsetMs(Date.now() - srv);
      autoFinishedRef.current = null;
      setSession(data.session);
      setElapsedSeconds(0);
    } catch {
      setError("Connection error. Could not start focus session.");
    } finally {
      setBusy(false);
    }
  };

  const handlePause = async () => {
    if (!session || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/sessions/pause", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: session.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not pause session.");
        return;
      }
      setSession(data.session);
      setElapsedSeconds(data.elapsedSeconds ?? elapsedSeconds);
    } catch {
      setError("Connection error while pausing.");
    } finally {
      setBusy(false);
    }
  };

  const handleResume = async () => {
    if (!session || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/sessions/resume", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: session.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not resume session.");
        return;
      }
      const srv = new Date(data.serverNow).getTime();
      if (!Number.isNaN(srv)) setServerOffsetMs(Date.now() - srv);
      setSession(data.session);
      setElapsedSeconds(data.elapsedSeconds ?? elapsedSeconds);
    } catch {
      setError("Connection error while resuming.");
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async () => {
    if (!session || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/sessions/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: session.id }),
      });
      if (!res.ok) {
        const data = await res.json();
        setError(data.error ?? "Could not cancel session.");
        return;
      }
      setSession(null);
      setConfirmCancel(false);
      setElapsedSeconds(0);
      setNotes("");
    } catch {
      setError("Connection error while cancelling.");
    } finally {
      setBusy(false);
    }
  };

  // Completion Screen + Optional Break Timer
  if (!session && completionResult) {
    const mins = Math.floor(completionResult.session.validated_seconds / 60);
    const totalXpFromBlock = completionResult.xpEarned + completionResult.dailyGoalBonusXp;
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        className="mx-auto max-w-2xl space-y-6"
      >
        <ClayCard variant="elevated" className="p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-3">
            <div className="clay-inset flex h-12 w-12 items-center justify-center rounded-2xl text-[var(--success)]">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Focus block completed</h1>
              <p className="text-xs text-[var(--text-secondary)]">
                Validated against server timestamps and recorded to your log.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
            <div className="clay-inset rounded-2xl p-3.5">
              <div className="text-[11px] text-[var(--text-secondary)]">Duration</div>
              <div className="mt-1 font-mono text-xl font-bold">
                {mins > 0 ? formatMinutesReadable(mins) : `${completionResult.session.validated_seconds}s`}
              </div>
            </div>
            <div className="clay-inset rounded-2xl p-3.5">
              <div className="text-[11px] text-[var(--text-secondary)]">Subject</div>
              <div className="mt-1 text-sm font-semibold truncate">
                {completionResult.session.subject?.name ?? "Study"}
              </div>
            </div>
            <div className="clay-inset rounded-2xl p-3.5">
              <div className="text-[11px] text-[var(--text-secondary)]">Activity</div>
              <div className="mt-1 text-sm font-semibold truncate">
                {completionResult.session.activity_type}
              </div>
            </div>
            <div className="clay-inset rounded-2xl p-3.5">
              <div className="text-[11px] text-[var(--text-secondary)]">XP Earned</div>
              <div className="mt-1 font-mono text-xl font-bold text-[var(--accent)]">
                +{totalXpFromBlock}
              </div>
            </div>
          </div>

          {completionResult.session.chapter?.name && (
            <div className="clay-inset rounded-xl px-4 py-2.5 text-xs text-[var(--text-secondary)]">
              Chapter:{" "}
              <span className="font-semibold text-[var(--text-primary)]">
                {completionResult.session.chapter.name}
              </span>
            </div>
          )}

          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-[var(--text-secondary)]">Updated daily progress</span>
              <span className="font-mono font-semibold">
                {formatMinutesReadable(completionResult.todayTotalMinutes)} /{" "}
                {formatMinutesReadable(completionResult.dailyTargetMinutes)}
              </span>
            </div>
            <ClayProgressBar
              value={completionResult.todayTotalMinutes}
              max={completionResult.dailyTargetMinutes}
            />
          </div>

          {(completionResult.completedChallenges.length > 0 ||
            completionResult.unlockedAchievements.length > 0) && (
            <div className="clay-inset rounded-2xl p-4 space-y-2">
              {completionResult.completedChallenges.map((title) => (
                <div key={title} className="flex items-center gap-2 text-xs font-semibold text-[var(--success)]">
                  <Target className="h-4 w-4" />
                  <span>Challenge completed: {title}</span>
                </div>
              ))}
              {completionResult.unlockedAchievements.map((title) => (
                <div key={title} className="flex items-center gap-2 text-xs font-semibold text-[var(--accent)]">
                  <Award className="h-4 w-4" />
                  <span>Achievement unlocked: {title}</span>
                </div>
              ))}
            </div>
          )}

          {/* Optional Break Timer */}
          {breakRemainingSeconds !== null && (
            <div className="clay-surface rounded-2xl p-5 flex flex-col items-center justify-between gap-4 sm:flex-row">
              <div className="flex items-center gap-3">
                <Coffee className="h-5 w-5 text-[var(--accent-secondary)]" />
                <div>
                  <div className="text-sm font-semibold">Recommended Recovery Break</div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    Break time does not count toward competitive study hours.
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono text-xl font-bold text-[var(--accent-secondary)]">
                  {formatDuration(breakRemainingSeconds)}
                </span>
                <ClayButton
                  type="button"
                  size="sm"
                  onClick={() => setBreakRemainingSeconds(null)}
                >
                  Skip break
                </ClayButton>
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-3 pt-2">
            <ClayButton
              type="button"
              variant="accent"
              onClick={() => {
                setCompletionResult(null);
                setBreakRemainingSeconds(null);
              }}
            >
              <Play className="h-4 w-4" />
              <span>Start another session</span>
            </ClayButton>
            <Link href="/dashboard" className="clay-button px-4 py-2.5 text-sm font-semibold">
              Back to dashboard
            </Link>
          </div>
        </ClayCard>
      </motion.div>
    );
  }

  // Active / Paused Timer View
  if (session) {
    const planned = session.planned_duration_seconds;
    const isCountdown = Boolean(planned);
    const displaySeconds = isCountdown
      ? Math.max(0, (planned as number) - elapsedSeconds)
      : elapsedSeconds;
    const progressPct = isCountdown
      ? Math.min(100, Math.round((elapsedSeconds / (planned as number)) * 100))
      : Math.min(100, Math.round((elapsedSeconds / 3600) * 100));

    const radius = 112;
    const circumference = 2 * Math.PI * radius;
    const dashOffset = circumference * (1 - progressPct / 100);

    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <ClayCard variant="elevated" className="p-6 sm:p-10 space-y-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <ClayBadge tone="accent">{session.subject?.name ?? "Study"}</ClayBadge>
              <ClayBadge tone="sage">{session.activity_type}</ClayBadge>
              <ClayBadge tone={session.status === "active" ? "success" : "neutral"}>
                {session.status === "active" ? "Live · Synced" : "Paused"}
              </ClayBadge>
            </div>
            <span className="text-xs font-mono text-[var(--text-secondary)]">
              {TIMER_PRESETS[session.timer_mode]?.label}
            </span>
          </div>

          {session.chapter?.name && (
            <div className="text-center text-sm font-medium text-[var(--text-secondary)]">
              Chapter:{" "}
              <span className="text-[var(--text-primary)] font-semibold">
                {session.chapter.name}
              </span>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-[var(--error)]/40 bg-[var(--error)]/12 p-3.5 text-xs text-[var(--error)] flex items-center justify-between gap-3">
              <span className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                {error}
              </span>
              {pendingFinishRetry && (
                <ClayButton type="button" size="sm" onClick={handleFinish}>
                  <RotateCcw className="h-3.5 w-3.5" /> Retry
                </ClayButton>
              )}
            </div>
          )}

          {/* Circular Clay Timer */}
          <div className="flex flex-col items-center justify-center py-2">
            <div className="clay-inset relative flex h-64 w-64 items-center justify-center rounded-full">
              <svg className="h-64 w-64 -rotate-90" viewBox="0 0 260 260">
                <circle
                  cx="130"
                  cy="130"
                  r={radius}
                  fill="none"
                  stroke="var(--clay-border-strong)"
                  strokeWidth="10"
                />
                <circle
                  cx="130"
                  cy="130"
                  r={radius}
                  fill="none"
                  stroke={session.status === "active" ? "var(--accent)" : "var(--text-secondary)"}
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  className="transition-[stroke-dashoffset] duration-300"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono text-4xl font-bold tracking-tight sm:text-5xl">
                  {formatDuration(displaySeconds)}
                </span>
                <span className="mt-1.5 text-xs text-[var(--text-secondary)]">
                  {isCountdown ? `${progressPct}% elapsed` : "Elapsed focus"}
                </span>
              </div>
            </div>
          </div>

          {session.personal_goal && (
            <div className="clay-inset rounded-xl px-4 py-2.5 text-center text-xs text-[var(--text-secondary)]">
              Goal: <span className="text-[var(--text-primary)]">{session.personal_goal}</span>
            </div>
          )}

          {/* Primary Timer Controls */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            {session.status === "active" ? (
              <ClayButton type="button" size="lg" onClick={handlePause} disabled={busy}>
                <Pause className="h-4 w-4" />
                <span>Pause</span>
              </ClayButton>
            ) : (
              <ClayButton
                type="button"
                variant="accent"
                size="lg"
                onClick={handleResume}
                disabled={busy}
              >
                <Play className="h-4 w-4" />
                <span>Resume</span>
              </ClayButton>
            )}

            <ClayButton
              type="button"
              variant="accent"
              size="lg"
              onClick={handleFinish}
              disabled={busy}
            >
              <Square className="h-4 w-4 fill-current" />
              <span>{busy ? "Saving..." : "Finish session"}</span>
            </ClayButton>

            {!confirmCancel ? (
              <ClayButton
                type="button"
                variant="danger"
                size="lg"
                onClick={() => setConfirmCancel(true)}
                disabled={busy}
              >
                <XCircle className="h-4 w-4" />
                <span>Cancel</span>
              </ClayButton>
            ) : (
              <div className="clay-inset flex items-center gap-2 rounded-xl px-3 py-2">
                <span className="text-xs text-[var(--error)] font-medium">Discard session?</span>
                <ClayButton type="button" variant="danger" size="sm" onClick={handleCancel} disabled={busy}>
                  Confirm
                </ClayButton>
                <ClayButton type="button" size="sm" onClick={() => setConfirmCancel(false)}>
                  Keep
                </ClayButton>
              </div>
            )}
          </div>

          {/* Session Notes */}
          <div className="space-y-1.5">
            <label htmlFor="session-notes" className="block text-xs font-semibold text-[var(--text-secondary)]">
              Session notes (saved on completion)
            </label>
            <textarea
              id="session-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Problems solved, mistakes to revisit, or formulas to revise..."
              className="clay-input w-full px-4 py-2.5 text-sm resize-none"
            />
          </div>
        </ClayCard>
      </div>
    );
  }

  // Pre-Start Session Configuration
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Focus Arena</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Select your subject, chapter, and focus block. Elapsed time is verified on the server.
          </p>
        </div>
        <ClayBadge tone="sage">Daily goal: {formatMinutesReadable(dailyTargetMinutes)}</ClayBadge>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[var(--error)]/35 bg-[var(--error)]/12 px-4 py-3 text-xs font-medium text-[var(--error)]"
        >
          {error}
        </div>
      )}

      {subjects.length === 0 ? (
        <ClayCard className="p-8 text-center space-y-2">
          <p className="text-sm font-semibold">JEE syllabus seed data not loaded yet.</p>
          <p className="text-xs text-[var(--text-secondary)]">
            Run <code className="font-mono">supabase/seed.sql</code> on your PostgreSQL database to populate Physics, Chemistry, and Mathematics chapters.
          </p>
        </ClayCard>
      ) : (
        <ClayCard variant="elevated" className="p-6 sm:p-8">
          <form onSubmit={handleStart} className="space-y-6">
            {/* Subject Selection */}
            <div className="space-y-2">
              <span className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                1. Subject
              </span>
              <div className="grid grid-cols-3 gap-3">
                {subjects.map((subj) => (
                  <button
                    key={subj.id}
                    type="button"
                    onClick={() => handleSelectSubject(subj.id)}
                    className={
                      subjectId === subj.id
                        ? "clay-button-accent py-3 px-3 text-sm font-semibold cursor-pointer"
                        : "clay-button py-3 px-3 text-sm font-medium cursor-pointer"
                    }
                  >
                    {subj.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Chapter & Activity */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="focus-chapter" className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                  2. Chapter
                </label>
                <select
                  id="focus-chapter"
                  value={chapterId}
                  onChange={(e) => setChapterId(e.target.value)}
                  className="clay-input w-full px-3.5 py-2.5 text-sm"
                >
                  <option value="">General / Mixed chapters</option>
                  {filteredChapters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.branch ? `[${c.branch.replace(" Chemistry", "")}] ${c.name}` : c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="focus-activity" className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                  3. Study Activity
                </label>
                <select
                  id="focus-activity"
                  value={activityType}
                  onChange={(e) => setActivityType(e.target.value as StudyActivity)}
                  className="clay-input w-full px-3.5 py-2.5 text-sm"
                >
                  {STUDY_ACTIVITIES.map((act) => (
                    <option key={act} value={act}>
                      {act}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Timer Mode */}
            <div className="space-y-2.5">
              <span className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                4. Timer Mode
              </span>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                {(Object.keys(TIMER_PRESETS) as TimerMode[]).map((mode) => {
                  const p = TIMER_PRESETS[mode];
                  const active = timerMode === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setTimerMode(mode)}
                      className={
                        active
                          ? "clay-button-accent flex flex-col items-start p-3 text-left cursor-pointer"
                          : "clay-button flex flex-col items-start p-3 text-left cursor-pointer"
                      }
                    >
                      <span className="text-xs font-bold">{p.label}</span>
                      <span
                        className={
                          active
                            ? "mt-0.5 text-[10px] opacity-85"
                            : "mt-0.5 text-[10px] text-[var(--text-secondary)]"
                        }
                      >
                        {p.description}
                      </span>
                    </button>
                  );
                })}
              </div>

              {timerMode === "custom" && (
                <div className="clay-inset mt-3 flex items-center justify-between rounded-xl px-4 py-3">
                  <label htmlFor="custom-mins" className="text-xs font-semibold text-[var(--text-secondary)]">
                    Custom duration (minutes)
                  </label>
                  <input
                    id="custom-mins"
                    type="number"
                    min={5}
                    max={240}
                    value={customMinutes}
                    onChange={(e) => setCustomMinutes(Number(e.target.value))}
                    className="clay-input w-24 px-3 py-1.5 text-center font-mono text-sm"
                  />
                </div>
              )}
            </div>

            {/* Personal Goal & Optional Room */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="focus-goal" className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                  Personal Goal (optional)
                </label>
                <input
                  id="focus-goal"
                  type="text"
                  maxLength={160}
                  value={personalGoal}
                  onChange={(e) => setPersonalGoal(e.target.value)}
                  placeholder="e.g. Solve 25 Irodov mechanics problems"
                  className="clay-input w-full px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="focus-room" className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                  Study Room (optional)
                </label>
                <select
                  id="focus-room"
                  value={roomId}
                  onChange={(e) => setRoomId(e.target.value)}
                  className="clay-input w-full px-3.5 py-2.5 text-sm"
                >
                  <option value="">Solo focus (no room)</option>
                  {myRooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <ClayButton
              type="submit"
              variant="accent"
              size="lg"
              disabled={busy}
              className="w-full"
            >
              <Timer className="h-4 w-4" />
              <span>{busy ? "Starting focus block..." : "Begin focus session"}</span>
            </ClayButton>
          </form>
        </ClayCard>
      )}
    </div>
  );
}
