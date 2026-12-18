import { NextResponse } from "next/server";
import { recoverAccountSchema } from "@/lib/validation/schemas";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  generateRecoveryKey,
  hashRecoveryKey,
  verifyRecoveryKey,
} from "@/lib/auth/identity";
import { checkRateLimit, extractClientIp } from "@/lib/security/rate-limit";
import { isSupabaseConfigured } from "@/lib/env";

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Database is not configured." },
      { status: 503 }
    );
  }

  const ip = extractClientIp(request.headers);
  const rl = await checkRateLimit(`recover:ip:${ip}`, 8, 900);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many recovery attempts. Wait ${rl.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid payload." }, { status: 400 });
  }

  const parsed = recoverAccountSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Validation failed." },
      { status: 400 }
    );
  }

  const usernameLower = parsed.data.username.toLowerCase();
  const userRl = await checkRateLimit(`recover:user:${usernameLower}`, 5, 900);
  if (!userRl.allowed) {
    return NextResponse.json(
      { error: `Too many recovery attempts for this account. Try again later.` },
      { status: 429 }
    );
  }

  const admin = createSupabaseAdminClient();
  const { data: identity } = await admin
    .from("auth_identities")
    .select("user_id, recovery_key_hash")
    .eq("username_lower", usernameLower)
    .maybeSingle();

  if (!identity || !verifyRecoveryKey(parsed.data.recoveryKey, identity.recovery_key_hash)) {
    return NextResponse.json(
      { error: "Invalid username or recovery key." },
      { status: 401 }
    );
  }

  const { error: updateAuthErr } = await admin.auth.admin.updateUserById(identity.user_id, {
    password: parsed.data.newPassword,
  });

  if (updateAuthErr) {
    return NextResponse.json(
      { error: updateAuthErr.message || "Could not update password." },
      { status: 400 }
    );
  }

  // Rotate recovery key on successful recovery
  const nextRecoveryKey = generateRecoveryKey();
  const nextHash = hashRecoveryKey(nextRecoveryKey);

  await admin
    .from("auth_identities")
    .update({
      recovery_key_hash: nextHash,
      recovery_key_updated_at: new Date().toISOString(),
      failed_login_attempts: 0,
      locked_until: null,
    })
    .eq("user_id", identity.user_id);

  return NextResponse.json({
    ok: true,
    newRecoveryKey: nextRecoveryKey,
    message: "Password reset successfully. Save your new recovery key before logging in.",
  });
}
