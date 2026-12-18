import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/env";
import type { ExamProfile, Profile } from "@/types/domain";

export interface AuthContext {
  userId: string;
  profile: Profile | null;
  examProfile: ExamProfile | null;
}

export async function getOptionalAuthContext(): Promise<AuthContext | null> {
  if (!isSupabaseConfigured()) {
    return null;
  }

  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return null;
    }

    const admin = createSupabaseAdminClient();
    const [{ data: profile }, { data: examProfile }] = await Promise.all([
      admin.from("profiles").select("*").eq("id", user.id).maybeSingle(),
      admin.from("exam_profiles").select("*").eq("user_id", user.id).maybeSingle(),
    ]);

    return {
      userId: user.id,
      profile: (profile as Profile | null) ?? null,
      examProfile: (examProfile as ExamProfile | null) ?? null,
    };
  } catch {
    return null;
  }
}

export async function requireAuthenticatedContext(): Promise<AuthContext> {
  const ctx = await getOptionalAuthContext();
  if (!ctx) {
    redirect("/login");
  }
  return ctx;
}

export async function requireOnboardedContext(): Promise<AuthContext & { profile: Profile }> {
  const ctx = await requireAuthenticatedContext();
  if (!ctx.profile || !ctx.profile.onboarding_completed) {
    redirect("/onboarding");
  }
  return {
    ...ctx,
    profile: ctx.profile,
  };
}

export async function getAuthenticatedApiUser(): Promise<
  { userId: string; profile: Profile | null } | null
> {
  if (!isSupabaseConfigured()) {
    return null;
  }
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  const admin = createSupabaseAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  return {
    userId: user.id,
    profile: (profile as Profile | null) ?? null,
  };
}
