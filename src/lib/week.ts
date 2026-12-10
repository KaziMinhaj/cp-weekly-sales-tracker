import { REGIONS, type Region } from "./constants";
import { weekDays, weekFriday, weekEndThursday } from "./dates";

export interface EntryLite {
  date: string;
  region: Region | string;
  supplementSales: number;
  collegeSales: number;
  bestAsmName: string;
  bestAsmSales: number;
  bestTsoName: string;
  bestTsoSales: number;
}

export const regionTotal = (e: Pick<EntryLite, "supplementSales" | "collegeSales">) => e.supplementSales + e.collegeSales;

export interface BestOfDay { names: string[]; sales: number }

export interface DayRow {
  date: string;
  isHoliday: boolean;
  isFriday: boolean;
  byRegion: Record<Region, EntryLite | undefined>;
  total: number;
  hasData: boolean;
  bestAsm: BestOfDay | null;
  bestTso: BestOfDay | null;
}

export interface Ranked { name: string; days: number; sales: number }

export interface WeekSummary {
  start: string;
  end: string; // Thursday
  days: DayRow[];
  regionTotals: Record<Region, number>;
  total: number;
  daysEntered: number;
  workingDays: number; // non-holiday days counted up to today
  holidayCount: number;
  dailyAverage: number;
  bestRegion: Region | null;
  regionShare: Record<Region, number>; // fraction 0..1
  topAsm: Ranked | null;
  topTso: Ranked | null;
}

/** Highest sales across entries; ties are all kept. Zero/blank names are ignored. */
export function bestOfDay(entries: EntryLite[], kind: "asm" | "tso"): BestOfDay | null {
  let max = 0;
  let names: string[] = [];
  for (const e of entries) {
    const name = (kind === "asm" ? e.bestAsmName : e.bestTsoName).trim();
    const sales = kind === "asm" ? e.bestAsmSales : e.bestTsoSales;
    if (!name || sales <= 0) continue;
    if (sales > max) { max = sales; names = [name]; }
    else if (sales === max && !names.includes(name)) names.push(name);
  }
  return names.length ? { names, sales: max } : null;
}
export const joinBest = (b: BestOfDay | null) => (b ? b.names.join(" ও ") : "");

/** Person who was best on the most days. Tie-break: more total sales on winning days, then name. */
export function weeklyBest(days: DayRow[], kind: "asm" | "tso"): Ranked | null {
  const map = new Map<string, Ranked>();
  for (const d of days) {
    const b = kind === "asm" ? d.bestAsm : d.bestTso;
    if (!b) continue;
    for (const n of b.names) {
      const r = map.get(n) ?? { name: n, days: 0, sales: 0 };
      r.days += 1;
      r.sales += b.sales;
      map.set(n, r);
    }
  }
  const list = [...map.values()].sort((a, b) => b.days - a.days || b.sales - a.sales || a.name.localeCompare(b.name));
  return list[0] ?? null;
}

export function computeWeek(start: string, entries: EntryLite[], holidays: string[], today: string): WeekSummary {
  const hol = new Set(holidays);
  const friday = weekFriday(start);
  const byDate = new Map<string, EntryLite[]>();
  for (const e of entries) {
    const l = byDate.get(e.date) ?? [];
    l.push(e);
    byDate.set(e.date, l);
  }

  const dates = [...weekDays(start)];
  if ((byDate.get(friday) ?? []).length > 0) dates.push(friday); // Friday only if it has data

  const days: DayRow[] = dates.map((date) => {
    const list = byDate.get(date) ?? [];
    const byRegion = {} as Record<Region, EntryLite | undefined>;
    for (const r of REGIONS) byRegion[r] = list.find((e) => e.region === r);
    const isHoliday = hol.has(date) && list.length === 0;
    return {
      date,
      isHoliday,
      isFriday: date === friday,
      byRegion,
      total: list.reduce((s, e) => s + regionTotal(e), 0),
      hasData: list.length > 0,
      bestAsm: bestOfDay(list, "asm"),
      bestTso: bestOfDay(list, "tso"),
    };
  });

  const regionTotals = Object.fromEntries(REGIONS.map((r) => [r, 0])) as Record<Region, number>;
  for (const d of days) for (const r of REGIONS) { const e = d.byRegion[r]; if (e) regionTotals[r] += regionTotal(e); }
  const total = REGIONS.reduce((s, r) => s + regionTotals[r], 0);

  const daysEntered = days.filter((d) => d.hasData).length;
  const workingDays = days.filter((d) => !d.isHoliday && (d.date < today || d.hasData)).length;
  const holidayCount = days.filter((d) => d.isHoliday).length;

  let bestRegion: Region | null = null;
  for (const r of REGIONS) if (regionTotals[r] > 0 && (bestRegion === null || regionTotals[r] > regionTotals[bestRegion])) bestRegion = r;
  const regionShare = Object.fromEntries(REGIONS.map((r) => [r, total ? regionTotals[r] / total : 0])) as Record<Region, number>;

  return {
    start, end: weekEndThursday(start), days, regionTotals, total, daysEntered, workingDays, holidayCount,
    dailyAverage: daysEntered ? Math.round(total / daysEntered) : 0,
    bestRegion, regionShare,
    topAsm: weeklyBest(days, "asm"),
    topTso: weeklyBest(days, "tso"),
  };
}

/** Per region: dates in the Sat..Thu span that are before today, not holidays, and have no entry. */
export function missingReports(start: string, entries: Pick<EntryLite, "date" | "region">[], holidays: string[], today: string): Record<Region, string[]> {
  const hol = new Set(holidays);
  const have = new Set(entries.map((e) => `${e.date}|${e.region}`));
  const out = {} as Record<Region, string[]>;
  for (const r of REGIONS) {
    out[r] = weekDays(start).filter((d) => d < today && !hol.has(d) && !have.has(`${d}|${r}`));
  }
  return out;
}
export const hasMissing = (m: Record<Region, string[]>) => REGIONS.some((r) => m[r].length > 0);

/** Percent shares rounded to integers (display only). */
export const pct = (frac: number) => Math.round(frac * 100);
