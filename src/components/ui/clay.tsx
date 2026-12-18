import React from "react";
import { cn } from "@/lib/utils";

export function ClayCard({
  className,
  variant = "surface",
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & {
  variant?: "surface" | "elevated" | "inset";
}) {
  const variantClass =
    variant === "elevated"
      ? "clay-elevated"
      : variant === "inset"
        ? "clay-inset"
        : "clay-surface";

  return (
    <div className={cn(variantClass, "p-5", className)} {...props}>
      {children}
    </div>
  );
}

export function ClayButton({
  className,
  variant = "secondary",
  size = "md",
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "accent" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
}) {
  const sizeClass =
    size === "sm"
      ? "px-3.5 py-2 text-xs font-semibold"
      : size === "lg"
        ? "px-6 py-3.5 text-sm font-semibold"
        : "px-4 py-2.5 text-sm font-semibold";

  const variantClass =
    variant === "accent"
      ? "clay-button-accent"
      : variant === "danger"
        ? "clay-button text-[var(--error)] border-[var(--error)]/30"
        : variant === "ghost"
          ? "rounded-xl bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] transition-colors"
          : "clay-button";

  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed",
        sizeClass,
        variantClass,
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function ClayBadge({
  className,
  tone = "neutral",
  children,
}: {
  className?: string;
  tone?: "neutral" | "accent" | "sage" | "success" | "error";
  children: React.ReactNode;
}) {
  const toneStyles: Record<typeof tone, string> = {
    neutral: "bg-[var(--bg-secondary)] text-[var(--text-secondary)] border-[var(--clay-border)]",
    accent: "bg-[var(--accent)]/14 text-[var(--accent)] border-[var(--accent)]/25",
    sage: "bg-[var(--accent-secondary)]/16 text-[var(--accent-secondary)] border-[var(--accent-secondary)]/30",
    success: "bg-[var(--success)]/14 text-[var(--success)] border-[var(--success)]/30",
    error: "bg-[var(--error)]/14 text-[var(--error)] border-[var(--error)]/30",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium",
        toneStyles[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function ClayProgressBar({
  value,
  max = 100,
  color = "var(--accent)",
  className,
}: {
  value: number;
  max?: number;
  color?: string;
  className?: string;
}) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div
      className={cn(
        "clay-inset h-3 w-full overflow-hidden rounded-full p-0.5",
        className
      )}
      role="progressbar"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className="h-full rounded-full transition-all duration-500"
        style={{ width: `${pct}%`, backgroundColor: color }}
      />
    </div>
  );
}

export function AvatarBadge({
  name,
  size = "md",
  className,
}: {
  name: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const initials = (name || "S")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");

  const dims =
    size === "sm"
      ? "h-8 w-8 text-xs"
      : size === "lg"
        ? "h-14 w-14 text-lg"
        : "h-10 w-10 text-sm";

  return (
    <div
      className={cn(
        "clay-elevated flex shrink-0 items-center justify-center rounded-xl font-semibold text-[var(--accent)]",
        dims,
        className
      )}
      aria-hidden="true"
    >
      {initials || "S"}
    </div>
  );
}
