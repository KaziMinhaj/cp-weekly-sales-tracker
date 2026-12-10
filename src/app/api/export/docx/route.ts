import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { isIsoDate, todayDhaka, weekFriday, weekStart } from "@/lib/dates";
import { computeWeek } from "@/lib/week";
import { buildWeeklyDocx, docxFileName } from "@/lib/docx";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const a = await requireUser();
  if ("error" in a) return a.error;
  const q = req.nextUrl.searchParams.get("start") ?? "";
  if (!isIsoDate(q)) return NextResponse.json({ error: "Invalid start" }, { status: 400 });
  const start = weekStart(q);
  const end = weekFriday(start);
  const [entries, holidays] = await Promise.all([
    prisma.dailyEntry.findMany({ where: { date: { gte: start, lte: end } } }),
    prisma.holiday.findMany({ where: { date: { gte: start, lte: end } } }),
  ]);
  const w = computeWeek(start, entries, holidays.map((h) => h.date), todayDhaka());
  const buf = await buildWeeklyDocx(w);
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": `attachment; filename="${docxFileName(w.start, w.end)}"`,
      "Cache-Control": "no-store",
    },
  });
}
