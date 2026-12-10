import ExcelJS from "exceljs";
import { Readable } from "stream";
import type { Emp } from "./names";

export interface ImportPreview {
  employees: Emp[];
  read: number;
  added: Emp[];
  removed: Emp[];
  changed: { before: Emp; after: Emp }[];
  warnings: {
    noBengali: Emp[];
    duplicateBengali: { name: string; people: Emp[] }[];
    tsoNoTerritory: number;
    asmNoArea: number;
  };
}

const norm = (s: unknown) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");

const HEADERS: Record<string, string[]> = {
  employeeId: ["employeeid", "empid", "id"],
  nameEnglish: ["nameenglish", "employeename", "name", "englishname"],
  nameBengali: ["bengaliname", "namebengali", "banglaname"],
  alias: ["otherspellingsusedinreports", "otherspellings", "alias", "aliases"],
  role: ["role", "roles", "designation"],
  status: ["status"],
  assignedArea: ["assignedarea"],
  region: ["region"],
  area: ["area"],
  territory: ["territory"],
};

function cellText(v: ExcelJS.CellValue): string {
  if (v == null) return "";
  if (typeof v === "object") {
    const o = v as unknown as { text?: string; richText?: { text: string }[]; result?: unknown };
    if (o.richText) return o.richText.map((r) => r.text).join("").trim();
    if (o.text !== undefined) return String(o.text).trim();
    if (o.result !== undefined) return String(o.result).trim();
    if (v instanceof Date) return v.toISOString();
  }
  return String(v).trim();
}

const REGION_WORDS: [string, RegExp][] = [["CENTRAL", /central/i], ["EAST", /\beast\b/i], ["NORTH", /north/i], ["SOUTH", /south/i]];

/** "Name (Place)" -> "Place"; drops the person's own name and national-level labels. */
export function placeOf(raw: string, name: string): string {
  const t = raw.trim();
  if (!t) return "";
  const m = t.match(/\(([^)]*)\)\s*$/);
  const p = (m ? m[1] : t).replace(/\s+/g, " ").trim();
  if (!m && norm(p) === norm(name)) return "";
  if (/^(bangladesh|national)$/i.test(p)) return "";
  return p;
}
/** Region code found in a place text, plus the place with that word removed ("Central Savar" -> Savar). */
export function splitRegion(place: string): { region: string; rest: string } {
  for (const [code, re] of REGION_WORDS) if (re.test(place)) return { region: code, rest: place.replace(re, "").replace(/\s+/g, " ").trim() };
  return { region: "", rest: place };
}

/** Keeps Bengali names, spellings and region typed in this app when the new sheet has none for the same Employee ID. */
export function keepLocalFields(next: Emp[], current: Emp[]): Emp[] {
  const cur = new Map(current.map((c) => [c.employeeId, c]));
  return next.map((n) => {
    const c = cur.get(n.employeeId);
    if (!c) return n;
    return { ...n, nameBengali: n.nameBengali || c.nameBengali, alias: n.alias || c.alias, region: n.region || c.region };
  });
}

export function mapRole(raw: string): string | null {
  const r = raw.trim().toUpperCase();
  if (!r) return null;
  if (r.includes("ADMIN")) return null;
  if (r.includes("TSO") || r.includes("RTRSI")) return "TSO";
  if (/\bRSI\b/.test(r) || r === "RSI") return "RSI";
  if (/\bAMM\b/.test(r) || r === "AMM") return "AMM";
  if (/\bASM\b/.test(r) || r === "ASM") return "ASM";
  if (r.includes("RSI")) return "RSI";
  if (r.includes("AMM")) return "AMM";
  if (r.includes("ASM")) return "ASM";
  return null;
}

