import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { buildPreview, keepLocalFields, parseEmployeeFile } from "@/lib/employees-import";

export async function POST(req: NextRequest) {
  const a = await requireUser(true);
  if ("error" in a) return a.error;
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
  if (!/\.(xlsx|csv)$/i.test(file.name)) return NextResponse.json({ error: "Upload an .xlsx or .csv file" }, { status: 400 });
  if (file.size > 10 * 1024 * 1024) return NextResponse.json({ error: "File too large (max 10 MB)" }, { status: 400 });
  try {
    const list = await parseEmployeeFile(Buffer.from(await file.arrayBuffer()), file.name);
    if (!list.length) return NextResponse.json({ error: "No employees found. Check the column headings (Employee ID, Name, Role ...)." }, { status: 400 });
    const current = await prisma.employee.findMany();
    return NextResponse.json(buildPreview(keepLocalFields(list, current), current));
  } catch (e) {
    return NextResponse.json({ error: "Could not read the file: " + (e as Error).message }, { status: 400 });
  }
}
