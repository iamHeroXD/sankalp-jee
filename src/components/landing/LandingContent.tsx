"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Clock,
  Flame,
  ShieldCheck,
  Target,
  Timer,
  Trophy,
  Users,
} from "lucide-react";
import { ClayBadge, ClayCard, ClayProgressBar } from "@/components/ui/clay";

const fadeUp = {
  initial: { opacity: 0, y: 18 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-60px" },
  transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] as const },
};

export function LandingContent({ isAuthenticated }: { isAuthenticated: boolean }) {
  return (
    <main className="flex-1">
      {/* 1. HERO SECTION */}
      <section className="mx-auto max-w-7xl px-4 pt-14 pb-20 sm:px-6 lg:px-8 lg:pt-20">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-6 space-y-6"
          >
            <ClayBadge tone="accent">
              <Flame className="h-3.5 w-3.5" />
              <span>JEE Main &amp; JEE Advanced Focus Platform</span>
            </ClayBadge>

            <h1 className="text-4xl font-bold tracking-tight text-[var(--text-primary)] sm:text-5xl lg:text-6xl leading-[1.08]">
              Your preparation.{" "}
              <span className="text-[var(--accent)]">Your competition.</span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
              Track your focus, compete with JEE aspirants across India, and build the
              consistency that takes you further.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-1">
              <Link
                href={isAuthenticated ? "/dashboard" : "/signup"}
                className="clay-button-accent inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold"
              >
                <span>{isAuthenticated ? "Open your dashboard" : "Start your journey"}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/leaderboard"
                className="clay-button inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold"
              >
                <Trophy className="h-4 w-4 text-[var(--accent)]" />
                <span>Explore leaderboard</span>
              </Link>
            </div>

            <div className="grid grid-cols-3 gap-3 pt-4 max-w-lg">
              <div className="clay-inset rounded-2xl p-3">
                <div className="text-xs text-[var(--text-secondary)]">Subjects</div>
                <div className="mt-0.5 text-sm font-semibold">Phy · Chem · Math</div>
              </div>
              <div className="clay-inset rounded-2xl p-3">
                <div className="text-xs text-[var(--text-secondary)]">Session Integrity</div>
                <div className="mt-0.5 text-sm font-semibold">Server-validated</div>
              </div>
              <div className="clay-inset rounded-2xl p-3">
                <div className="text-xs text-[var(--text-secondary)]">Philosophy</div>
                <div className="mt-0.5 text-sm font-semibold">Sustainable focus</div>
              </div>
            </div>
          </motion.div>

          {/* Hero Dashboard Preview */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.1 }}
            className="lg:col-span-6"
          >
            <ClayCard variant="elevated" className="p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-[var(--clay-border)] pb-3.5">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                    Interface Preview · Daily Focus Workspace
                  </div>
                  <div className="mt-0.5 text-base font-semibold">
                    Welcome back, Aspirant
                  </div>
                </div>
                <ClayBadge tone="sage">JEE Advanced 2027</ClayBadge>
              </div>

              <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3">
                <div className="clay-inset rounded-2xl p-3.5">
                  <div className="text-xs text-[var(--text-secondary)]">Today&apos;s Focus</div>
                  <div className="mt-1 font-mono text-xl font-bold text-[var(--text-primary)]">
                    4h 15m
                  </div>
                  <div className="mt-2">
                    <ClayProgressBar value={85} />
                  </div>
                </div>

                <div className="clay-inset rounded-2xl p-3.5">
                  <div className="text-xs text-[var(--text-secondary)]">Platform Score</div>
                  <div className="mt-1 font-mono text-xl font-bold text-[var(--accent)]">
                    784.5
                  </div>
                  <div className="mt-1 text-[11px] text-[var(--success)]">
                    Consistent Aspirant
                  </div>
                </div>

                <div className="clay-inset col-span-2 rounded-2xl p-3.5 sm:col-span-1">
                  <div className="text-xs text-[var(--text-secondary)]">Streak</div>
                  <div className="mt-1 font-mono text-xl font-bold">14 days</div>
                  <div className="mt-1 text-[11px] text-[var(--text-secondary)]">
                    Daily target met
                  </div>
                </div>
              </div>

              <div className="clay-surface rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                    Subject Balance
                  </span>
                  <span className="text-xs font-mono text-[var(--accent)]">PCM Split</span>
                </div>
                <div className="space-y-2.5 text-xs">
                  <div>
                    <div className="mb-1 flex justify-between">
                      <span>Physics · Rotational Motion</span>
                      <span className="font-mono">38%</span>
                    </div>
                    <ClayProgressBar value={38} color="#D6A45C" />
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between">
                      <span>Chemistry · Chemical Equilibrium</span>
                      <span className="font-mono">30%</span>
                    </div>
                    <ClayProgressBar value={30} color="#8EA99A" />
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between">
                      <span>Mathematics · Integral Calculus</span>
                      <span className="font-mono">32%</span>
                    </div>
                    <ClayProgressBar value={32} color="#95A7C7" />
                  </div>
                </div>
              </div>
            </ClayCard>
          </motion.div>
        </div>
      </section>

      {/* 2. HOW IT WORKS */}
      <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <motion.div {...fadeUp} className="mb-10 max-w-2xl">
          <div className="text-xs font-semibold uppercase tracking-widest text-[var(--accent)]">
            How it works
          </div>
          <h2 className="mt-2 text-3xl font-bold tracking-tight">
            Compete with consistency. Improve with every session.
          </h2>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            Every study block is anchored to server timestamps, mapped to the JEE syllabus,
            and balanced against sustainable daily caps.
          </p>
        </motion.div>

        <div className="grid gap-6 md:grid-cols-3">
          {[
            {
              step: "01",
              icon: Timer,
              title: "Choose chapter & focus mode",
              body: "Pick Physics, Chemistry, or Mathematics, select the exact chapter, and start a Pomodoro, Deep Focus, Extended, or Stopwatch block.",
            },
            {
              step: "02",
              icon: ShieldCheck,
              title: "Server-verified study blocks",
              body: "Refresh your tab or switch devices mid-session—active timers recover directly from server timestamps with anti-cheat validation.",
            },
            {
              step: "03",
              icon: Trophy,
              title: "Earn XP & climb fairly",
              body: "Rankings reward focus time, daily target consistency, challenge completion, and balanced Physics–Chemistry–Math preparation.",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <motion.div key={item.step} {...fadeUp}>
                <ClayCard className="h-full space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="clay-inset flex h-10 w-10 items-center justify-center rounded-xl text-[var(--accent)]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="font-mono text-xs text-[var(--text-secondary)]">
                      {item.step}
                    </span>
                  </div>
                  <h3 className="text-lg font-semibold">{item.title}</h3>
                  <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                    {item.body}
                  </p>
                </ClayCard>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* 3. FOCUS TIMER PREVIEW & 4. NATIONAL LEADERBOARD PREVIEW */}
      <section id="focus-preview" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-2">
          <motion.div {...fadeUp}>
            <ClayCard variant="elevated" className="h-full space-y-5 p-6">
              <div className="flex items-center justify-between">
                <div>
                  <ClayBadge tone="accent">Focus Arena</ClayBadge>
                  <h3 className="mt-2 text-2xl font-bold">Distraction-free timer</h3>
                </div>
                <Clock className="h-6 w-6 text-[var(--accent)]" />
              </div>
              <p className="text-sm text-[var(--text-secondary)]">
                Built for long problem-solving sets and timed mock revisions. Supports
                breaks without inflating competitive study hours.
              </p>
              <div className="clay-inset flex flex-col items-center justify-center rounded-2xl py-8">
                <div className="text-xs font-medium uppercase tracking-wider text-[var(--text-secondary)]">
                  Physics · Electrostatics · Deep Focus
                </div>
                <div className="mt-2 font-mono text-5xl font-bold tracking-tight text-[var(--text-primary)]">
                  49:12
                </div>
                <div className="mt-4 flex gap-3">
                  <span className="clay-button px-4 py-2 text-xs font-semibold">Pause</span>
                  <span className="clay-button-accent px-4 py-2 text-xs font-semibold">
                    Finish block
                  </span>
                </div>
              </div>
            </ClayCard>
          </motion.div>

          <motion.div {...fadeUp}>
            <ClayCard variant="elevated" className="h-full space-y-5 p-6">
              <div className="flex items-center justify-between">
                <div>
                  <ClayBadge tone="sage">National Leaderboard</ClayBadge>
                  <h3 className="mt-2 text-2xl font-bold">Hybrid competitive ranking</h3>
                </div>
                <Trophy className="h-6 w-6 text-[var(--accent)]" />
              </div>
              <p className="text-sm text-[var(--text-secondary)]">
                Filter across Global, India, State, JEE Main, JEE Advanced, Weekly, Monthly,
                and Friends—with full opt-out privacy controls.
              </p>
              <div className="space-y-2.5">
                {[
                  { label: "Focus Activity Weight", value: "40%" },
                  { label: "Daily Goal Consistency", value: "30%" },
                  { label: "Challenge Completion", value: "20%" },
                  { label: "PCM Subject Balance", value: "10%" },
                ].map((w) => (
                  <div
                    key={w.label}
                    className="clay-inset flex items-center justify-between rounded-xl px-4 py-2.5 text-sm"
                  >
                    <span className="text-[var(--text-secondary)]">{w.label}</span>
                    <span className="font-mono font-semibold text-[var(--accent)]">
                      {w.value}
                    </span>
                  </div>
                ))}
              </div>
            </ClayCard>
          </motion.div>
        </div>
      </section>

      {/* 5. DAILY CHALLENGE & 6. STUDY ROOM & 7. ANALYTICS PREVIEWS */}
      <section id="analytics-preview" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-3">
          <motion.div {...fadeUp}>
            <ClayCard className="h-full space-y-4">
              <div className="flex items-center gap-2.5">
                <Target className="h-5 w-5 text-[var(--accent)]" />
                <h3 className="text-lg font-bold">Daily &amp; Weekly Challenges</h3>
              </div>
              <p className="text-sm text-[var(--text-secondary)]">
                Automatic progress synced from validated sessions. No manual checkboxes, no
                duplicate claims.
              </p>
              <div className="clay-inset space-y-2 rounded-xl p-3.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">Physics Double Session</span>
                  <span className="font-mono text-[var(--accent)]">+75 XP</span>
                </div>
                <ClayProgressBar value={50} />
                <div className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[var(--success)]" />
                  <span>1 / 2 validated sessions today</span>
                </div>
              </div>
            </ClayCard>
          </motion.div>

          <motion.div {...fadeUp}>
            <ClayCard className="h-full space-y-4">
              <div className="flex items-center gap-2.5">
                <Users className="h-5 w-5 text-[var(--accent-secondary)]" />
                <h3 className="text-lg font-bold">Focused Study Rooms</h3>
              </div>
              <p className="text-sm text-[var(--text-secondary)]">
                Create public or invite-only study rooms with live Realtime focus presence,
                without noisy social feeds.
              </p>
              <div className="clay-inset space-y-2 rounded-xl p-3.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">Morning Mechanics Cohort</span>
                  <ClayBadge tone="sage">Private Invite</ClayBadge>
                </div>
                <div className="text-[var(--text-secondary)]">
                  Live member focus indicators, shared daily target, and owner moderation.
                </div>
              </div>
            </ClayCard>
          </motion.div>

          <motion.div {...fadeUp}>
            <ClayCard className="h-full space-y-4">
              <div className="flex items-center gap-2.5">
                <BarChart3 className="h-5 w-5 text-[var(--accent)]" />
                <h3 className="text-lg font-bold">Chapter-Level Analytics</h3>
              </div>
              <p className="text-sm text-[var(--text-secondary)]">
                Inspect 7-day, 30-day, 90-day, and all-time trends across Physics, Chemistry
                (Physical, Organic, Inorganic), and Mathematics.
              </p>
              <div className="clay-inset space-y-2 rounded-xl p-3.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-[var(--text-secondary)]">Weekly Goal Rate</span>
                  <span className="font-mono font-semibold text-[var(--success)]">Real DB Data</span>
                </div>
                <div className="text-[var(--text-secondary)]">
                  Every chart computes directly from your completed PostgreSQL study logs.
                </div>
              </div>
            </ClayCard>
          </motion.div>
        </div>
      </section>

      {/* 8. FINAL CTA */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <motion.div {...fadeUp}>
          <ClayCard variant="elevated" className="p-8 sm:p-12 text-center space-y-5">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Build a routine that compounds every week.
            </h2>
            <p className="mx-auto max-w-xl text-sm sm:text-base text-[var(--text-secondary)]">
              Create your account with just a username and password. Keep your study log
              private or join the national competition whenever you choose.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <Link
                href={isAuthenticated ? "/focus" : "/signup"}
                className="clay-button-accent inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold"
              >
                <span>{isAuthenticated ? "Enter Focus Arena" : "Create free account"}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/leaderboard"
                className="clay-button inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold"
              >
                <span>View live leaderboard</span>
              </Link>
            </div>
          </ClayCard>
        </motion.div>
      </section>

      {/* 9. FOOTER */}
      <footer className="border-t border-[var(--clay-border)] bg-[var(--bg-secondary)]/50">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-8 text-xs text-[var(--text-secondary)] sm:flex-row sm:px-6 lg:px-8">
          <div>
            <span className="font-semibold text-[var(--text-primary)]">Sankalp</span> —
            Competitive JEE Focus Platform. Platform rankings measure study consistency,
            not official JEE scores.
          </div>
          <div className="flex items-center gap-5">
            <Link href="/leaderboard" className="hover:text-[var(--text-primary)]">
              Leaderboard
            </Link>
            <Link href="/login" className="hover:text-[var(--text-primary)]">
              Log in
            </Link>
            <Link href="/signup" className="hover:text-[var(--text-primary)]">
              Sign up
            </Link>
          </div>
        </div>
      </footer>
    </main>
  );
}
