"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  User,
} from "lucide-react";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { ClayButton, ClayCard } from "@/components/ui/clay";

export default function SignupPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [usernameStatus, setUsernameStatus] = useState<{
    checking: boolean;
    available: boolean | null;
    reason: string | null;
  }>({ checking: false, available: null, reason: null });

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [recoveryKey, setRecoveryKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const trimmed = username.trim();
    if (trimmed.length < 3) {
      return;
    }

    const timer = setTimeout(async () => {
      setUsernameStatus({ checking: true, available: null, reason: null });
      try {
        const res = await fetch(
          `/api/auth/username-available?username=${encodeURIComponent(trimmed)}`
        );
        const data = await res.json();
        setUsernameStatus({
          checking: false,
          available: Boolean(data.available),
          reason: data.reason ?? null,
        });
      } catch {
        setUsernameStatus({ checking: false, available: null, reason: null });
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [username]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: username.trim(),
          password,
          confirmPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not create account.");
        return;
      }

      if (data.recoveryKey) {
        setRecoveryKey(data.recoveryKey);
      } else {
        router.push("/onboarding");
        router.refresh();
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleCopyKey = async () => {
    if (!recoveryKey) return;
    await navigator.clipboard.writeText(recoveryKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-primary)]">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
        <BrandLogo href="/" />
        <ThemeToggle />
      </header>

      <main className="flex flex-1 items-center justify-center px-4 pb-16">
        {recoveryKey ? (
          <ClayCard variant="elevated" className="w-full max-w-md p-6 sm:p-8 space-y-5">
            <div className="flex items-center gap-3">
              <div className="clay-inset flex h-11 w-11 items-center justify-center rounded-xl text-[var(--accent)]">
                <KeyRound className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-xl font-bold">Save your recovery key</h1>
                <p className="text-xs text-[var(--text-secondary)]">
                  Shown only once. Needed if you ever reset your password.
                </p>
              </div>
            </div>

            <div className="clay-inset rounded-2xl p-4 text-center space-y-3">
              <div className="font-mono text-lg font-bold tracking-wider text-[var(--accent)] select-all">
                {recoveryKey}
              </div>
              <ClayButton
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleCopyKey}
              >
                {copied ? <Check className="h-3.5 w-3.5 text-[var(--success)]" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? "Copied to clipboard" : "Copy recovery key"}</span>
              </ClayButton>
            </div>

            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              Sankalp uses username-only accounts with no email required. Store this key
              in a safe note or password manager; you can also rotate it anytime in Settings.
            </p>

            <ClayButton
              type="button"
              variant="accent"
              size="lg"
              className="w-full"
              onClick={() => {
                router.push("/onboarding");
                router.refresh();
              }}
            >
              <span>Continue to setup</span>
              <ArrowRight className="h-4 w-4" />
            </ClayButton>
          </ClayCard>
        ) : (
          <ClayCard variant="elevated" className="w-full max-w-md p-6 sm:p-8 space-y-6">
            <div className="space-y-1.5">
              <h1 className="text-2xl font-bold tracking-tight">Create your account</h1>
              <p className="text-sm text-[var(--text-secondary)]">
                Choose a unique username and strong password. No email or phone needed.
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
                <label htmlFor="signup-username" className="block text-xs font-semibold text-[var(--text-secondary)]">
                  Username
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]" />
                  <input
                    id="signup-username"
                    type="text"
                    autoComplete="username"
                    required
                    minLength={3}
                    maxLength={20}
                    value={username}
                    onChange={(e) => {
                      const val = e.target.value;
                      setUsername(val);
                      if (val.trim().length < 3) {
                        setUsernameStatus({ checking: false, available: null, reason: null });
                      }
                    }}
                    placeholder="arjun_jee27"
                    className="clay-input w-full py-2.5 pl-10 pr-4 text-sm"
                  />
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[var(--text-secondary)]">
                    3–20 characters: letters, numbers, underscores
                  </span>
                  {usernameStatus.checking && (
                    <span className="text-[var(--text-secondary)]">Checking...</span>
                  )}
                  {!usernameStatus.checking && usernameStatus.available === true && (
                    <span className="inline-flex items-center gap-1 text-[var(--success)] font-medium">
                      <CheckCircle2 className="h-3 w-3" /> Available
                    </span>
                  )}
                  {!usernameStatus.checking && usernameStatus.available === false && (
                    <span className="text-[var(--error)] font-medium">
                      {usernameStatus.reason ?? "Unavailable"}
                    </span>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="signup-password" className="block text-xs font-semibold text-[var(--text-secondary)]">
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]" />
                  <input
                    id="signup-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min. 8 chars with letter & number"
                    className="clay-input w-full py-2.5 pl-10 pr-11 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="signup-confirm" className="block text-xs font-semibold text-[var(--text-secondary)]">
                  Confirm password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]" />
                  <input
                    id="signup-confirm"
                    type={showConfirm ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="clay-input w-full py-2.5 pl-10 pr-11 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((s) => !s)}
                    aria-label={showConfirm ? "Hide confirm password" : "Show confirm password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <ClayButton
                type="submit"
                variant="accent"
                size="lg"
                disabled={loading || usernameStatus.available === false}
                className="w-full mt-2"
              >
                <span>{loading ? "Creating account..." : "Create account"}</span>
                <ArrowRight className="h-4 w-4" />
              </ClayButton>
            </form>

            <div className="border-t border-[var(--clay-border)] pt-4 text-center text-xs text-[var(--text-secondary)]">
              Already have an account?{" "}
              <Link href="/login" className="font-semibold text-[var(--accent)] hover:underline">
                Sign in
              </Link>
            </div>
          </ClayCard>
        )}
      </main>
    </div>
  );
}
