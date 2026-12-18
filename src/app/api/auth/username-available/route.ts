import { NextResponse } from "next/server";
import { usernameSchema } from "@/lib/validation/schemas";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit, extractClientIp } from "@/lib/security/rate-limit";
import { isSupabaseConfigured } from "@/lib/env";

export async function GET(request: Request) {
  const ip = extractClientIp(request.headers);
  const rl = await checkRateLimit(`username-check:ip:${ip}`, 40, 60);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many checks. Slow down." },
      { status: 429 }
    );
  }

  const { searchParams } = new URL(request.url);
  const raw = searchParams.get("username") ?? "";
  const parsed = usernameSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { available: false, reason: parsed.error.issues[0]?.message ?? "Invalid username." },
      { status: 200 }
    );
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ available: true });
  }

  const admin = createSupabaseAdminClient();
  const { data } = await admin
    .from("profiles")
    .select("id")
    .eq("username_lower", parsed.data.toLowerCase())
    .maybeSingle();

  return NextResponse.json({
    available: !data,
    reason: data ? "Username is already taken." : null,
  });
}
