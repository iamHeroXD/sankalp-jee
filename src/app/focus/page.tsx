import { requireOnboardedContext } from "@/lib/auth/server";
import { AppShell } from "@/components/layout/AppShell";
import { FocusArenaClient } from "@/components/focus/FocusArenaClient";
import { getSubjectsAndChapters } from "@/lib/database/syllabus";
import { listVisibleRoomsForUser } from "@/lib/rooms/engine";
import { getActiveSessionForUser } from "@/lib/sessions/engine";

export default async function FocusPage({
  searchParams,
}: {
  searchParams: Promise<{ roomId?: string }>;
}) {
  const ctx = await requireOnboardedContext();
  const params = await searchParams;

  const [{ subjects, chapters }, { myRooms }, activeState] = await Promise.all([
    getSubjectsAndChapters(),
    listVisibleRoomsForUser(ctx.userId),
    getActiveSessionForUser(ctx.userId),
  ]);

  return (
    <AppShell profile={ctx.profile}>
      <FocusArenaClient
        subjects={subjects}
        chapters={chapters}
        myRooms={myRooms}
        initialSession={activeState.session}
        initialElapsedSeconds={activeState.elapsedSeconds}
        initialServerNow={activeState.serverNow}
        initialRoomId={params.roomId ?? null}
        dailyTargetMinutes={ctx.profile.daily_target_minutes}
      />
    </AppShell>
  );
}
