import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { isIsoDate, weekFriday, weekStart } from "@/lib/dates";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const a = await requireUser();
  if ("error" in a) return a.error;
  const q = req.nextUrl.searchParams.get("start") ?? "";
  if (!isIsoDate(q)) return NextResponse.json({ error: "Invalid start" }, { status: 400 });
  const start = weekStart(q);
  const end = weekFriday(start);
  const [entries, holidays] = await Promise.all([
    prisma.dailyEntry.findMany({ where: { date: { gte: start, lte: end } }, orderBy: [{ date: "asc" }] }),
    prisma.holiday.findMany({ where: { date: { gte: start, lte: end } } }),
  ]);
  return NextResponse.json({ start, entries, holidays: holidays.map((h) => h.date) });
}
