import Link from "next/link";
import { Calendar, CheckCircle2, Clock, Sparkles, Target } from "lucide-react";
import { requireOnboardedContext } from "@/lib/auth/server";
import { AppShell } from "@/components/layout/AppShell";
import { ClayBadge, ClayCard, ClayProgressBar } from "@/components/ui/clay";
import { syncUserChallenges } from "@/lib/challenges/engine";

export default async function ChallengesPage() {
  const ctx = await requireOnboardedContext();
  const { challenges } = await syncUserChallenges(ctx.userId);

  const daily = challenges.filter((c) => c.challenge_type === "daily");
  const weekly = challenges.filter((c) => c.challenge_type === "weekly");

  const renderSection = (
    title: string,
    subtitle: string,
    items: typeof challenges,
    icon: "daily" | "weekly"
  ) => (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold flex items-center gap-2">
            {icon === "daily" ? (
              <Clock className="h-4 w-4 text-[var(--accent)]" />
            ) : (
              <Calendar className="h-4 w-4 text-[var(--accent-secondary)]" />
            )}
            <span>{title}</span>
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">{subtitle}</p>
        </div>
      </div>

      {items.length === 0 ? (
        <ClayCard className="p-8 text-center text-sm text-[var(--text-secondary)]">
          New challenges are coming soon.
        </ClayCard>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((ch) => (
            <ClayCard
              key={ch.id}
              variant={ch.is_completed ? "elevated" : "surface"}
              className="space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <ClayBadge tone={ch.is_completed ? "success" : "accent"}>
                      {ch.challenge_type === "daily" ? "Daily" : "Weekly"}
                    </ClayBadge>
                    <span className="font-mono text-xs text-[var(--accent)] font-semibold">
                      +{ch.xp_reward} XP
                    </span>
                  </div>
                  <h3 className="mt-2 text-base font-bold">{ch.title}</h3>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    {ch.description}
                  </p>
                </div>

                {ch.is_completed ? (
                  <div className="clay-inset flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[var(--success)]">
                    <CheckCircle2 className="h-5 w-5" />
                  </div>
                ) : (
                  <div className="clay-inset flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[var(--text-secondary)]">
                    <Target className="h-5 w-5" />
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-[var(--text-secondary)]">
                    Progress: {ch.progress} / {ch.goal_value}
                  </span>
                  <span className="font-mono font-semibold">
                    {Math.round((ch.progress / ch.goal_value) * 100)}%
                  </span>
                </div>
                <ClayProgressBar
                  value={ch.progress}
                  max={ch.goal_value}
                  color={ch.is_completed ? "var(--success)" : "var(--accent)"}
                />
              </div>

              <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                <span>
                  {ch.is_completed
                    ? "Completed · XP credited automatically"
                    : "Updates automatically from validated focus sessions"}
                </span>
                {!ch.is_completed && (
                  <Link href="/focus" className="font-semibold text-[var(--accent)] hover:underline">
                    Start block →
                  </Link>
                )}
              </div>
            </ClayCard>
          ))}
        </div>
      )}
    </section>
  );

  return (
    <AppShell profile={ctx.profile}>
      <div className="space-y-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Challenges</h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Automated consistency milestones synced from your verified study sessions.
            </p>
          </div>
          <ClayBadge tone="sage">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Idempotent Server Rewards</span>
          </ClayBadge>
        </div>

        {renderSection(
          "Daily Challenges",
          "Reset every midnight IST. Focus blocks count automatically upon completion.",
          daily,
          "daily"
        )}

        {renderSection(
          "Weekly Challenges",
          "Build balanced weekly discipline across Physics, Chemistry, and Mathematics.",
          weekly,
          "weekly"
        )}
      </div>
    </AppShell>
  );
}
