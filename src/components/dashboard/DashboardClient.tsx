"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Flame,
  Play,
  Target,
  TrendingDown,
  TrendingUp,
  Trophy,
} from "lucide-react";
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AvatarBadge,
  ClayBadge,
  ClayCard,
  ClayProgressBar,
} from "@/components/ui/clay";
import { formatMinutesReadable } from "@/lib/utils";
import { getNextLevelProgress } from "@/lib/xp/engine";
import type {
  ChallengeRecord,
  ExamProfile,
  LeaderboardRow,
  Profile,
} from "@/types/domain";
import type { AnalyticsSummary } from "@/lib/analytics/engine";

interface DashboardProps {
  profile: Profile;
  examProfile: ExamProfile | null;
  analytics: AnalyticsSummary;
  challenges: ChallengeRecord[];
  globalRank: LeaderboardRow | null;
  indiaRank: LeaderboardRow | null;
  weeklyRank: LeaderboardRow | null;
  topAspirants: LeaderboardRow[];
  todaySessionsCount: number;
}

export function DashboardClient({
  profile,
  examProfile,
  analytics,
  challenges,
  globalRank,
  indiaRank,
  weeklyRank,
  topAspirants,
  todaySessionsCount,
}: DashboardProps) {
  const dailyTarget = profile.daily_target_minutes || 240;
  const todayMinutes = analytics.todayMinutes;
  const todayPct = Math.min(100, Math.round((todayMinutes / dailyTarget) * 100));
  const levelInfo = getNextLevelProgress(profile.total_xp);

  const weeklyChartData = analytics.dailySeries.slice(-7).map((d) => ({
    day: d.label,
    minutes: d.totalMinutes,
    Physics: d.physicsMinutes,
    Chemistry: d.chemistryMinutes,
    Math: d.mathematicsMinutes,
  }));

  const dailyChallenges = challenges.filter((c) => c.challenge_type === "daily");

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-6"
    >
      {/* Header Greeting & E. QUICK FOCUS CTA */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <ClayBadge tone="accent">{examProfile?.target_exam ?? "JEE"} {examProfile?.attempt_year ?? ""}</ClayBadge>
            <ClayBadge tone="sage">{profile.level}</ClayBadge>
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
            Welcome back, {profile.display_name || profile.username}.
          </h1>
          <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
            Compete with consistency. Improve with every session.
          </p>
        </div>

        <Link
          href="/focus"
          className="clay-button-accent inline-flex items-center justify-center gap-2.5 px-6 py-3.5 text-sm font-semibold shrink-0"
        >
          <Play className="h-4 w-4 fill-current" />
          <span>Start focusing</span>
        </Link>
      </div>

      {/* Top Row: A. TODAY'S FOCUS, B. CURRENT RANK, C. CURRENT STREAK */}
      <div className="grid gap-5 md:grid-cols-3">
        {/* A. TODAY'S FOCUS */}
        <ClayCard variant="elevated" className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              Today&apos;s Focus
            </span>
            <Clock className="h-4 w-4 text-[var(--accent)]" />
          </div>
          <div className="flex items-baseline justify-between">
            <div className="font-mono text-3xl font-bold">
              {formatMinutesReadable(todayMinutes)}
            </div>
            <div className="text-xs text-[var(--text-secondary)]">
              Target {formatMinutesReadable(dailyTarget)}
            </div>
          </div>
          <ClayProgressBar value={todayMinutes} max={dailyTarget} />
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>{todayPct}% of daily goal</span>
            <span>{todaySessionsCount} sessions today</span>
          </div>
        </ClayCard>

        {/* B. CURRENT RANK */}
        <ClayCard variant="elevated" className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              Current Rank
            </span>
            <Trophy className="h-4 w-4 text-[var(--accent)]" />
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="clay-inset rounded-xl p-2.5">
              <div className="text-[11px] text-[var(--text-secondary)]">Global</div>
              <div className="mt-1 font-mono text-lg font-bold">
                {globalRank ? `#${globalRank.rank}` : "—"}
              </div>
            </div>
            <div className="clay-inset rounded-xl p-2.5">
              <div className="text-[11px] text-[var(--text-secondary)]">India</div>
              <div className="mt-1 font-mono text-lg font-bold">
                {indiaRank ? `#${indiaRank.rank}` : "—"}
              </div>
            </div>
            <div className="clay-inset rounded-xl p-2.5">
              <div className="text-[11px] text-[var(--text-secondary)]">Weekly</div>
              <div className="mt-1 font-mono text-lg font-bold text-[var(--accent)]">
                {weeklyRank ? `#${weeklyRank.rank}` : "—"}
              </div>
            </div>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-[var(--text-secondary)]">
              {profile.is_leaderboard_public
                ? globalRank
                  ? `Score: ${globalRank.competitive_score}`
                  : "Complete a session to rank"
                : "Opted out of public ranking"}
            </span>
            {globalRank && globalRank.rank_delta !== 0 && (
              <span
                className={
                  globalRank.rank_delta > 0
                    ? "inline-flex items-center gap-1 text-[var(--success)] font-semibold"
                    : "inline-flex items-center gap-1 text-[var(--error)] font-semibold"
                }
              >
                {globalRank.rank_delta > 0 ? (
                  <TrendingUp className="h-3.5 w-3.5" />
                ) : (
                  <TrendingDown className="h-3.5 w-3.5" />
                )}
                {Math.abs(globalRank.rank_delta)}
              </span>
            )}
          </div>
        </ClayCard>

        {/* C. CURRENT STREAK & XP TIER */}
        <ClayCard variant="elevated" className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              Consistency Streak
            </span>
            <Flame className="h-4 w-4 text-[var(--accent)]" />
          </div>
          <div className="flex items-baseline justify-between">
            <div className="font-mono text-3xl font-bold">
              {profile.current_streak} <span className="text-base font-normal text-[var(--text-secondary)]">days</span>
            </div>
            <div className="text-xs text-[var(--text-secondary)]">
              Best {profile.longest_streak}d
            </div>
          </div>
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-[var(--text-secondary)]">{levelInfo.currentLevel}</span>
              <span className="font-mono text-[var(--accent)]">
                {profile.total_xp} {levelInfo.nextXp ? `/ ${levelInfo.nextXp} XP` : "XP"}
              </span>
            </div>
            <ClayProgressBar value={levelInfo.progressPercent} color="var(--accent-secondary)" />
          </div>
        </ClayCard>
      </div>

      {/* Middle Row: I. WEEKLY ACTIVITY + D. SUBJECT DISTRIBUTION */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* I. WEEKLY ACTIVITY */}
        <ClayCard className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold">Weekly Activity</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Validated focus minutes across the past 7 days
              </p>
            </div>
            <Link
              href="/analytics"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline"
            >
              <span>Full analytics</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {analytics.weeklyMinutes === 0 ? (
            <div className="clay-inset flex h-56 flex-col items-center justify-center rounded-2xl p-6 text-center">
              <p className="text-sm font-medium">
                Your preparation starts here. Complete your first focus session.
              </p>
              <Link href="/focus" className="mt-3 text-xs font-semibold text-[var(--accent)] hover:underline">
                Open Focus Arena →
              </Link>
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyChartData}>
                  <XAxis
                    dataKey="day"
                    stroke="var(--text-secondary)"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    stroke="var(--text-secondary)"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    unit="m"
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--surface-elevated)",
                      borderColor: "var(--clay-border-strong)",
                      borderRadius: "12px",
                      fontSize: "12px",
                      color: "var(--text-primary)",
                    }}
                  />
                  <Bar dataKey="Physics" stackId="a" fill="#D6A45C" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="Chemistry" stackId="a" fill="#8EA99A" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="Math" stackId="a" fill="#95A7C7" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ClayCard>

        {/* D. SUBJECT DISTRIBUTION */}
        <ClayCard className="lg:col-span-5 space-y-4">
          <div>
            <h2 className="text-base font-bold">Subject Distribution</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              30-day validated balance across Physics, Chemistry, Mathematics
            </p>
          </div>

          <div className="space-y-4 pt-1">
            {analytics.subjectDistribution.map((item) => (
              <div key={item.subject} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold">{item.subject}</span>
                  <span className="font-mono text-[var(--text-secondary)]">
                    {formatMinutesReadable(item.minutes)} ({item.percentage}%)
                  </span>
                </div>
                <ClayProgressBar value={item.percentage} color={item.color} />
              </div>
            ))}
          </div>

          <div className="clay-inset rounded-xl p-3.5 text-xs text-[var(--text-secondary)]">
            Lifetime validated focus:{" "}
            <span className="font-mono font-semibold text-[var(--text-primary)]">
              {formatMinutesReadable(analytics.totalLifetimeMinutes)}
            </span>
          </div>
        </ClayCard>
      </div>

      {/* Bottom Row: F. DAILY CHALLENGES, G. TOP ASPIRANTS, H. RECENT SESSIONS */}
      <div className="grid gap-5 lg:grid-cols-3">
        {/* F. DAILY CHALLENGES */}
        <ClayCard className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Target className="h-4 w-4 text-[var(--accent)]" />
              <h2 className="text-base font-bold">Daily Challenges</h2>
            </div>
            <Link href="/challenges" className="text-xs font-semibold text-[var(--accent)] hover:underline">
              View all
            </Link>
          </div>

          {dailyChallenges.length === 0 ? (
            <div className="clay-inset rounded-xl p-5 text-center text-xs text-[var(--text-secondary)]">
              New challenges are coming soon.
            </div>
          ) : (
            <div className="space-y-3">
              {dailyChallenges.slice(0, 3).map((ch) => (
                <div key={ch.id} className="clay-inset rounded-xl p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold truncate">{ch.title}</span>
                    {ch.is_completed ? (
                      <span className="inline-flex items-center gap-1 text-[var(--success)] font-semibold shrink-0">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Done
                      </span>
                    ) : (
                      <span className="font-mono text-[var(--accent)] shrink-0">+{ch.xp_reward} XP</span>
                    )}
                  </div>
                  <ClayProgressBar
                    value={ch.progress}
                    max={ch.goal_value}
                    color={ch.is_completed ? "var(--success)" : "var(--accent)"}
                  />
                  <div className="text-[11px] text-[var(--text-secondary)]">
                    {ch.progress} / {ch.goal_value} completed
                  </div>
                </div>
              ))}
            </div>
          )}
        </ClayCard>

        {/* G. TOP ASPIRANTS */}
        <ClayCard className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Trophy className="h-4 w-4 text-[var(--accent)]" />
              <h2 className="text-base font-bold">Top Aspirants</h2>
            </div>
            <Link href="/leaderboard" className="text-xs font-semibold text-[var(--accent)] hover:underline">
              Leaderboard
            </Link>
          </div>

          {topAspirants.length === 0 ? (
            <div className="clay-inset rounded-xl p-5 text-center text-xs text-[var(--text-secondary)]">
              No rankings available yet. Be among the first aspirants.
            </div>
          ) : (
            <div className="space-y-2.5">
              {topAspirants.slice(0, 5).map((row) => (
                <Link
                  key={row.user_id}
                  href={`/profile/${row.username}`}
                  className="clay-inset flex items-center justify-between rounded-xl px-3 py-2.5 transition-transform hover:-translate-y-0.5"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-5 font-mono text-xs font-bold text-[var(--accent)]">
                      #{row.rank}
                    </span>
                    <AvatarBadge name={row.display_name} size="sm" />
                    <div className="truncate">
                      <div className="text-xs font-semibold truncate">{row.display_name}</div>
                      <div className="text-[11px] text-[var(--text-secondary)]">
                        @{row.username}
                      </div>
                    </div>
                  </div>
                  <div className="font-mono text-xs font-semibold text-[var(--text-primary)]">
                    {row.competitive_score}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </ClayCard>

        {/* H. RECENT SESSIONS */}
        <ClayCard className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">Recent Sessions</h2>
            <Link
              href="/focus"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline"
            >
              <span>Focus</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {analytics.recentSessions.length === 0 ? (
            <div className="clay-inset rounded-xl p-5 text-center text-xs text-[var(--text-secondary)]">
              Your preparation starts here. Complete your first focus session.
            </div>
          ) : (
            <div className="space-y-2.5">
              {analytics.recentSessions.slice(0, 4).map((s) => (
                <div
                  key={s.id}
                  className="clay-inset flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold truncate">
                      {s.subjectName}
                      {s.chapterName ? ` · ${s.chapterName}` : ""}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                      {s.activityType} · {formatMinutesReadable(s.minutes)}
                    </div>
                  </div>
                  <span className="font-mono font-semibold text-[var(--accent)] shrink-0">
                    +{s.xpAwarded} XP
                  </span>
                </div>
              ))}
            </div>
          )}
        </ClayCard>
      </div>
    </motion.div>
  );
}
