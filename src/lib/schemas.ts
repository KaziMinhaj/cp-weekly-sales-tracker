import { z } from "zod";
import { REGIONS } from "./constants";
import { isIsoDate } from "./dates";

export const isoDate = z.string().refine(isIsoDate, "Invalid date (YYYY-MM-DD)");
const count = z.coerce.number().int("Must be a whole number").min(0, "Must be 0 or more").max(10_000_000);

export const entrySchema = z.object({
  date: isoDate,
  region: z.enum(REGIONS),
  supplementSales: count,
  collegeSales: count,
  bestAsmName: z.string().trim().max(200).default(""),
  bestAsmSales: count.default(0),
  bestTsoName: z.string().trim().max(200).default(""),
  bestTsoSales: count.default(0),
});
export type EntryInput = z.infer<typeof entrySchema>;

export const holidaysSchema = z.object({
  add: z.array(isoDate).max(400).default([]),
  remove: z.array(isoDate).max(400).default([]),
  note: z.string().max(200).optional(),
});

export const userCreateSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  name: z.string().trim().min(1).max(100),
  password: z.string().min(8, "Password must be at least 8 characters").max(200),
  role: z.enum(["ADMIN", "EDITOR"]),
});
export const userUpdateSchema = z.object({
  password: z.string().min(8).max(200).optional(),
  role: z.enum(["ADMIN", "EDITOR"]).optional(),
  name: z.string().trim().min(1).max(100).optional(),
});

export const employeeSchema = z.object({
  employeeId: z.string().min(1),
  nameEnglish: z.string(),
  nameBengali: z.string(),
  alias: z.string(),
  role: z.enum(["RSI", "ASM", "AMM", "TSO"]),
  status: z.enum(["Active", "Inactive"]),
  region: z.string(),
  area: z.string(),
  territory: z.string(),
});
export const employeesApplySchema = z.object({ employees: z.array(employeeSchema).max(5000) });
