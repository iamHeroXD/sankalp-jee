"use client";

import React, { useCallback, useState } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Info,
  Medal,
  TrendingDown,
  TrendingUp,
  Trophy,
} from "lucide-react";
import { INDIAN_STATES_AND_UTS } from "@/constants/jee";
import { AvatarBadge, ClayBadge, ClayButton, ClayCard } from "@/components/ui/clay";
import { formatMinutesReadable } from "@/lib/utils";
import type { LeaderboardRow } from "@/types/domain";
import type { LeaderboardCategory } from "@/lib/ranking/engine";

const CATEGORIES: { key: LeaderboardCategory; label: string; authOnly?: boolean }[] = [
  { key: "global", label: "Global" },
  { key: "india", label: "India" },
  { key: "state", label: "State" },
  { key: "jee_main", label: "JEE Main" },
  { key: "jee_advanced", label: "JEE Advanced" },
  { key: "weekly", label: "Weekly" },
  { key: "monthly", label: "Monthly" },
  { key: "friends", label: "Friends", authOnly: true },
];

export function LeaderboardClient({
  initialRows,
  initialTotal,
  initialCurrentUserRow,
  initialPeriodLabel,
  isAuthenticated,
  userState,
}: {
  initialRows: LeaderboardRow[];
  initialTotal: number;
  initialCurrentUserRow: LeaderboardRow | null;
  initialPeriodLabel: string;
  isAuthenticated: boolean;
  userState: string | null;
}) {
  const [category, setCategory] = useState<LeaderboardCategory>("global");
  const [selectedState, setSelectedState] = useState<string>(userState ?? "Maharashtra");
  const [page, setPage] = useState<number>(1);
  const [rows, setRows] = useState<LeaderboardRow[]>(initialRows);
  const [total, setTotal] = useState<number>(initialTotal);
  const [currentUserRow, setCurrentUserRow] = useState<LeaderboardRow | null>(
    initialCurrentUserRow
  );
  const [periodLabel, setPeriodLabel] = useState<string>(initialPeriodLabel);
  const [loading, setLoading] = useState<boolean>(false);

  const pageSize = 20;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const fetchBoard = useCallback(
    async (cat: LeaderboardCategory, st: string, pg: number) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          category: cat,
          page: String(pg),
          pageSize: String(pageSize),
        });
        if (cat === "state" && st) {
          params.set("state", st);
        }
        const res = await fetch(`/api/leaderboard?${params.toString()}`);
        if (!res.ok) return;
        const data = await res.json();
        setRows(data.rows ?? []);
        setTotal(data.total ?? 0);
        setCurrentUserRow(data.currentUserRow ?? null);
        setPeriodLabel(data.periodLabel ?? "All-time");
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const handleCategoryChange = (next: LeaderboardCategory) => {
    setCategory(next);
    setPage(1);
    fetchBoard(next, selectedState, 1);
  };

  const handleStateChange = (nextState: string) => {
    setSelectedState(nextState);
    setPage(1);
    fetchBoard("state", nextState, 1);
  };

  const handlePageChange = (nextPage: number) => {
    setPage(nextPage);
    fetchBoard(category, selectedState, nextPage);
  };

  const podium = page === 1 ? rows.slice(0, 3) : [];
  // Order podium visually as #2, #1, #3 on desktop
  const podiumDisplay =
    podium.length === 3 ? [podium[1], podium[0], podium[2]] : podium;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <ClayBadge tone="accent">{periodLabel}</ClayBadge>
            <ClayBadge tone="sage">Hybrid Score Model</ClayBadge>
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
            Competitive Leaderboard
          </h1>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            40% validated focus · 30% daily consistency · 20% challenges · 10% PCM balance
          </p>
        </div>

        {currentUserRow && (
          <ClayCard className="px-4 py-2.5 flex items-center gap-4">
            <div className="text-xs text-[var(--text-secondary)]">Your Position</div>
            <div className="font-mono text-lg font-bold text-[var(--accent)]">
              #{currentUserRow.rank}
            </div>
            <div className="text-xs font-mono">{currentUserRow.competitive_score} pts</div>
          </ClayCard>
        )}
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {CATEGORIES.filter((c) => isAuthenticated || !c.authOnly).map((cat) => (
          <button
            key={cat.key}
            type="button"
            onClick={() => handleCategoryChange(cat.key)}
            className={
              category === cat.key
                ? "clay-button-accent px-3.5 py-2 text-xs font-semibold cursor-pointer"
                : "clay-button px-3.5 py-2 text-xs font-medium cursor-pointer"
            }
          >
            {cat.label}
          </button>
        ))}

        {category === "state" && (
          <select
            aria-label="Filter by state"
            value={selectedState}
            onChange={(e) => handleStateChange(e.target.value)}
            className="clay-input px-3 py-2 text-xs"
          >
            {INDIAN_STATES_AND_UTS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Top 3 Podium */}
      {!loading && podium.length > 0 && (
        <div className="grid gap-4 md:grid-cols-3 md:items-end">
          {podiumDisplay.map((entry) => {
            const isFirst = entry.rank === 1;
            return (
              <Link
                key={entry.user_id}
                href={`/profile/${entry.username}`}
                className={isFirst ? "md:-translate-y-2" : ""}
              >
                <ClayCard
                  variant={isFirst ? "elevated" : "surface"}
                  className="text-center space-y-3 transition-transform hover:-translate-y-1"
                >
                  <div className="flex items-center justify-between">
                    <ClayBadge tone={isFirst ? "accent" : "neutral"}>
                      <Medal className="h-3.5 w-3.5" />
                      <span>Rank #{entry.rank}</span>
                    </ClayBadge>
                    <span className="font-mono text-xs text-[var(--text-secondary)]">
                      {entry.total_xp} XP
                    </span>
                  </div>
                  <div className="flex flex-col items-center">
                    <AvatarBadge name={entry.display_name} size="lg" />
                    <div className="mt-2.5 text-base font-bold truncate max-w-full">
                      {entry.display_name}
                    </div>
                    <div className="text-xs text-[var(--text-secondary)]">
                      @{entry.username} · {entry.level}
                    </div>
                  </div>
                  <div className="clay-inset rounded-xl py-2.5 px-3 flex items-center justify-between text-xs">
                    <span className="text-[var(--text-secondary)]">Score</span>
                    <span className="font-mono font-bold text-[var(--accent)]">
                      {entry.competitive_score}
                    </span>
                  </div>
                </ClayCard>
              </Link>
            );
          })}
        </div>
      )}

      {/* Full Rankings Table */}
      <ClayCard className="p-0 overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-[var(--text-secondary)]">
            Loading rankings...
          </div>
        ) : rows.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Trophy className="mx-auto h-7 w-7 text-[var(--text-secondary)]" />
            <p className="text-sm font-semibold">
              No rankings available yet. Be among the first aspirants.
            </p>
            <p className="text-xs text-[var(--text-secondary)]">
              Complete a validated focus session in the Focus Arena to enter this leaderboard.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--clay-border)] bg-[var(--bg-secondary)]/60 text-xs uppercase tracking-wider text-[var(--text-secondary)]">
                <tr>
                  <th className="px-4 py-3.5">Rank</th>
                  <th className="px-4 py-3.5">Aspirant</th>
                  <th className="px-4 py-3.5 hidden sm:table-cell">Exam / Tier</th>
                  <th className="px-4 py-3.5 text-right">Focus</th>
                  <th className="px-4 py-3.5 text-right">XP</th>
                  <th className="px-4 py-3.5 text-right">Score</th>
                  <th className="px-4 py-3.5 text-right">Move</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--clay-border)]">
                {rows.map((row) => (
                  <tr
                    key={row.user_id}
                    className={
                      row.is_current_user
                        ? "bg-[var(--accent)]/10"
                        : "hover:bg-[var(--bg-secondary)]/35 transition-colors"
                    }
                  >
                    <td className="px-4 py-3.5 font-mono font-bold text-[var(--accent)]">
                      #{row.rank}
                    </td>
                    <td className="px-4 py-3.5">
                      <Link
                        href={`/profile/${row.username}`}
                        className="flex items-center gap-2.5 group"
                      >
                        <AvatarBadge name={row.display_name} size="sm" />
                        <div>
                          <div className="font-semibold group-hover:text-[var(--accent)] transition-colors">
                            {row.display_name}
                            {row.is_current_user && (
                              <span className="ml-2 text-[10px] uppercase tracking-wider text-[var(--accent)]">
                                (You)
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-[var(--text-secondary)]">
                            @{row.username}
                            {row.state ? ` · ${row.state}` : ""}
                          </div>
                        </div>
                      </Link>
                    </td>
                    <td className="px-4 py-3.5 hidden sm:table-cell text-xs text-[var(--text-secondary)]">
                      <div>{row.target_exam}</div>
                      <div>{row.level}</div>
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs">
                      {formatMinutesReadable(row.validated_minutes)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs">
                      {row.total_xp}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono font-bold">
                      {row.competitive_score}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs">
                      {row.rank_delta > 0 ? (
                        <span className="inline-flex items-center gap-0.5 text-[var(--success)]">
                          <TrendingUp className="h-3.5 w-3.5" />+{row.rank_delta}
                        </span>
                      ) : row.rank_delta < 0 ? (
                        <span className="inline-flex items-center gap-0.5 text-[var(--error)]">
                          <TrendingDown className="h-3.5 w-3.5" />
                          {row.rank_delta}
                        </span>
                      ) : (
                        <span className="text-[var(--text-secondary)]">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ClayCard>

      {/* Pagination & Disclaimer */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
          <Info className="h-4 w-4 shrink-0 text-[var(--accent)]" />
          <span>
            Platform rankings reflect validated focus consistency on Sankalp, not official JEE
            examination ranks.
          </span>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center gap-2">
            <ClayButton
              type="button"
              size="sm"
              disabled={page <= 1}
              onClick={() => handlePageChange(Math.max(1, page - 1))}
            >
              <ChevronLeft className="h-4 w-4" />
              Prev
            </ClayButton>
            <span className="font-mono text-xs text-[var(--text-secondary)]">
              Page {page} / {totalPages}
            </span>
            <ClayButton
              type="button"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => handlePageChange(Math.min(totalPages, page + 1))}
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </ClayButton>
          </div>
        )}
      </div>
    </div>
  );
}
