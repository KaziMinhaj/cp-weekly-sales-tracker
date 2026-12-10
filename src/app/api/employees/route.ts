import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const a = await requireUser();
  if ("error" in a) return a.error;
  const employees = await prisma.employee.findMany({ orderBy: [{ role: "asc" }, { nameEnglish: "asc" }] });
  return NextResponse.json({ employees });
}
