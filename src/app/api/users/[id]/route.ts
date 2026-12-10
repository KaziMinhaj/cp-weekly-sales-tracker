import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { userUpdateSchema } from "@/lib/schemas";

type Ctx = { params: Promise<{ id: string }> };

async function adminCount() { return prisma.user.count({ where: { role: "ADMIN" } }); }

export async function PATCH(req: NextRequest, ctx: Ctx) {
  const a = await requireUser(true);
  if ("error" in a) return a.error;
  const { id } = await ctx.params;
  const p = userUpdateSchema.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: p.error.issues.map((i) => i.message).join("; ") }, { status: 400 });
  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (p.data.role === "EDITOR" && target.role === "ADMIN" && (await adminCount()) <= 1) return NextResponse.json({ error: "Cannot demote the last admin" }, { status: 400 });
  await prisma.user.update({
    where: { id },
    data: { name: p.data.name, role: p.data.role, ...(p.data.password ? { passwordHash: await bcrypt.hash(p.data.password, 10) } : {}) },
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: NextRequest, ctx: Ctx) {
  const a = await requireUser(true);
  if ("error" in a) return a.error;
  const { id } = await ctx.params;
  if (id === a.user.id) return NextResponse.json({ error: "You cannot delete your own account" }, { status: 400 });
  await prisma.user.deleteMany({ where: { id } });
  return NextResponse.json({ ok: true });
}
