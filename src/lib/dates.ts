import { DAY_BN, MONTH_BN, TIMEZONE } from "./constants";

/** All dates are plain "YYYY-MM-DD" strings (Asia/Dhaka calendar days). Arithmetic is done in UTC on date-only values, so it never drifts. */

export function toBengaliDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]);
}
export function toAsciiDigits(input: string): string {
  return input.replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d)));
}

export function isIsoDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + "T00:00:00Z");
  return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

function parts(iso: string): [number, number, number] {
  const [y, m, d] = iso.split("-").map(Number);
  return [y, m, d];
}
function utc(iso: string): Date {
  const [y, m, d] = parts(iso);
  return new Date(Date.UTC(y, m - 1, d));
}
function fromUtc(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function addDays(iso: string, n: number): string {
  const d = utc(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return fromUtc(d);
}

/** Current calendar date in Asia/Dhaka. `now` is injectable for tests. */
export function todayDhaka(now: Date = new Date()): string {
  const f = new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit" });
  return f.format(now); // en-CA => YYYY-MM-DD
}
export function yesterdayDhaka(now: Date = new Date()): string {
  return addDays(todayDhaka(now), -1);
}

/** 0=Sunday ... 6=Saturday */
export function dayOfWeek(iso: string): number {
  return utc(iso).getUTCDay();
}

/** Week starts on Saturday. Returns the Saturday on or before `iso`. */
export function weekStart(iso: string): string {
  const dow = dayOfWeek(iso);
  const back = (dow + 1) % 7; // Sat->0, Sun->1, ... Fri->6
  return addDays(iso, -back);
}

/** Saturday..Thursday (6 days). Friday is `weekFriday`. */
export function weekDays(start: string): string[] {
  return Array.from({ length: 6 }, (_, i) => addDays(start, i));
}
export function weekFriday(start: string): string {
  return addDays(start, 6);
}
export function weekEndThursday(start: string): string {
  return addDays(start, 5);
}

/** DD/MM/YYYY (the display format used everywhere in the app) */
export function fmtDate(iso: string): string {
  const [y, m, d] = parts(iso);
  return `${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}/${String(y).padStart(4, "0")}`;
}
/** DD-MM-YYYY, safe inside file names */
export function fmtFile(iso: string): string {
  return fmtDate(iso).replace(/\//g, "-");
}
/** Parses "DD/MM/YYYY" (also . or -) typed by a person; null if incomplete or invalid. */
export function parseDisplay(s: string): string | null {
  const m = toAsciiDigits(s.trim()).match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/);
  return m ? parseDMY(+m[1], +m[2], +m[3]) : null;
}
export function fmtDateBn(iso: string): string {
  return toBengaliDigits(fmtDate(iso));
}
/** DD/MM/YYYY in Bengali digits */
export function fmtSlashBn(iso: string): string {
  return fmtDateBn(iso);
}
export function dayNameBn(iso: string): string {
  return DAY_BN[dayOfWeek(iso)];
}
/** e.g. ৩১ অক্টোবর ২০২৬ */
export function longDateBn(iso: string): string {
  const [y, m, d] = parts(iso);
  return `${toBengaliDigits(d)} ${MONTH_BN[m - 1]} ${toBengaliDigits(y)}`;
}
/** ৩১ অক্টোবর – ০৫ নভেম্বর ২০২৬ (adapts if months/years differ) */
export function weekRangeBn(start: string, end: string): string {
  const [y1, m1, d1] = parts(start);
  const [y2, m2, d2] = parts(end);
  const dd = (n: number) => toBengaliDigits(String(n).padStart(2, "0"));
  const left =
    y1 !== y2 ? `${dd(d1)} ${MONTH_BN[m1 - 1]} ${toBengaliDigits(y1)}` : `${dd(d1)} ${MONTH_BN[m1 - 1]}`;
  return `${left} – ${dd(d2)} ${MONTH_BN[m2 - 1]} ${toBengaliDigits(y2)}`;
}
export function weekLabel(start: string, end = weekEndThursday(start)): string {
  return `${fmtDate(start)} – ${fmtDate(end)}`;
}

export function parseDMY(d: number, m: number, y: number): string | null {
  const year = y < 100 ? 2000 + y : y;
  const iso = `${String(year).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  return isIsoDate(iso) ? iso : null;
}
