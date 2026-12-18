import { NextResponse } from "next/server";
import { getSubjectsAndChapters } from "@/lib/database/syllabus";

export async function GET() {
  const data = await getSubjectsAndChapters();
  return NextResponse.json(data);
}
