import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { userCreateSchema } from "@/lib/schemas";

export const dynamic = "force-dynamic";

export async function GET() {
  const a = await requireUser(true);
  if ("error" in a) return a.error;
  const users = await prisma.user.findMany({ select: { id: true, email: true, name: true, role: true, createdAt: true }, orderBy: { createdAt: "asc" } });
  return NextResponse.json({ users });
}

export async function POST(req: NextRequest) {
  const a = await requireUser(true);
  if ("error" in a) return a.error;
  const p = userCreateSchema.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: p.error.issues.map((i) => i.message).join("; ") }, { status: 400 });
  if (await prisma.user.findUnique({ where: { email: p.data.email } })) return NextResponse.json({ error: "Email already in use" }, { status: 409 });
  const u = await prisma.user.create({ data: { email: p.data.email, name: p.data.name, role: p.data.role, passwordHash: await bcrypt.hash(p.data.password, 10) } });
  return NextResponse.json({ id: u.id });
}
