"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Check,
  Copy,
  KeyRound,
  Save,
  Shield,
  Trash2,
} from "lucide-react";
import {
  EXAM_OPTIONS,
  getConfigurableAttemptYears,
  INDIAN_STATES_AND_UTS,
} from "@/constants/jee";
import { useTheme } from "@/components/theme/ThemeProvider";
import { ClayButton, ClayCard } from "@/components/ui/clay";
import type { ExamProfile, Profile, TargetExam, ThemeMode } from "@/types/domain";

export function SettingsClient({
  profile,
  examProfile,
}: {
  profile: Profile;
  examProfile: ExamProfile | null;
}) {
  const router = useRouter();
  const { setTheme } = useTheme();
  const attemptYears = getConfigurableAttemptYears();

  const [displayName, setDisplayName] = useState(profile.display_name);
  const [bio, setBio] = useState(profile.bio ?? "");
  const [state, setState] = useState(profile.state ?? "");
  const [dailyTargetMinutes, setDailyTargetMinutes] = useState(profile.daily_target_minutes);
  const [preferredTheme, setPreferredTheme] = useState<ThemeMode>(profile.preferred_theme);
  const [isLeaderboardPublic, setIsLeaderboardPublic] = useState(profile.is_leaderboard_public);
  const [isProfilePublic, setIsProfilePublic] = useState(profile.is_profile_public);
  const [targetExam, setTargetExam] = useState<TargetExam>(examProfile?.target_exam ?? "Both");
  const [attemptYear, setAttemptYear] = useState<number>(
    examProfile?.attempt_year ?? attemptYears[1] ?? attemptYears[0]
  );

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [rotatedKey, setRotatedKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);

    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: displayName.trim(),
          bio: bio.trim(),
          state: state || null,
          dailyTargetMinutes,
          preferredTheme,
          isLeaderboardPublic,
          isProfilePublic,
          targetExam,
          attemptYear,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage({ type: "err", text: data.error ?? "Failed to update settings." });
        return;
      }
      setTheme(preferredTheme);
      setMessage({ type: "ok", text: "Settings saved successfully." });
      router.refresh();
    } catch {
      setMessage({ type: "err", text: "Network error while saving." });
    } finally {
      setSaving(false);
    }
  };

  const handleRotateRecoveryKey = async () => {
    const res = await fetch("/api/settings/rotate-recovery-key", { method: "POST" });
    const data = await res.json();
    if (res.ok && data.recoveryKey) {
      setRotatedKey(data.recoveryKey);
    }
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    const res = await fetch("/api/settings/account", { method: "DELETE" });
    if (res.ok) {
      router.push("/");
      router.refresh();
    } else {
      setDeleting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Account Settings</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Manage your JEE preparation targets, privacy controls, and account security.
        </p>
      </div>

      {message && (
        <div
          className={
            message.type === "ok"
              ? "rounded-xl border border-[var(--success)]/35 bg-[var(--success)]/12 px-4 py-3 text-xs font-medium text-[var(--success)]"
              : "rounded-xl border border-[var(--error)]/35 bg-[var(--error)]/12 px-4 py-3 text-xs font-medium text-[var(--error)]"
          }
        >
          {message.text}
        </div>
      )}

      <ClayCard variant="elevated" className="p-6">
        <form onSubmit={handleSave} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="set-name" className="block text-xs font-semibold text-[var(--text-secondary)]">
                Display Name
              </label>
              <input
                id="set-name"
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
              <label htmlFor="set-state" className="block text-xs font-semibold text-[var(--text-secondary)]">
                State / UT
              </label>
              <select
                id="set-state"
                value={state}
                onChange={(e) => setState(e.target.value)}
                className="clay-input w-full px-3.5 py-2.5 text-sm"
              >
                <option value="">Not specified</option>
                {INDIAN_STATES_AND_UTS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="set-bio" className="block text-xs font-semibold text-[var(--text-secondary)]">
              Short Bio (visible only if profile is public)
            </label>
            <input
              id="set-bio"
              type="text"
              maxLength={240}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Targeting consistent 6h daily focusblocks."
              className="clay-input w-full px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label htmlFor="set-exam" className="block text-xs font-semibold text-[var(--text-secondary)]">
                Target Exam
              </label>
              <select
                id="set-exam"
                value={targetExam}
                onChange={(e) => setTargetExam(e.target.value as TargetExam)}
                className="clay-input w-full px-3.5 py-2.5 text-sm"
              >
                {EXAM_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="set-year" className="block text-xs font-semibold text-[var(--text-secondary)]">
                Attempt Year
              </label>
              <select
                id="set-year"
                value={attemptYear}
                onChange={(e) => setAttemptYear(Number(e.target.value))}
                className="clay-input w-full px-3.5 py-2.5 text-sm font-mono"
              >
                {attemptYears.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="set-target" className="block text-xs font-semibold text-[var(--text-secondary)]">
                Daily Target (min)
              </label>
              <input
                id="set-target"
                type="number"
                min={30}
                max={720}
                step={15}
                value={dailyTargetMinutes}
                onChange={(e) => setDailyTargetMinutes(Number(e.target.value))}
                className="clay-input w-full px-3.5 py-2.5 text-sm font-mono"
              />
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-semibold text-[var(--text-secondary)]">
              Theme Preference
            </span>
            <div className="grid grid-cols-2 gap-3 max-w-xs">
              {(["dark", "light"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    setPreferredTheme(mode);
                    setTheme(mode);
                  }}
                  className={
                    preferredTheme === mode
                      ? "clay-button-accent py-2 text-xs font-semibold capitalize cursor-pointer"
                      : "clay-button py-2 text-xs font-medium capitalize cursor-pointer"
                  }
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          {/* Privacy Controls */}
          <div className="clay-inset rounded-2xl p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              <Shield className="h-3.5 w-3.5 text-[var(--accent)]" />
              <span>Privacy Controls</span>
            </div>

            <label className="flex items-center justify-between gap-4 text-sm cursor-pointer">
              <div>
                <div className="font-medium">Show on public leaderboards</div>
                <div className="text-xs text-[var(--text-secondary)]">
                  Opt out anytime to keep your ranking private.
                </div>
              </div>
              <input
                type="checkbox"
                checked={isLeaderboardPublic}
                onChange={(e) => setIsLeaderboardPublic(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent)]"
              />
            </label>

            <label className="flex items-center justify-between gap-4 text-sm cursor-pointer">
              <div>
                <div className="font-medium">Public profile page</div>
                <div className="text-xs text-[var(--text-secondary)]">
                  Allow other aspirants to view your achievements at /profile/{profile.username}.
                </div>
              </div>
              <input
                type="checkbox"
                checked={isProfilePublic}
                onChange={(e) => setIsProfilePublic(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent)]"
              />
            </label>
          </div>

          <ClayButton type="submit" variant="accent" disabled={saving}>
            <Save className="h-4 w-4" />
            <span>{saving ? "Saving..." : "Save settings"}</span>
          </ClayButton>
        </form>
      </ClayCard>

      {/* Recovery Key Rotation */}
      <ClayCard className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[var(--accent)]" />
              <span>Account Recovery Key</span>
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Generate a fresh one-time recovery key if you misplaced your previous one.
            </p>
          </div>
          <ClayButton type="button" onClick={handleRotateRecoveryKey}>
            Rotate recovery key
          </ClayButton>
        </div>

        {rotatedKey && (
          <div className="clay-inset rounded-xl p-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span className="font-mono text-sm font-bold text-[var(--accent)] select-all">
              {rotatedKey}
            </span>
            <ClayButton
              type="button"
              size="sm"
              onClick={async () => {
                await navigator.clipboard.writeText(rotatedKey);
                setCopiedKey(true);
                setTimeout(() => setCopiedKey(false), 2000);
              }}
            >
              {copiedKey ? <Check className="h-3.5 w-3.5 text-[var(--success)]" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedKey ? "Copied" : "Copy"}</span>
            </ClayButton>
          </div>
        )}
      </ClayCard>

      {/* Account Deletion */}
      <ClayCard className="space-y-3 border-[var(--error)]/25">
        <div className="flex items-center gap-2 text-sm font-bold text-[var(--error)]">
          <AlertTriangle className="h-4 w-4" />
          <span>Delete Account</span>
        </div>
        <p className="text-xs text-[var(--text-secondary)]">
          Permanently removes your profile, study sessions, XP ledger, and room memberships.
          This action cannot be undone.
        </p>

        {!confirmDelete ? (
          <ClayButton
            type="button"
            variant="danger"
            size="sm"
            onClick={() => setConfirmDelete(true)}
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Delete my account</span>
          </ClayButton>
        ) : (
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <ClayButton
              type="button"
              variant="danger"
              size="sm"
              disabled={deleting}
              onClick={handleDeleteAccount}
            >
              {deleting ? "Deleting..." : "Confirm permanent deletion"}
            </ClayButton>
            <ClayButton type="button" size="sm" onClick={() => setConfirmDelete(false)}>
              Cancel
            </ClayButton>
          </div>
        )}
      </ClayCard>
    </div>
  );
}
