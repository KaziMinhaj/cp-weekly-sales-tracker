import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { weekStart } from "@/lib/dates";

export const dynamic = "force-dynamic";

/** Week start dates (Saturdays) that have at least one entry, newest first. */
export async function GET() {
  const a = await requireUser();
  if ("error" in a) return a.error;
  const rows = await prisma.dailyEntry.findMany({ select: { date: true }, distinct: ["date"] });
  const weeks = [...new Set(rows.map((r) => weekStart(r.date)))].sort().reverse();
  return NextResponse.json({ weeks });
}
