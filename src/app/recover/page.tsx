"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Eye, EyeOff, KeyRound, Lock, User } from "lucide-react";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { ClayButton, ClayCard } from "@/components/ui/clay";

export default function RecoverAccountPage() {
  const [username, setUsername] = useState("");
  const [recoveryKey, setRecoveryKey] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [newRecoveryKey, setNewRecoveryKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/recover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: username.trim(),
          recoveryKey: recoveryKey.trim(),
          newPassword,
          confirmPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Recovery failed.");
        return;
      }
      setNewRecoveryKey(data.newRecoveryKey);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-primary)]">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
        <BrandLogo href="/" />
        <ThemeToggle />
      </header>

      <main className="flex flex-1 items-center justify-center px-4 pb-16">
        <ClayCard variant="elevated" className="w-full max-w-md p-6 sm:p-8 space-y-6">
          {newRecoveryKey ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2.5 text-[var(--success)]">
                <CheckCircle2 className="h-5 w-5" />
                <h1 className="text-xl font-bold text-[var(--text-primary)]">
                  Password updated
                </h1>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                Your old recovery key has been rotated. Save your new recovery key:
              </p>
              <div className="clay-inset rounded-xl p-4 text-center font-mono text-base font-bold text-[var(--accent)] select-all">
                {newRecoveryKey}
              </div>
              <Link
                href="/login"
                className="clay-button-accent flex w-full items-center justify-center py-3 text-sm font-semibold"
              >
                Return to sign in
              </Link>
            </div>
          ) : (
            <>
              <div className="space-y-1.5">
                <h1 className="text-2xl font-bold tracking-tight">Recover account</h1>
                <p className="text-sm text-[var(--text-secondary)]">
                  Enter your username and the one-time recovery key generated at signup.
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-[var(--error)]/35 bg-[var(--error)]/12 px-4 py-3 text-xs font-medium text-[var(--error)]"
                >
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="rec-username" className="block text-xs font-semibold text-[var(--text-secondary)]">
                    Username
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]" />
                    <input
                      id="rec-username"
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="your_username"
                      className="clay-input w-full py-2.5 pl-10 pr-4 text-sm"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="rec-key" className="block text-xs font-semibold text-[var(--text-secondary)]">
                    Recovery Key
                  </label>
                  <div className="relative">
                    <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]" />
                    <input
                      id="rec-key"
                      type="text"
                      required
                      value={recoveryKey}
                      onChange={(e) => setRecoveryKey(e.target.value)}
                      placeholder="SNK-XXXX-XXXX-XXXX-XXXX"
                      className="clay-input w-full py-2.5 pl-10 pr-4 font-mono text-sm"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="rec-pass" className="block text-xs font-semibold text-[var(--text-secondary)]">
                    New Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]" />
                    <input
                      id="rec-pass"
                      type={showPass ? "text" : "password"}
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Min. 8 chars with letter & number"
                      className="clay-input w-full py-2.5 pl-10 pr-11 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass((s) => !s)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-secondary)] cursor-pointer"
                      aria-label={showPass ? "Hide password" : "Show password"}
                    >
                      {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="rec-confirm" className="block text-xs font-semibold text-[var(--text-secondary)]">
                    Confirm New Password
                  </label>
                  <input
                    id="rec-confirm"
                    type={showPass ? "text" : "password"}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    className="clay-input w-full px-4 py-2.5 text-sm"
                  />
                </div>

                <ClayButton
                  type="submit"
                  variant="accent"
                  size="lg"
                  disabled={loading}
                  className="w-full"
                >
                  {loading ? "Resetting password..." : "Reset password"}
                </ClayButton>
              </form>

              <div className="pt-2 text-center">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back to sign in</span>
                </Link>
              </div>
            </>
          )}
        </ClayCard>
      </main>
    </div>
  );
}
