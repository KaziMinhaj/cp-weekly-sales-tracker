import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { holidaysSchema } from "@/lib/schemas";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const a = await requireUser();
  if ("error" in a) return a.error;
  const from = req.nextUrl.searchParams.get("from") ?? "0000-00-00";
  const to = req.nextUrl.searchParams.get("to") ?? "9999-99-99";
  const [holidays, entries] = await Promise.all([
    prisma.holiday.findMany({ where: { date: { gte: from, lte: to } } }),
    prisma.dailyEntry.findMany({ where: { date: { gte: from, lte: to } }, select: { date: true }, distinct: ["date"] }),
  ]);
  return NextResponse.json({ holidays: holidays.map((h) => h.date), locked: entries.map((e) => e.date) });
}

export async function POST(req: NextRequest) {
  const a = await requireUser();
  if ("error" in a) return a.error;
  const p = holidaysSchema.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  const { add, remove, note } = p.data;
  const withData = new Set((await prisma.dailyEntry.findMany({ where: { date: { in: add } }, select: { date: true } })).map((e) => e.date));
  const addOk = add.filter((d) => !withData.has(d));
  await prisma.$transaction([
    prisma.holiday.deleteMany({ where: { date: { in: remove } } }),
    ...addOk.map((date) => prisma.holiday.upsert({ where: { date }, create: { date, note: note ?? "" }, update: {} })),
  ]);
  return NextResponse.json({ added: addOk.length, removed: remove.length, skippedLocked: add.length - addOk.length });
}
