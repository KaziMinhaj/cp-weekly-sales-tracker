import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";

const patch = z.object({
  nameBengali: z.string().trim().max(200).optional(),
  alias: z.string().trim().max(500).optional(),
  region: z.enum(["", "CENTRAL", "EAST", "NORTH", "SOUTH"]).optional(),
  area: z.string().trim().max(200).optional(),
  territory: z.string().trim().max(200).optional(),
});

/** Admin: edit the fields the spreadsheet does not carry (Bengali name, spellings, region). Kept across re-imports. */
export async function PATCH(req: NextRequest, ctx: { params: Promise<{ employeeId: string }> }) {
  const a = await requireUser(true);
  if ("error" in a) return a.error;
  const { employeeId } = await ctx.params;
  const p = patch.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  const r = await prisma.employee.updateMany({ where: { employeeId }, data: p.data });
  return r.count ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Not found" }, { status: 404 });
}
