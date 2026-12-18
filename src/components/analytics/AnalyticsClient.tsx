"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3, CheckCircle2, Clock, Flame, Target } from "lucide-react";
import { ClayBadge, ClayCard, ClayProgressBar } from "@/components/ui/clay";
import { formatMinutesReadable } from "@/lib/utils";
import type { AnalyticsRange, AnalyticsSummary } from "@/lib/analytics/engine";

const RANGE_OPTIONS: { key: AnalyticsRange; label: string }[] = [
  { key: "7d", label: "7 days" },
  { key: "30d", label: "30 days" },
  { key: "90d", label: "90 days" },
  { key: "all", label: "All time" },
];

export function AnalyticsClient({
  initialData,
}: {
  initialData: AnalyticsSummary;
}) {
  const [data, setData] = useState<AnalyticsSummary>(initialData);
  const [range, setRange] = useState<AnalyticsRange>(initialData.range);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const handleRangeChange = async (next: AnalyticsRange) => {
    setRange(next);
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/analytics?range=${next}`, { cache: "no-store" });
      if (!res.ok) {
        setError("Could not refresh analytics.");
        return;
      }
      const nextData = await res.json();
      setData(nextData);
    } catch {
      setError("Network error loading analytics.");
    } finally {
      setLoading(false);
    }
  };

  const hasSubjectData = data.subjectDistribution.some((s) => s.minutes > 0);

  return (
    <div className="space-y-6">
      {/* Header & Range Selector */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Study Analytics</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Real preparation trends derived from your validated PostgreSQL study log.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {RANGE_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => handleRangeChange(opt.key)}
              disabled={loading}
              className={
                range === opt.key
                  ? "clay-button-accent px-3.5 py-2 text-xs font-semibold cursor-pointer"
                  : "clay-button px-3.5 py-2 text-xs font-medium cursor-pointer"
              }
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-[var(--error)]/35 bg-[var(--error)]/12 px-4 py-3 text-xs text-[var(--error)]">
          {error}
        </div>
      )}

      {/* Top Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <ClayCard className="space-y-1">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>Lifetime Focus</span>
            <Clock className="h-3.5 w-3.5 text-[var(--accent)]" />
          </div>
          <div className="font-mono text-2xl font-bold">
            {formatMinutesReadable(data.totalLifetimeMinutes)}
          </div>
        </ClayCard>

        <ClayCard className="space-y-1">
          <div className="text-xs text-[var(--text-secondary)]">Today / Week</div>
          <div className="font-mono text-2xl font-bold">
            {formatMinutesReadable(data.todayMinutes)}
          </div>
          <div className="text-[11px] text-[var(--text-secondary)]">
            7d: {formatMinutesReadable(data.weeklyMinutes)}
          </div>
        </ClayCard>

        <ClayCard className="space-y-1">
          <div className="text-xs text-[var(--text-secondary)]">This Month</div>
          <div className="font-mono text-2xl font-bold">
            {formatMinutesReadable(data.monthlyMinutes)}
          </div>
        </ClayCard>

        <ClayCard className="space-y-1">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>Sessions ({range})</span>
            <Flame className="h-3.5 w-3.5 text-[var(--accent)]" />
          </div>
          <div className="font-mono text-2xl font-bold">{data.completedSessionsCount}</div>
        </ClayCard>

        <ClayCard className="space-y-1">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>Goal Rate · Challenges</span>
            <Target className="h-3.5 w-3.5 text-[var(--success)]" />
          </div>
          <div className="font-mono text-2xl font-bold text-[var(--success)]">
            {data.dailyGoalRate}%
          </div>
          <div className="text-[11px] text-[var(--text-secondary)]">
            {data.challengesCompletedCount} challenges cleared
          </div>
        </ClayCard>
      </div>

      {/* Charts Grid */}
      {data.totalLifetimeMinutes === 0 ? (
        <ClayCard variant="elevated" className="p-10 text-center space-y-3">
          <BarChart3 className="mx-auto h-8 w-8 text-[var(--accent)]" />
          <h2 className="text-lg font-bold">No analytics recorded yet</h2>
          <p className="mx-auto max-w-md text-xs text-[var(--text-secondary)]">
            Complete your first validated session in the Focus Arena to generate subject,
            chapter, and consistency charts.
          </p>
          <Link
            href="/focus"
            className="clay-button-accent inline-flex px-5 py-2.5 text-xs font-semibold"
          >
            Start first focus block
          </Link>
        </ClayCard>
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* 1. Daily / Weekly Focus Chart */}
          <ClayCard className="lg:col-span-8 space-y-4">
            <div>
              <h2 className="text-base font-bold">Focus Activity Trend</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Daily minutes split by Physics, Chemistry, and Mathematics
              </p>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.dailySeries}>
                  <XAxis
                    dataKey="label"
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
                    }}
                  />
                  <Bar dataKey="physicsMinutes" name="Physics" stackId="s" fill="#D6A45C" />
                  <Bar dataKey="chemistryMinutes" name="Chemistry" stackId="s" fill="#8EA99A" />
                  <Bar
                    dataKey="mathematicsMinutes"
                    name="Mathematics"
                    stackId="s"
                    fill="#95A7C7"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </ClayCard>

          {/* 3. Subject Distribution */}
          <ClayCard className="lg:col-span-4 space-y-4">
            <div>
              <h2 className="text-base font-bold">Subject Distribution</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Share of focus time in selected period
              </p>
            </div>
            {hasSubjectData ? (
              <>
                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={data.subjectDistribution}
                        dataKey="minutes"
                        nameKey="subject"
                        innerRadius={46}
                        outerRadius={70}
                        paddingAngle={3}
                      >
                        {data.subjectDistribution.map((entry) => (
                          <Cell key={entry.subject} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "var(--surface-elevated)",
                          borderColor: "var(--clay-border-strong)",
                          borderRadius: "12px",
                          fontSize: "12px",
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="space-y-2 text-xs">
                  {data.subjectDistribution.map((s) => (
                    <div key={s.subject} className="flex items-center justify-between">
                      <span className="flex items-center gap-2">
                        <span
                          className="inline-block h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: s.color }}
                        />
                        {s.subject}
                      </span>
                      <span className="font-mono text-[var(--text-secondary)]">
                        {formatMinutesReadable(s.minutes)} ({s.percentage}%)
                      </span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="clay-inset rounded-xl p-6 text-center text-xs text-[var(--text-secondary)]">
                No sessions in this date range.
              </div>
            )}
          </ClayCard>

          {/* 2. Monthly Activity & 6. Daily Goal Trend */}
          <ClayCard className="lg:col-span-6 space-y-4">
            <div>
              <h2 className="text-base font-bold">Monthly Activity</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Cumulative focus minutes per month
              </p>
            </div>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.monthlySeries}>
                  <XAxis
                    dataKey="month"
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
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="totalMinutes"
                    name="Minutes"
                    stroke="#D6A45C"
                    fill="#D6A45C"
                    fillOpacity={0.22}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </ClayCard>

          {/* 4. Chapter Distribution */}
          <ClayCard className="lg:col-span-6 space-y-4">
            <div>
              <h2 className="text-base font-bold">Top Chapters Studied</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Most practiced JEE chapters in selected period
              </p>
            </div>
            {data.chapterDistribution.length === 0 ? (
              <div className="clay-inset rounded-xl p-6 text-center text-xs text-[var(--text-secondary)]">
                No chapter-tagged sessions in this window.
              </div>
            ) : (
              <div className="space-y-3">
                {data.chapterDistribution.slice(0, 6).map((c) => {
                  const maxMins = data.chapterDistribution[0]?.minutes || 1;
                  return (
                    <div key={`${c.subjectName}-${c.chapterName}`} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="truncate font-medium">
                          {c.subjectName} · {c.chapterName}
                        </span>
                        <span className="font-mono text-[var(--text-secondary)] shrink-0 ml-2">
                          {formatMinutesReadable(c.minutes)} ({c.sessions}x)
                        </span>
                      </div>
                      <ClayProgressBar value={c.minutes} max={maxMins} />
                    </div>
                  );
                })}
              </div>
            )}
          </ClayCard>

          {/* 5. Session History Table */}
          <ClayCard className="lg:col-span-12 p-0 overflow-hidden">
            <div className="border-b border-[var(--clay-border)] px-5 py-4 flex items-center justify-between">
              <h2 className="text-base font-bold">Validated Session History</h2>
              <ClayBadge tone="sage">{data.recentSessions.length} recent blocks</ClayBadge>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--bg-secondary)]/55 text-[var(--text-secondary)] uppercase tracking-wider">
                  <tr>
                    <th className="px-5 py-3">Subject &amp; Chapter</th>
                    <th className="px-5 py-3">Activity</th>
                    <th className="px-5 py-3 text-right">Duration</th>
                    <th className="px-5 py-3 text-right">XP</th>
                    <th className="px-5 py-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--clay-border)]">
                  {data.recentSessions.map((s) => (
                    <tr key={s.id}>
                      <td className="px-5 py-3 font-medium">
                        {s.subjectName}
                        {s.chapterName ? (
                          <span className="text-[var(--text-secondary)]"> · {s.chapterName}</span>
                        ) : null}
                      </td>
                      <td className="px-5 py-3 text-[var(--text-secondary)]">{s.activityType}</td>
                      <td className="px-5 py-3 text-right font-mono">
                        {formatMinutesReadable(s.minutes)}
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-[var(--accent)]">
                        +{s.xpAwarded}
                      </td>
                      <td className="px-5 py-3 text-right">
                        {s.isFlagged ? (
                          <ClayBadge tone="error">Flagged for review</ClayBadge>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[var(--success)]">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Validated
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </ClayCard>
        </div>
      )}
    </div>
  );
}
