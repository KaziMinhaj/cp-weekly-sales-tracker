// Usage: npx tsx prisma/import-employees.ts "path/to/users.xlsx"
// Same as the "Import employee list" button (replaces the list; Bengali names/spellings are kept per Employee ID).
import { readFileSync } from "fs";
import { PrismaClient } from "@prisma/client";
import { parseEmployeeFile, keepLocalFields } from "../src/lib/employees-import";

(async () => {
  const file = process.argv[2];
  if (!file) throw new Error("Pass the .xlsx/.csv path");
  const p = new PrismaClient();
  const list = keepLocalFields(await parseEmployeeFile(readFileSync(file), file), await p.employee.findMany());
  await p.$transaction([p.employee.deleteMany(), p.employee.createMany({ data: list })]);
  console.log("Imported", list.length, "employees");
  await p.$disconnect();
})();
