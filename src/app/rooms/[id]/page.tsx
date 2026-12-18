import { notFound } from "next/navigation";
import { requireOnboardedContext } from "@/lib/auth/server";
import { AppShell } from "@/components/layout/AppShell";
import { RoomDetailClient } from "@/components/rooms/RoomDetailClient";
import { getRoomDetailsForMember } from "@/lib/rooms/engine";

export default async function RoomDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await requireOnboardedContext();
  const { id } = await params;

  const details = await getRoomDetailsForMember(id, ctx.userId);
  if (!details) {
    notFound();
  }

  return (
    <AppShell profile={ctx.profile}>
      <RoomDetailClient
        initialRoom={details.room}
        initialMembers={details.members}
        currentUserId={ctx.userId}
        myRole={details.myRole}
      />
    </AppShell>
  );
}