/** Turns a table (array of rows) into employees. Skips Admin/Sub Admin and rows without a role. */
export function rowsToEmployees(rows: unknown[][]): Emp[] {
  if (!rows.length) return [];
  const headerIdx = rows.findIndex((r) => r.some((c) => norm(c) === "role" || norm(c) === "roles"));
  const header = (rows[Math.max(headerIdx, 0)] ?? []).map(norm);
  const col: Record<string, number> = {};
  for (const [key, names] of Object.entries(HEADERS)) {
    const i = header.findIndex((h) => names.includes(h));
    if (i >= 0) col[key] = i;
  }
  const get = (r: unknown[], k: string) => (col[k] === undefined ? "" : String(r[col[k]] ?? "").trim());
  const out: Emp[] = [];
  const seen = new Set<string>();
  for (const r of rows.slice(Math.max(headerIdx, 0) + 1)) {
    const roleRaw = get(r, "role");
    if (/admin/i.test(roleRaw)) continue;
    const role = mapRole(roleRaw);
    if (!role) continue;
    const nameEnglish = get(r, "nameEnglish");
    const employeeId = get(r, "employeeId") || nameEnglish;
    if (!employeeId || seen.has(employeeId)) continue;
    seen.add(employeeId);
    const place = placeOf(get(r, "assignedArea"), nameEnglish);
    const sp = splitRegion(place);
    const regionRaw = get(r, "region").toUpperCase();
    const region = REGION_WORDS.find(([, re]) => re.test(regionRaw))?.[0] ?? (regionRaw || sp.region);
    const isTso = role === "TSO";
    const area = get(r, "area") || (isTso ? "" : sp.rest);
    const territory = get(r, "territory") || (isTso ? place : "");
    out.push({
      employeeId, nameEnglish, nameBengali: get(r, "nameBengali"), alias: get(r, "alias"),
      role, status: /^inactive$/i.test(get(r, "status")) ? "Inactive" : "Active",
      region, area, territory,
    });
  }
  return out;
}

export async function parseEmployeeFile(buf: Buffer, filename: string): Promise<Emp[]> {
  const wb = new ExcelJS.Workbook();
  if (/\.csv$/i.test(filename)) await wb.csv.read(Readable.from([buf]));
  else await wb.xlsx.load(buf as unknown as ArrayBuffer);
  const ws = wb.getWorksheet("Employees") ?? wb.worksheets[0];
  if (!ws) return [];
  const rows: unknown[][] = [];
  ws.eachRow({ includeEmpty: false }, (row) => {
    const vals = row.values as ExcelJS.CellValue[];
    rows.push(vals.slice(1).map(cellText));
  });
  return rowsToEmployees(rows);
}

const sig = (e: Emp) => [e.nameEnglish, e.nameBengali, e.alias, e.role, e.status, e.region, e.area, e.territory].join("¦");

export function buildPreview(next: Emp[], current: Emp[]): ImportPreview {
  const cur = new Map(current.map((e) => [e.employeeId, e]));
  const nxt = new Map(next.map((e) => [e.employeeId, e]));
  const added = next.filter((e) => !cur.has(e.employeeId));
  const removed = current.filter((e) => !nxt.has(e.employeeId));
  const changed = next.filter((e) => cur.has(e.employeeId) && sig(cur.get(e.employeeId)!) !== sig(e)).map((e) => ({ before: cur.get(e.employeeId)!, after: e }));
  const active = next.filter((e) => e.status === "Active");
  const noBengali = active.filter((e) => !e.nameBengali);
  const byBn = new Map<string, Emp[]>();
  for (const e of next) if (e.nameBengali) byBn.set(e.nameBengali, [...(byBn.get(e.nameBengali) ?? []), e]);
  const duplicateBengali = [...byBn.entries()].filter(([, l]) => l.length > 1).map(([name, people]) => ({ name, people }));
  return {
    employees: next, read: next.length, added, removed, changed,
    warnings: {
      noBengali, duplicateBengali,
      tsoNoTerritory: next.filter((e) => e.role === "TSO" && !e.territory).length,
      asmNoArea: next.filter((e) => (e.role === "ASM" || e.role === "RSI") && !e.area).length,
    },
  };
}
