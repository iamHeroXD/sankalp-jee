import { NextResponse } from "next/server";
import { loginSchema } from "@/lib/validation/schemas";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { checkRateLimit, extractClientIp } from "@/lib/security/rate-limit";
import { isSupabaseConfigured } from "@/lib/env";

const MAX_FAILED_ATTEMPTS = 6;
const LOCKOUT_MINUTES = 15;

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Database is not configured. Add Supabase credentials to .env.local." },
      { status: 503 }
    );
  }

  const ip = extractClientIp(request.headers);
  const ipRl = await checkRateLimit(`login:ip:${ip}`, 20, 300);
  if (!ipRl.allowed) {
    return NextResponse.json(
      { error: `Too many login attempts. Try again in ${ipRl.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid username or password." },
      { status: 400 }
    );
  }

  const usernameLower = parsed.data.username.toLowerCase();
  const userRl = await checkRateLimit(`login:user:${usernameLower}`, 10, 300);
  if (!userRl.allowed) {
    return NextResponse.json(
      { error: `Too many attempts for this account. Wait ${userRl.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  const admin = createSupabaseAdminClient();
  const { data: identity } = await admin
    .from("auth_identities")
    .select("user_id, internal_email, failed_login_attempts, locked_until")
    .eq("username_lower", usernameLower)
    .maybeSingle();

  if (!identity) {
    // Generic error to avoid username enumeration
    return NextResponse.json(
      { error: "Invalid username or password." },
      { status: 401 }
    );
  }

  if (identity.locked_until && new Date(identity.locked_until).getTime() > Date.now()) {
    const minsLeft = Math.ceil(
      (new Date(identity.locked_until).getTime() - Date.now()) / 60000
    );
    return NextResponse.json(
      { error: `Account temporarily locked due to repeated attempts. Try again in ${minsLeft}m.` },
      { status: 429 }
    );
  }

  const supabase = await createSupabaseServerClient();
  const { error: authErr } = await supabase.auth.signInWithPassword({
    email: identity.internal_email,
    password: parsed.data.password,
  });

  if (authErr) {
    const nextAttempts = (identity.failed_login_attempts ?? 0) + 1;
    const lockedUntil =
      nextAttempts >= MAX_FAILED_ATTEMPTS
        ? new Date(Date.now() + LOCKOUT_MINUTES * 60000).toISOString()
        : null;

    await admin
      .from("auth_identities")
      .update({
        failed_login_attempts: nextAttempts,
        locked_until: lockedUntil,
      })
      .eq("user_id", identity.user_id);

    return NextResponse.json(
      { error: "Invalid username or password." },
      { status: 401 }
    );
  }

  // Clear failure counter on success
  await admin
    .from("auth_identities")
    .update({ failed_login_attempts: 0, locked_until: null })
    .eq("user_id", identity.user_id);

  const { data: profile } = await admin
    .from("profiles")
    .select("onboarding_completed, preferred_theme")
    .eq("id", identity.user_id)
    .maybeSingle();

  const response = NextResponse.json({
    ok: true,
    redirectTo: profile?.onboarding_completed ? "/dashboard" : "/onboarding",
  });

  if (profile?.preferred_theme) {
    response.cookies.set("sankalp_theme", profile.preferred_theme, {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      sameSite: "lax",
    });
  }

  return response;
}
