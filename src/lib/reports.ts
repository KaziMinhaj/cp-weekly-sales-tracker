import { REGIONS, REGION_BN, REGION_EN, type Region } from "./constants";
import { dayNameBn, fmtDate, fmtDateBn, fmtSlashBn, toBengaliDigits, weekRangeBn } from "./dates";
import { joinBest, missingReports, pct, regionTotal, type WeekSummary } from "./week";
import type { Emp } from "./names";
import { matchEmployee } from "./names";

export const bn = (n: number) => toBengaliDigits(n.toLocaleString("en-US"));

export function missingMessage(missing: Record<Region, string[]>): string {
  const lines = REGIONS.filter((r) => missing[r].length).map(
    (r) => `* ${REGION_BN[r]} রিজিয়ন: ${missing[r].map(fmtDateBn).join(", ")}`,
  );
  if (!lines.length) return "আসসালামু-আলাইকুম\n\nসকল রিজিওনের দৈনিক রিপোর্ট জমা হয়েছে। ধন্যবাদ।";
  return (
    "আসসালামু-আলাইকুম\n\nনিম্নোক্ত রিজিওনগুলোর দৈনিক রিপোর্ট এখনো জমা হয়নি:\n\n" +
    lines.join("\n") +
    "\n\nসংশ্লিষ্ট দায়িত্বপ্রাপ্তদের অনতিবিলম্বে বকেয়া রিপোর্ট জমা দেওয়ার জন্য অনুরোধ করা হচ্ছে।"
  );
}
export { missingReports };

export function weeklyText(w: WeekSummary): string {
  const L: string[] = [];
  L.push("সাপ্তাহিক সেলস রেজাল্ট");
  L.push(weekRangeBn(w.start, w.end));
  L.push("");
  L.push(`মোট সাপ্তাহিক সেলস: ${bn(w.total)}`);
  L.push("");
  L.push("দিনভিত্তিক সেলস:");
  for (const d of w.days) {
    const label = `${dayNameBn(d.date)} - ${fmtDateBn(d.date)}`;
    if (d.isHoliday) { L.push(`${label}: ছুটি`); continue; }
    const cells = REGIONS.map((r) => `${REGION_BN[r]} ${d.byRegion[r] ? bn(regionTotal(d.byRegion[r]!)) : "-"}`);
    L.push(`${label}: ${cells.join(" | ")} | মোট ${bn(d.total)}`);
  }
  L.push("");
  L.push("দিনের সেরা পারফর্মার:");
  for (const d of w.days) {
    if (d.isHoliday) continue;
    L.push(`${dayNameBn(d.date)} - ${fmtDateBn(d.date)}: এএসএম: ${bestCell(d.bestAsm) || "-"}, টিএসও: ${bestCell(d.bestTso) || "-"}`);
  }
  L.push("");
  L.push("রিজিওন ভিত্তিক ফলাফল:");
  for (const r of REGIONS) L.push(`${REGION_BN[r]}: ${bn(w.regionTotals[r])} (${toBengaliDigits(pct(w.regionShare[r]))}%)`);
  L.push("");
  L.push(`সেরা টিএসও: ${w.topTso?.name ?? "-"}, সেরা এএসএম: ${w.topAsm?.name ?? "-"}, সেরা রিজিওন: ${w.bestRegion ? REGION_BN[w.bestRegion] : "-"}`);
  return L.join("\n");
}

export const bestCell = (b: { names: string[]; sales: number } | null) =>
  b ? `${b.names.join(" ও ")} (${toBengaliDigits(b.sales)})` : "";

const csvCell = (v: string | number) => {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Holiday rows are excluded. UTF-8 BOM so Excel shows Bengali correctly. */
export function weeklyCsv(w: WeekSummary): string {
  const rows: (string | number)[][] = [["Date", "Day", ...REGIONS.map((r) => REGION_EN[r]), "Total", "Best ASM", "Best TSO"]];
  for (const d of w.days) {
    if (d.isHoliday) continue;
    rows.push([
      fmtDate(d.date), dayNameBn(d.date),
      ...REGIONS.map((r) => (d.byRegion[r] ? regionTotal(d.byRegion[r]!) : "")),
      d.total, joinBest(d.bestAsm), joinBest(d.bestTso),
    ]);
  }
  rows.push(["Total", "", ...REGIONS.map((r) => w.regionTotals[r]), w.total, w.topAsm?.name ?? "", w.topTso?.name ?? ""]);
  return "\uFEFF" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

export interface WinnersFields { tso: string; territory: string; asm: string; area: string; region: string }

const jonab = (n: string) => {
  const t = n.trim();
  if (!t) return t;
  return /^জনাব(\s|$)/.test(t) ? t : `জনাব ${t}`;
};

export function winnersMessage(start: string, end: string, f: WinnersFields): string {
  return [
    `${fmtSlashBn(start)} থেকে ${fmtSlashBn(end)} তারিখের সাপ্তাহিক সেরা পারফর্মারস 🏆`,
    "",
    `সেরা টিএসও: ${jonab(f.tso)}`,
    `টেরিটোরি: ${f.territory}`,
    "",
    `সেরা এরিয়া ম্যানেজার: ${jonab(f.asm)}`,
    `এরিয়া: ${f.area}`,
    "",
    `সেরা রিজিওন: ${f.region}`,
    "",
    "সবাইকে ক্যাপটেন পাবলিশার্সের পক্ষ থেকে শুভেচ্ছা।",
  ].join("\n");
}

export function defaultWinners(w: WeekSummary, emps: Emp[]): WinnersFields {
  const find = (name?: string) => {
    if (!name) return undefined;
    const m = matchEmployee(name, emps);
    return m.status === "matched" ? m.employee : undefined;
  };
  const tso = find(w.topTso?.name);
  const asm = find(w.topAsm?.name);
  return {
    tso: w.topTso?.name ?? "",
    territory: tso?.territory ?? "",
    asm: w.topAsm?.name ?? "",
    area: asm?.area ?? "",
    region: w.bestRegion ? REGION_BN[w.bestRegion] : "",
  };
}
