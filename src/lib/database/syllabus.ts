import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/env";
import type { ChapterRecord, SubjectRecord } from "@/types/domain";

export async function getSubjectsAndChapters(): Promise<{
  subjects: SubjectRecord[];
  chapters: ChapterRecord[];
}> {
  if (!isSupabaseConfigured()) {
    return { subjects: [], chapters: [] };
  }

  const admin = createSupabaseAdminClient();
  const [{ data: subjects }, { data: chapters }] = await Promise.all([
    admin
      .from("subjects")
      .select("*")
      .eq("is_active", true)
      .order("display_order", { ascending: true }),
    admin
      .from("chapters")
      .select("*")
      .eq("is_active", true)
      .order("display_order", { ascending: true }),
  ]);

  return {
    subjects: (subjects as SubjectRecord[]) ?? [],
    chapters: (chapters as ChapterRecord[]) ?? [],
  };
}
