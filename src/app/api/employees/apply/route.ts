import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { employeesApplySchema } from "@/lib/schemas";

/** Replaces the employee list. Daily entries are never touched. */
export async function POST(req: NextRequest) {
  const a = await requireUser(true);
  if ("error" in a) return a.error;
  const p = employeesApplySchema.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Invalid employee list" }, { status: 400 });
  await prisma.$transaction([prisma.employee.deleteMany(), prisma.employee.createMany({ data: p.data.employees })]);
  return NextResponse.json({ count: p.data.employees.length });
}
