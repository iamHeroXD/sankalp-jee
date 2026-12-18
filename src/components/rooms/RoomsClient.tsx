"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Globe,
  KeyRound,
  Lock,
  Plus,
  Users,
} from "lucide-react";
import { ClayBadge, ClayButton, ClayCard } from "@/components/ui/clay";
import type { StudyRoomRecord, SubjectRecord } from "@/types/domain";

export function RoomsClient({
  initialPublicRooms,
  initialMyRooms,
  subjects,
  initialInviteCode = "",
}: {
  initialPublicRooms: StudyRoomRecord[];
  initialMyRooms: StudyRoomRecord[];
  subjects: SubjectRecord[];
  initialInviteCode?: string;
}) {
  const router = useRouter();
  const [publicRooms] = useState<StudyRoomRecord[]>(initialPublicRooms);
  const [myRooms] = useState<StudyRoomRecord[]>(initialMyRooms);

  const [inviteCode, setInviteCode] = useState(initialInviteCode);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joiningId, setJoiningId] = useState<string | null>(null);

  // Create room modal/panel state
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState<"public" | "private">("public");
  const [subjectId, setSubjectId] = useState<string>("");
  const [dailyTargetMinutes, setDailyTargetMinutes] = useState<number>(180);
  const [createError, setCreateError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const myRoomIds = new Set(myRooms.map((r) => r.id));

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteCode.trim()) return;
    setJoinError(null);
    setJoiningId("code");
    try {
      const res = await fetch("/api/rooms/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inviteCode: inviteCode.trim().toUpperCase() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setJoinError(data.error ?? "Invalid invite code.");
        return;
      }
      router.push(`/rooms/${data.roomId}`);
      router.refresh();
    } catch {
      setJoinError("Network error while joining room.");
    } finally {
      setJoiningId(null);
    }
  };

  const handleJoinPublic = async (roomId: string) => {
    setJoinError(null);
    setJoiningId(roomId);
    try {
      const res = await fetch("/api/rooms/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setJoinError(data.error ?? "Could not join room.");
        return;
      }
      router.push(`/rooms/${data.roomId}`);
      router.refresh();
    } catch {
      setJoinError("Network error.");
    } finally {
      setJoiningId(null);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    setCreating(true);
    try {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim(),
          visibility,
          subjectId: subjectId || null,
          dailyTargetMinutes,
          maxMembers: 50,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCreateError(data.error ?? "Could not create room.");
        return;
      }
      router.push(`/rooms/${data.room.id}`);
      router.refresh();
    } catch {
      setCreateError("Network error.");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Study Rooms</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Silent accountability cohorts with live focus indicators—zero distracting feeds.
          </p>
        </div>

        <ClayButton
          type="button"
          variant="accent"
          onClick={() => setShowCreate((v) => !v)}
        >
          <Plus className="h-4 w-4" />
          <span>{showCreate ? "Close form" : "Create room"}</span>
        </ClayButton>
      </div>

      {/* Create Room Panel */}
      {showCreate && (
        <ClayCard variant="elevated" className="p-6 space-y-4">
          <h2 className="text-lg font-bold">Create a Study Room</h2>
          {createError && (
            <div className="rounded-xl border border-[var(--error)]/35 bg-[var(--error)]/12 px-4 py-2.5 text-xs text-[var(--error)]">
              {createError}
            </div>
          )}
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="room-name" className="block text-xs font-semibold text-[var(--text-secondary)]">
                  Room name
                </label>
                <input
                  id="room-name"
                  type="text"
                  required
                  minLength={3}
                  maxLength={60}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Morning Mechanics Cohort"
                  className="clay-input w-full px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="room-subject" className="block text-xs font-semibold text-[var(--text-secondary)]">
                  Focus Subject
                </label>
                <select
                  id="room-subject"
                  value={subjectId}
                  onChange={(e) => setSubjectId(e.target.value)}
                  className="clay-input w-full px-3.5 py-2.5 text-sm"
                >
                  <option value="">All JEE Subjects</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="room-desc" className="block text-xs font-semibold text-[var(--text-secondary)]">
                Description
              </label>
              <input
                id="room-desc"
                type="text"
                maxLength={240}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Daily 6 AM – 9 AM problem-solving block."
                className="clay-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <span className="block text-xs font-semibold text-[var(--text-secondary)]">
                  Visibility
                </span>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setVisibility("public")}
                    className={
                      visibility === "public"
                        ? "clay-button-accent py-2 text-xs font-semibold cursor-pointer"
                        : "clay-button py-2 text-xs font-medium cursor-pointer"
                    }
                  >
                    Public
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisibility("private")}
                    className={
                      visibility === "private"
                        ? "clay-button-accent py-2 text-xs font-semibold cursor-pointer"
                        : "clay-button py-2 text-xs font-medium cursor-pointer"
                    }
                  >
                    Private (Invite only)
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="room-target" className="block text-xs font-semibold text-[var(--text-secondary)]">
                  Shared daily target (minutes)
                </label>
                <input
                  id="room-target"
                  type="number"
                  min={30}
                  max={720}
                  step={30}
                  value={dailyTargetMinutes}
                  onChange={(e) => setDailyTargetMinutes(Number(e.target.value))}
                  className="clay-input w-full px-3.5 py-2 text-sm font-mono"
                />
              </div>
            </div>

            <ClayButton type="submit" variant="accent" disabled={creating}>
              {creating ? "Creating..." : "Create study room"}
            </ClayButton>
          </form>
        </ClayCard>
      )}

      {/* Join Private Room by Invite Code */}
      <ClayCard className="p-5">
        <form
          onSubmit={handleJoinByCode}
          className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-center gap-2.5">
            <KeyRound className="h-4 w-4 text-[var(--accent)]" />
            <div>
              <div className="text-sm font-semibold">Have an invite code?</div>
              <div className="text-xs text-[var(--text-secondary)]">
                Enter an 8-character code to join a private or friend study room.
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <input
              type="text"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
              placeholder="INVITE CODE"
              maxLength={16}
              className="clay-input w-40 px-3.5 py-2 font-mono text-sm uppercase"
            />
            <ClayButton type="submit" variant="accent" disabled={joiningId === "code"}>
              Join
            </ClayButton>
          </div>
        </form>
        {joinError && (
          <p className="mt-2.5 text-xs font-medium text-[var(--error)]">{joinError}</p>
        )}
      </ClayCard>

      {/* My Rooms */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold">Your Rooms</h2>
        {myRooms.length === 0 ? (
          <ClayCard className="p-6 text-center text-xs text-[var(--text-secondary)]">
            You haven&apos;t joined any study rooms yet. Join a public room below or create your own.
          </ClayCard>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {myRooms.map((room) => (
              <Link key={room.id} href={`/rooms/${room.id}`}>
                <ClayCard variant="elevated" className="h-full space-y-3 transition-transform hover:-translate-y-0.5">
                  <div className="flex items-center justify-between">
                    <ClayBadge tone={room.visibility === "private" ? "sage" : "accent"}>
                      {room.visibility === "private" ? (
                        <Lock className="h-3 w-3" />
                      ) : (
                        <Globe className="h-3 w-3" />
                      )}
                      <span className="capitalize">{room.visibility}</span>
                    </ClayBadge>
                    <span className="font-mono text-xs text-[var(--success)]">
                      {room.active_focus_count ?? 0} focusing
                    </span>
                  </div>
                  <div>
                    <h3 className="text-base font-bold">{room.name}</h3>
                    <p className="mt-1 text-xs text-[var(--text-secondary)] line-clamp-2">
                      {room.description || `Focused cohort · ${room.subject_name}`}
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-[var(--clay-border)] text-xs text-[var(--text-secondary)]">
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" />
                      {room.member_count ?? 1} / {room.max_members}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[var(--accent)] font-semibold">
                      Enter <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </ClayCard>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Public Rooms */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold">Public Study Rooms</h2>
        {publicRooms.length === 0 ? (
          <ClayCard className="p-8 text-center text-xs text-[var(--text-secondary)]">
            No public study rooms are active right now. Create one to study alongside peers.
          </ClayCard>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {publicRooms.map((room) => {
              const joined = myRoomIds.has(room.id);
              return (
                <ClayCard key={room.id} className="flex flex-col justify-between space-y-4">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <ClayBadge tone="neutral">{room.subject_name || "All Subjects"}</ClayBadge>
                      <span className="font-mono text-xs text-[var(--success)]">
                        {room.active_focus_count ?? 0} live
                      </span>
                    </div>
                    <h3 className="text-base font-bold">{room.name}</h3>
                    <p className="text-xs text-[var(--text-secondary)] line-clamp-2">
                      {room.description || "Shared silent study block."}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-[var(--clay-border)]">
                    <span className="text-xs text-[var(--text-secondary)]">
                      {room.member_count ?? 0} / {room.max_members} members
                    </span>
                    {joined ? (
                      <Link
                        href={`/rooms/${room.id}`}
                        className="clay-button px-3.5 py-1.5 text-xs font-semibold"
                      >
                        Open room
                      </Link>
                    ) : (
                      <ClayButton
                        type="button"
                        variant="accent"
                        size="sm"
                        disabled={joiningId === room.id}
                        onClick={() => handleJoinPublic(room.id)}
                      >
                        {joiningId === room.id ? "Joining..." : "Join"}
                      </ClayButton>
                    )}
                  </div>
                </ClayCard>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
