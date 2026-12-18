import { requireOnboardedContext } from "@/lib/auth/server";
import { AppShell } from "@/components/layout/AppShell";
import { RoomsClient } from "@/components/rooms/RoomsClient";
import { listVisibleRoomsForUser } from "@/lib/rooms/engine";
import { getSubjectsAndChapters } from "@/lib/database/syllabus";

export default async function RoomsPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const ctx = await requireOnboardedContext();
  const params = await searchParams;

  const [{ publicRooms, myRooms }, { subjects }] = await Promise.all([
    listVisibleRoomsForUser(ctx.userId),
    getSubjectsAndChapters(),
  ]);

  return (
    <AppShell profile={ctx.profile}>
      <RoomsClient
        initialPublicRooms={publicRooms}
        initialMyRooms={myRooms}
        subjects={subjects}
        initialInviteCode={params.code ?? ""}
      />
    </AppShell>
  );
}
