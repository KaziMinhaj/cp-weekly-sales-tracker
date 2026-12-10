import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { normalizeName } from "@/lib/names";

/** Any signed-in user: remember a spelling used in reports for an employee, so the next paste matches automatically. */
export async function POST(req: NextRequest) {
  const a = await requireUser();
  if ("error" in a) return a.error;
  const p = z.object({ employeeId: z.string().min(1), alias: z.string().trim().min(1).max(200) }).safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  const emp = await prisma.employee.findUnique({ where: { employeeId: p.data.employeeId } });
  if (!emp) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const have = [emp.nameEnglish, emp.nameBengali, ...emp.alias.split(",")].map(normalizeName);
  if (have.includes(normalizeName(p.data.alias))) return NextResponse.json({ ok: true, added: false });
  await prisma.employee.update({ where: { employeeId: emp.employeeId }, data: { alias: emp.alias ? `${emp.alias}, ${p.data.alias}` : p.data.alias } });
  return NextResponse.json({ ok: true, added: true });
}
