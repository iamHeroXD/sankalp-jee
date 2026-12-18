"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Copy,
  Flag,
  LogOut,
  Play,
  ShieldAlert,
  UserPlus,
  Users,
} from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/env";
import {
  AvatarBadge,
  ClayBadge,
  ClayButton,
  ClayCard,
  ClayProgressBar,
} from "@/components/ui/clay";
import { formatMinutesReadable } from "@/lib/utils";
import type { RoomMemberRecord, StudyRoomRecord } from "@/types/domain";

export function RoomDetailClient({
  initialRoom,
  initialMembers,
  currentUserId,
  myRole,
}: {
  initialRoom: StudyRoomRecord;
  initialMembers: RoomMemberRecord[];
  currentUserId: string;
  myRole: "owner" | "moderator" | "member" | null;
}) {
  const router = useRouter();
  const [room, setRoom] = useState<StudyRoomRecord>(initialRoom);
  const [members, setMembers] = useState<RoomMemberRecord[]>(initialMembers);
  const [copiedCode, setCopiedCode] = useState(false);

  const [inviteUsername, setInviteUsername] = useState("");
  const [inviteFeedback, setInviteFeedback] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState("");
  const [showReport, setShowReport] = useState(false);
  const [busy, setBusy] = useState(false);

  const refreshRoom = useCallback(async () => {
    const res = await fetch(`/api/rooms/${room.id}`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setRoom(data.room);
      setMembers(data.members);
    }
  }, [room.id]);

  // Subscribe to Supabase Realtime updates on room_members for live focus indicator
  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    try {
      const supabase = createSupabaseBrowserClient();
      const channel = supabase
        .channel(`room-${room.id}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "room_members",
            filter: `room_id=eq.${room.id}`,
          },
          () => {
            refreshRoom();
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    } catch {
      return;
    }
  }, [room.id, refreshRoom]);

  const totalRoomMinutes = members.reduce(
    (sum, m) => sum + (m.session_minutes_in_room ?? 0),
    0
  );
  const activeCount = members.filter((m) => m.is_focusing).length;

  const handleCopyInvite = async () => {
    await navigator.clipboard.writeText(room.invite_code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleInviteUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteUsername.trim()) return;
    setInviteFeedback(null);
    const res = await fetch(`/api/rooms/${room.id}/moderate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "invite_user", username: inviteUsername.trim() }),
    });
    const data = await res.json();
    if (!res.ok) {
      setInviteFeedback(data.error ?? "Could not send invite.");
      return;
    }
    setInviteFeedback(`Invite notification sent to @${data.invitedUsername}.`);
    setInviteUsername("");
  };

  const handleRemoveMember = async (targetUserId: string) => {
    setBusy(true);
    await fetch(`/api/rooms/${room.id}/moderate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "remove_member", targetUserId }),
    });
    await refreshRoom();
    setBusy(false);
  };

  const handleLeave = async () => {
    setBusy(true);
    await fetch("/api/rooms/leave", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ roomId: room.id }),
    });
    router.push("/rooms");
    router.refresh();
  };

  const handleReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportReason.trim()) return;
    await fetch("/api/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetType: "room",
        targetId: room.id,
        reason: reportReason.trim(),
      }),
    });
    setReportReason("");
    setShowReport(false);
  };

  return (
    <div className="space-y-6">
      <ClayCard variant="elevated" className="p-6 space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <ClayBadge tone="accent">{room.subject_name || "All Subjects"}</ClayBadge>
              <ClayBadge tone="sage" className="capitalize">
                {room.visibility} Room
              </ClayBadge>
              <ClayBadge tone="success">{activeCount} focusing live</ClayBadge>
            </div>
            <h1 className="text-2xl font-bold tracking-tight">{room.name}</h1>
            {room.description && (
              <p className="text-sm text-[var(--text-secondary)]">{room.description}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href={`/focus?roomId=${room.id}`}
              className="clay-button-accent inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Focus in this room</span>
            </Link>
            <ClayButton type="button" size="md" onClick={handleLeave} disabled={busy}>
              <LogOut className="h-4 w-4" />
              <span>{myRole === "owner" ? "Archive & leave" : "Leave room"}</span>
            </ClayButton>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="clay-inset rounded-2xl p-4">
            <div className="text-xs text-[var(--text-secondary)]">Shared Room Progress</div>
            <div className="mt-1 font-mono text-xl font-bold">
              {formatMinutesReadable(totalRoomMinutes)}
            </div>
            <div className="mt-2">
              <ClayProgressBar value={totalRoomMinutes} max={room.daily_target_minutes * Math.max(1, members.length)} />
            </div>
          </div>

          <div className="clay-inset rounded-2xl p-4">
            <div className="text-xs text-[var(--text-secondary)]">Members</div>
            <div className="mt-1 font-mono text-xl font-bold">
              {members.length} / {room.max_members}
            </div>
            <div className="mt-1 text-xs text-[var(--text-secondary)]">
              Daily target: {formatMinutesReadable(room.daily_target_minutes)}/member
            </div>
          </div>

          <div className="clay-inset rounded-2xl p-4 flex flex-col justify-between">
            <div className="text-xs text-[var(--text-secondary)]">Room Invite Code</div>
            <div className="mt-1 flex items-center justify-between gap-2">
              <span className="font-mono text-lg font-bold tracking-wider text-[var(--accent)]">
                {room.invite_code}
              </span>
              <ClayButton type="button" size="sm" onClick={handleCopyInvite}>
                {copiedCode ? <Check className="h-3.5 w-3.5 text-[var(--success)]" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedCode ? "Copied" : "Copy"}</span>
              </ClayButton>
            </div>
          </div>
        </div>
      </ClayCard>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Member List */}
        <ClayCard className="lg:col-span-8 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold flex items-center gap-2">
              <Users className="h-4 w-4 text-[var(--accent)]" />
              <span>Room Members</span>
            </h2>
            <span className="text-xs text-[var(--text-secondary)]">
              Updates live via Realtime
            </span>
          </div>

          <div className="space-y-2.5">
            {members.map((m) => (
              <div
                key={m.id}
                className="clay-inset flex items-center justify-between rounded-xl px-4 py-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <AvatarBadge name={m.profile?.display_name || m.profile?.username || "A"} size="sm" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/profile/${m.profile?.username}`}
                        className="text-sm font-semibold truncate hover:text-[var(--accent)]"
                      >
                        {m.profile?.display_name || m.profile?.username}
                      </Link>
                      {m.role === "owner" && <ClayBadge tone="accent">Owner</ClayBadge>}
                    </div>
                    <div className="text-xs text-[var(--text-secondary)]">
                      @{m.profile?.username} · {m.profile?.level}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  {m.is_focusing ? (
                    <ClayBadge tone="success">
                      Focusing{m.current_subject ? ` · ${m.current_subject}` : ""}
                    </ClayBadge>
                  ) : (
                    <span className="font-mono text-xs text-[var(--text-secondary)]">
                      {formatMinutesReadable(m.session_minutes_in_room)} logged
                    </span>
                  )}

                  {myRole === "owner" && m.user_id !== currentUserId && (
                    <button
                      type="button"
                      onClick={() => handleRemoveMember(m.user_id)}
                      disabled={busy}
                      title="Remove member"
                      className="text-xs text-[var(--error)] hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </ClayCard>

        {/* Invite & Moderation Controls */}
        <div className="lg:col-span-4 space-y-5">
          <ClayCard className="space-y-3">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-[var(--accent)]" />
              <span>Invite an Aspirant</span>
            </h3>
            <form onSubmit={handleInviteUser} className="space-y-2.5">
              <input
                type="text"
                value={inviteUsername}
                onChange={(e) => setInviteUsername(e.target.value)}
                placeholder="Enter exact username"
                className="clay-input w-full px-3.5 py-2 text-xs"
              />
              <ClayButton type="submit" variant="secondary" size="sm" className="w-full">
                Send invite notification
              </ClayButton>
            </form>
            {inviteFeedback && (
              <p className="text-xs text-[var(--text-secondary)]">{inviteFeedback}</p>
            )}
          </ClayCard>

          <ClayCard className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
                <ShieldAlert className="h-3.5 w-3.5" />
                Room Safety
              </span>
              <button
                type="button"
                onClick={() => setShowReport((s) => !s)}
                className="inline-flex items-center gap-1 text-xs text-[var(--text-secondary)] hover:text-[var(--error)] cursor-pointer"
              >
                <Flag className="h-3 w-3" />
                <span>Report</span>
              </button>
            </div>
            {showReport && (
              <form onSubmit={handleReport} className="space-y-2">
                <input
                  type="text"
                  required
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  placeholder="Reason for reporting this room"
                  className="clay-input w-full px-3 py-2 text-xs"
                />
                <ClayButton type="submit" variant="danger" size="sm" className="w-full">
                  Submit report
                </ClayButton>
              </form>
            )}
            <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
              Rooms intentionally exclude unrestricted chat so members stay focused on
              timed study blocks.
            </p>
          </ClayCard>
        </div>
      </div>
    </div>
  );
}
