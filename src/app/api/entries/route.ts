import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { entrySchema, isoDate } from "@/lib/schemas";
import { resolveName } from "@/lib/names";
import { REGIONS } from "@/lib/constants";

export async function POST(req: NextRequest) {
  const a = await requireUser();
  if ("error" in a) return a.error;
  const parsed = entrySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") }, { status: 400 });
  const d = parsed.data;

  // Replace matched names with the employee's Bengali name.
  const emps = await prisma.employee.findMany();
  const asm = resolveName(d.bestAsmName, emps);
  const tso = resolveName(d.bestTsoName, emps);

  const data = {
    supplementSales: d.supplementSales, collegeSales: d.collegeSales,
    bestAsmName: asm.name, bestAsmSales: d.bestAsmSales,
    bestTsoName: tso.name, bestTsoSales: d.bestTsoSales,
  };
  const [entry] = await prisma.$transaction([
    prisma.dailyEntry.upsert({
      where: { date_region: { date: d.date, region: d.region } },
      create: { date: d.date, region: d.region, ...data, createdBy: a.user.email },
      update: data,
    }),
    prisma.holiday.deleteMany({ where: { date: d.date } }), // saving data removes the holiday
  ]);
  return NextResponse.json({ entry, asmMatched: asm.matched || !d.bestAsmName, tsoMatched: tso.matched || !d.bestTsoName });
}

export async function DELETE(req: NextRequest) {
  const a = await requireUser();
  if ("error" in a) return a.error;
  const sp = req.nextUrl.searchParams;
  const p = z.object({ date: isoDate, region: z.enum(REGIONS) }).safeParse({ date: sp.get("date"), region: sp.get("region") });
  if (!p.success) return NextResponse.json({ error: "Invalid parameters" }, { status: 400 });
  await prisma.dailyEntry.deleteMany({ where: p.data });
  return NextResponse.json({ ok: true });
}
