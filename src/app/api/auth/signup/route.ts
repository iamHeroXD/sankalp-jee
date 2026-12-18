import { NextResponse } from "next/server";
import { signupSchema } from "@/lib/validation/schemas";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  generateOpaqueInternalEmail,
  generateRecoveryKey,
  hashRecoveryKey,
} from "@/lib/auth/identity";
import { checkRateLimit, extractClientIp } from "@/lib/security/rate-limit";
import { isSupabaseConfigured } from "@/lib/env";

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Database is not configured. Add Supabase credentials to .env.local." },
      { status: 503 }
    );
  }

  const ip = extractClientIp(request.headers);
  const rl = await checkRateLimit(`signup:ip:${ip}`, 10, 900);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many signup attempts. Try again in ${rl.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = signupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Validation failed." },
      { status: 400 }
    );
  }

  const { username, password } = parsed.data;
  const usernameLower = username.toLowerCase();
  const admin = createSupabaseAdminClient();

  // Check uniqueness in profiles & auth_identities
  const { data: existing } = await admin
    .from("profiles")
    .select("id")
    .eq("username_lower", usernameLower)
    .maybeSingle();

  if (existing) {
    return NextResponse.json(
      { error: "That username is already taken. Choose another one." },
      { status: 409 }
    );
  }

  const internalEmail = generateOpaqueInternalEmail();
  const recoveryKey = generateRecoveryKey();
  const recoveryKeyHash = hashRecoveryKey(recoveryKey);

  const { data: createdAuth, error: createUserErr } = await admin.auth.admin.createUser({
    email: internalEmail,
    password,
    email_confirm: true,
    user_metadata: {
      username,
    },
  });

  if (createUserErr || !createdAuth.user) {
    return NextResponse.json(
      { error: createUserErr?.message ?? "Could not create account." },
      { status: 400 }
    );
  }

  const userId = createdAuth.user.id;

  const [{ error: identityErr }, { error: profileErr }, { error: examErr }] =
    await Promise.all([
      admin.from("auth_identities").insert({
        user_id: userId,
        username_lower: usernameLower,
        internal_email: internalEmail,
        recovery_key_hash: recoveryKeyHash,
      }),
      admin.from("profiles").insert({
        id: userId,
        username,
        username_lower: usernameLower,
        display_name: username,
        avatar_seed: usernameLower,
        onboarding_completed: false,
      }),
      admin.from("exam_profiles").insert({
        user_id: userId,
        target_exam: "Both",
        attempt_year: new Date().getFullYear() + 1,
        focus_subjects: ["Physics", "Chemistry", "Mathematics"],
      }),
    ]);

  if (identityErr || profileErr || examErr) {
    // Roll back auth user on partial failure so no orphan rows exist
    await admin.auth.admin.deleteUser(userId);
    return NextResponse.json(
      { error: "Account creation failed cleanly. Please try again." },
      { status: 500 }
    );
  }

  // Establish real Supabase Auth session cookie
  const supabase = await createSupabaseServerClient();
  const { error: signInErr } = await supabase.auth.signInWithPassword({
    email: internalEmail,
    password,
  });

  if (signInErr) {
    return NextResponse.json(
      { error: "Account created, please log in with your username and password." },
      { status: 201 }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      username,
      recoveryKey,
      redirectTo: "/onboarding",
    },
    { status: 201 }
  );
}
