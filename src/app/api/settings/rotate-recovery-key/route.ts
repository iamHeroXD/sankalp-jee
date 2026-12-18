import { NextResponse } from "next/server";
import { getAuthenticatedApiUser } from "@/lib/auth/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { generateRecoveryKey, hashRecoveryKey } from "@/lib/auth/identity";

export async function POST() {
  const authUser = await getAuthenticatedApiUser();
  if (!authUser) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const newRecoveryKey = generateRecoveryKey();
  const hash = hashRecoveryKey(newRecoveryKey);
  const admin = createSupabaseAdminClient();

  const { error } = await admin
    .from("auth_identities")
    .update({
      recovery_key_hash: hash,
      recovery_key_updated_at: new Date().toISOString(),
    })
    .eq("user_id", authUser.userId);

  if (error) {
    return NextResponse.json({ error: "Could not rotate recovery key." }, { status: 500 });
  }

  return NextResponse.json({ ok: true, recoveryKey: newRecoveryKey });
}
