import { NextResponse } from "next/server";
import { getAuthenticatedApiUser } from "@/lib/auth/server";
import { finishSessionSchema } from "@/lib/validation/schemas";
import { completeStudySession } from "@/lib/sessions/engine";

export async function POST(request: Request) {
  const authUser = await getAuthenticatedApiUser();
  if (!authUser) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = finishSessionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid session completion request." },
      { status: 400 }
    );
  }

  try {
    const result = await completeStudySession({
      userId: authUser.userId,
      sessionId: parsed.data.sessionId,
      notes: parsed.data.notes,
    });
    return NextResponse.json({ ok: true, result });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not complete session.";
    return NextResponse.json({ error: message }, { status: 409 });
  }
}
