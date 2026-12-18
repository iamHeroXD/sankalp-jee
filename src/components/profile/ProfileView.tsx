"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Award,
  Check,
  Flame,
  Lock,
  Settings,
  Trophy,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import {
  AvatarBadge,
  ClayBadge,
  ClayButton,
  ClayCard,
  ClayProgressBar,
} from "@/components/ui/clay";
import { getNextLevelProgress } from "@/lib/xp/engine";
import { formatMinutesReadable } from "@/lib/utils";
import type { AchievementRecord, ExamProfile, Profile } from "@/types/domain";

interface XpLedgerItem {
  id: string;
  amount: number;
  source_type: string;
  description: string;
  created_at: string;
}

interface FriendshipItem {
  id: string;
  status: string;
  requester_id: string;
  addressee_id: string;
  requester?: { id: string; username: string; display_name: string; level: string };
  addressee?: { id: string; username: string; display_name: string; level: string };
}

export function ProfileView({
  profile,
  examProfile,
  achievements,
  totalValidatedMinutes,
  isOwner,
  xpLedger = [],
  initialFriendships = [],
}: {
  profile: Profile;
  examProfile: ExamProfile | null;
  achievements: AchievementRecord[];
  totalValidatedMinutes: number;
  isOwner: boolean;
  xpLedger?: XpLedgerItem[];
  initialFriendships?: FriendshipItem[];
}) {
  const levelInfo = getNextLevelProgress(profile.total_xp);
  const [friendUsername, setFriendUsername] = useState("");
  const [friendFeedback, setFriendFeedback] = useState<string | null>(null);
  const [friendships, setFriendships] = useState<FriendshipItem[]>(initialFriendships);

  const handleSendFriendRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!friendUsername.trim()) return;
    setFriendFeedback(null);
    const res = await fetch("/api/friends", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "request", username: friendUsername.trim() }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFriendFeedback(data.error ?? "Could not send request.");
      return;
    }
    setFriendFeedback(`Friend request sent to @${friendUsername.trim()}.`);
    setFriendUsername("");
    const refresh = await fetch("/api/friends");
    if (refresh.ok) {
      const rData = await refresh.json();
      setFriendships(rData.friendships ?? []);
    }
  };

  const handleRespondFriend = async (friendshipId: string, action: "accept" | "decline") => {
    await fetch("/api/friends", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, friendshipId }),
    });
    const refresh = await fetch("/api/friends");
    if (refresh.ok) {
      const rData = await refresh.json();
      setFriendships(rData.friendships ?? []);
    }
  };

  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  return (
    <div className="space-y-6">
      {/* Identity Header */}
      <ClayCard variant="elevated" className="p-6 sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <AvatarBadge name={profile.display_name || profile.username} size="lg" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold tracking-tight">
                  {profile.display_name || profile.username}
                </h1>
                <ClayBadge tone="accent">{profile.level}</ClayBadge>
                {examProfile && (
                  <ClayBadge tone="sage">
                    {examProfile.target_exam} {examProfile.attempt_year}
                  </ClayBadge>
                )}
              </div>
              <div className="mt-1 text-sm text-[var(--text-secondary)]">
                @{profile.username}
                {profile.state ? ` · ${profile.state}` : ""}
              </div>
              {profile.bio && (
                <p className="mt-2 max-w-xl text-xs text-[var(--text-secondary)]">{profile.bio}</p>
              )}
            </div>
          </div>

          {isOwner && (
            <Link
              href="/settings"
              className="clay-button inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold shrink-0"
            >
              <Settings className="h-4 w-4" />
              <span>Edit profile &amp; privacy</span>
            </Link>
          )}
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-4">
          <div className="clay-inset rounded-2xl p-4">
            <div className="text-xs text-[var(--text-secondary)]">Total XP</div>
            <div className="mt-1 font-mono text-2xl font-bold text-[var(--accent)]">
              {profile.total_xp}
            </div>
          </div>
          <div className="clay-inset rounded-2xl p-4">
            <div className="text-xs text-[var(--text-secondary)]">Validated Focus</div>
            <div className="mt-1 font-mono text-2xl font-bold">
              {formatMinutesReadable(totalValidatedMinutes)}
            </div>
          </div>
          <div className="clay-inset rounded-2xl p-4">
            <div className="text-xs text-[var(--text-secondary)]">Current / Best Streak</div>
            <div className="mt-1 font-mono text-2xl font-bold flex items-center gap-1.5">
              <Flame className="h-5 w-5 text-[var(--accent)]" />
              {profile.current_streak}d / {profile.longest_streak}d
            </div>
          </div>
          <div className="clay-inset rounded-2xl p-4">
            <div className="text-xs text-[var(--text-secondary)]">Achievements</div>
            <div className="mt-1 font-mono text-2xl font-bold">
              {unlockedCount} / {achievements.length}
            </div>
          </div>
        </div>

        <div className="mt-5 space-y-1.5">
          <div className="flex justify-between text-xs">
            <span className="text-[var(--text-secondary)]">
              Tier Progression ({levelInfo.currentLevel}
              {levelInfo.nextLevel ? ` → ${levelInfo.nextLevel}` : " · Max Tier"})
            </span>
            <span className="font-mono font-semibold">{levelInfo.progressPercent}%</span>
          </div>
          <ClayProgressBar value={levelInfo.progressPercent} />
        </div>
      </ClayCard>

      {/* Achievements */}
      <ClayCard className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold flex items-center gap-2">
            <Award className="h-4 w-4 text-[var(--accent)]" />
            <span>Achievements</span>
          </h2>
          <span className="text-xs text-[var(--text-secondary)]">
            {unlockedCount} unlocked
          </span>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {achievements.map((ach) => (
            <div
              key={ach.id}
              className={
                ach.unlocked
                  ? "clay-elevated rounded-2xl p-4 space-y-2"
                  : "clay-inset rounded-2xl p-4 space-y-2 opacity-65"
              }
            >
              <div className="flex items-center justify-between">
                {ach.unlocked ? (
                  <Trophy className="h-4 w-4 text-[var(--accent)]" />
                ) : (
                  <Lock className="h-4 w-4 text-[var(--text-secondary)]" />
                )}
                <span className="font-mono text-[11px] font-semibold text-[var(--accent)]">
                  +{ach.xp_reward} XP
                </span>
              </div>
              <div className="text-sm font-bold">{ach.title}</div>
              <p className="text-xs text-[var(--text-secondary)]">{ach.description}</p>
            </div>
          ))}
        </div>
      </ClayCard>

      {/* Owner-only Friends & XP Ledger */}
      {isOwner && (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Friends */}
          <ClayCard className="space-y-4">
            <h2 className="text-base font-bold flex items-center gap-2">
              <Users className="h-4 w-4 text-[var(--accent-secondary)]" />
              <span>Study Friends</span>
            </h2>

            <form onSubmit={handleSendFriendRequest} className="flex gap-2">
              <input
                type="text"
                value={friendUsername}
                onChange={(e) => setFriendUsername(e.target.value)}
                placeholder="Add aspirant by username"
                className="clay-input flex-1 px-3.5 py-2 text-xs"
              />
              <ClayButton type="submit" variant="accent" size="sm">
                <UserPlus className="h-3.5 w-3.5" />
                <span>Add</span>
              </ClayButton>
            </form>
            {friendFeedback && (
              <p className="text-xs text-[var(--text-secondary)]">{friendFeedback}</p>
            )}

            {friendships.length === 0 ? (
              <div className="clay-inset rounded-xl p-4 text-center text-xs text-[var(--text-secondary)]">
                Add friends by username to compare weekly focus on the Friends leaderboard.
              </div>
            ) : (
              <div className="space-y-2">
                {friendships.map((f) => {
                  const isAddressee = f.addressee_id === profile.id;
                  const peer = isAddressee ? f.requester : f.addressee;
                  if (!peer) return null;
                  return (
                    <div
                      key={f.id}
                      className="clay-inset flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs"
                    >
                      <Link href={`/profile/${peer.username}`} className="font-semibold hover:text-[var(--accent)]">
                        {peer.display_name || peer.username}{" "}
                        <span className="text-[var(--text-secondary)]">@{peer.username}</span>
                      </Link>
                      {f.status === "pending" && isAddressee ? (
                        <div className="flex gap-1.5">
                          <ClayButton
                            type="button"
                            size="sm"
                            variant="accent"
                            onClick={() => handleRespondFriend(f.id, "accept")}
                          >
                            <Check className="h-3 w-3" />
                          </ClayButton>
                          <ClayButton
                            type="button"
                            size="sm"
                            variant="danger"
                            onClick={() => handleRespondFriend(f.id, "decline")}
                          >
                            <X className="h-3 w-3" />
                          </ClayButton>
                        </div>
                      ) : (
                        <ClayBadge tone={f.status === "accepted" ? "success" : "neutral"}>
                          {f.status}
                        </ClayBadge>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </ClayCard>

          {/* Immutable XP Ledger */}
          <ClayCard className="space-y-4">
            <h2 className="text-base font-bold">Recent XP Ledger</h2>
            {xpLedger.length === 0 ? (
              <div className="clay-inset rounded-xl p-4 text-center text-xs text-[var(--text-secondary)]">
                No XP transactions yet. Complete a focus session to start earning XP.
              </div>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {xpLedger.map((tx) => (
                  <div
                    key={tx.id}
                    className="clay-inset flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0 pr-2">
                      <div className="font-medium truncate">{tx.description}</div>
                      <div className="text-[11px] text-[var(--text-secondary)] uppercase">
                        {tx.source_type.replace("_", " ")}
                      </div>
                    </div>
                    <span className="font-mono font-bold text-[var(--accent)] shrink-0">
                      +{tx.amount} XP
                    </span>
                  </div>
                ))}
              </div>
            )}
          </ClayCard>
        </div>
      )}
    </div>
  );
}
