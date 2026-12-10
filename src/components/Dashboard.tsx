"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useToast } from "./Providers";
import EntryModal from "./EntryModal";
import HolidayModal from "./HolidayModal";
import { WeeklyResultDialog, WinnersDialog } from "./ExportDialogs";
import { RegionShare, StackedBars } from "./Charts";
import { api, copyText, downloadBlob } from "@/lib/client";
import { REGIONS, REGION_EN, type Region } from "@/lib/constants";
import { addDays, dayNameBn, fmtDate, fmtFile, todayDhaka, weekLabel, weekStart } from "@/lib/dates";
import { computeWeek, hasMissing, joinBest, missingReports, regionTotal, type EntryLite } from "@/lib/week";
import { missingMessage, weeklyCsv, weeklyText } from "@/lib/reports";
import type { Emp } from "@/lib/names";

interface WeekData { start: string; entries: EntryLite[]; holidays: string[] }
type ModalState =
  | { kind: "entry"; date: string; region: Region | null }
  | { kind: "holiday" }
  | { kind: "result" }
  | { kind: "winners" }
  | null;

export default function Dashboard() {
  const toast = useToast();
  const today = todayDhaka();
  const [start, setStart] = useState(weekStart(today));
  const [view, setView] = useState<WeekData | null>(null);
  const [cur, setCur] = useState<WeekData | null>(null);
  const [emps, setEmps] = useState<Emp[]>([]);
  const [modal, setModal] = useState<ModalState>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const curStart = weekStart(todayDhaka());
      const [v, c] = await Promise.all([
        api<WeekData>(`/api/week?start=${start}`),
        start === curStart ? null : api<WeekData>(`/api/week?start=${curStart}`),
      ]);
      setView(v);
      setCur(c ?? v);
    } catch (e) { toast((e as Error).message, "err"); } finally { setLoading(false); }
  }, [start, toast]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { api<{ employees: Emp[] }>("/api/employees").then((r) => setEmps(r.employees)).catch(() => {}); }, []);

  const w = useMemo(() => (view ? computeWeek(view.start, view.entries, view.holidays, today) : null), [view, today]);
  const missing = useMemo(() => (view ? missingReports(view.start, view.entries, view.holidays, today) : null), [view, today]);
  const isCurrent = start === weekStart(today);
  const todayEntry = (r: Region) => cur?.entries.find((e) => e.date === today && e.region === r);

  const counts = useMemo(() => {
    const c = (role: string) => emps.filter((e) => e.role === role).length;
    return { total: emps.length, rsi: c("RSI"), asm: c("ASM"), amm: c("AMM"), tso: c("TSO") };
  }, [emps]);

  const openEntry = (date: string, region: Region | null) => setModal({ kind: "entry", date, region });
  const close = useCallback(() => setModal(null), []);

  async function doCopy(text: string, okMsg: string) {
    toast((await copyText(text)) ? okMsg : "Copy failed", "ok");
  }

  return (
    <main className="mx-auto max-w-6xl space-y-4 p-3 sm:p-4">
      {/* week navigation */}
      <div className="flex items-center justify-between gap-2">
        <button className="btn" onClick={() => setStart(addDays(start, -7))}>← Prev week</button>
        <div className="text-center text-sm font-semibold sm:text-base">
          {isCurrent ? "Current week:" : "Week:"} {weekLabel(start)}
          {!isCurrent && <button className="ml-2 text-xs font-normal text-brand underline" onClick={() => setStart(weekStart(today))}>this week</button>}
        </div>
        <button className="btn" onClick={() => setStart(addDays(start, 7))}>Next week →</button>
      </div>

      {/* entry card */}
      <section className="card space-y-3">
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-primary" onClick={() => openEntry(today, null)}>+ Add Daily Entry</button>
          <button className="btn" onClick={() => openEntry(addDays(today, -1), null)}>Add Yesterday&apos;s Report</button>
          <button className="btn" onClick={() => setModal({ kind: "holiday" })}>🏖 Add Holiday</button>
        </div>
        <div className="flex flex-wrap gap-2">
          {REGIONS.map((r) => {
            const e = todayEntry(r);
            return (
              <button key={r} className="chip" onClick={() => openEntry(today, r)}>
                <span className={e ? "text-emerald-600" : "text-slate-400"}>{e ? "✓" : "○"}</span> {REGION_EN[r]}
                {e && <span className="font-bold">{regionTotal(e)}</span>}
              </button>
            );
          })}
        </div>
        {missing && (
          <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
            <div className="mb-1 text-sm font-semibold">Missing reports: (Week: {weekLabel(start)})</div>
            {hasMissing(missing) ? (
              <>
                <ul className="mb-2 space-y-0.5 text-sm">
                  {REGIONS.filter((r) => missing[r].length).map((r) => (
                    <li key={r}><strong>{REGION_EN[r]}:</strong> {missing[r].map(fmtDate).join(", ")}</li>
                  ))}
                </ul>
                <button className="btn" onClick={() => doCopy(missingMessage(missing), "Missing report message copied")}>Copy missing report</button>
              </>
            ) : <p className="text-sm text-emerald-700 dark:text-emerald-400">✓ No missing reports</p>}
          </div>
        )}
      </section>

      {loading && <p className="text-sm text-slate-500">Loading…</p>}

      {w && (
        <>
          {/* KPIs */}
          <section className="grid grid-cols-2 gap-3 lg:grid-cols-6">
            <Kpi label="Weekly total" value={w.total.toLocaleString()} />
            <Kpi label="Days entered" value={`${w.daysEntered} / ${w.workingDays}${w.holidayCount ? ` (+${w.holidayCount} holiday)` : ""}`} />
            <Kpi label="Daily average" value={w.dailyAverage.toLocaleString()} />
            <Kpi label="Best region" value={w.bestRegion ? REGION_EN[w.bestRegion] : "–"} />
            <Kpi label="Top ASM" value={w.topAsm?.name ?? "–"} sub={w.topAsm ? `${w.topAsm.days} day(s)` : undefined} />
            <Kpi label="Top TSO" value={w.topTso?.name ?? "–"} sub={w.topTso ? `${w.topTso.days} day(s)` : undefined} />
          </section>

          {/* daily table */}
          <section className="card !p-0 overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="th">Day</th>
                  {REGIONS.map((r) => <th key={r} className="th text-right">{REGION_EN[r]}</th>)}
                  <th className="th text-right">Total</th><th className="th">Best ASM</th><th className="th">Best TSO</th>
                </tr>
              </thead>
              <tbody>
                {w.days.map((d) => {
                  const firstOpen = REGIONS.find((r) => !d.byRegion[r]) ?? null;
                  const dayLabel = (
                    <>
                      <div className="font-medium">{dayNameBn(d.date)}</div>
                      <div className="text-xs text-slate-500">{fmtDate(d.date)}</div>
                    </>
                  );
                  if (d.isHoliday) {
                    return (
                      <tr key={d.date} className="cursor-pointer border-b border-slate-100 bg-amber-50/60 hover:bg-amber-100/60 dark:border-slate-800 dark:bg-amber-950/30" onClick={() => openEntry(d.date, null)}>
                        <td className="td">{dayLabel}</td>
                        <td className="td text-center font-medium" colSpan={7}>🏖 Holiday</td>
                      </tr>
                    );
                  }
                  return (
                    <tr key={d.date} className="border-b border-slate-100 dark:border-slate-800">
                      <td className="td cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800" onClick={() => openEntry(d.date, firstOpen)}>{dayLabel}</td>
                      {REGIONS.map((r) => (
                        <td key={r} className="td cursor-pointer text-right tabular-nums hover:bg-brand-light dark:hover:bg-slate-800" onClick={() => openEntry(d.date, r)}>
                          {d.byRegion[r] ? regionTotal(d.byRegion[r]!) : <span className="text-slate-300">–</span>}
                        </td>
                      ))}
                      <td className="td text-right font-semibold tabular-nums">{d.total || "–"}</td>
                      <td className="td">{d.bestAsm ? <>{joinBest(d.bestAsm)} <span className="text-slate-500">({d.bestAsm.sales})</span></> : "–"}</td>
                      <td className="td">{d.bestTso ? <>{joinBest(d.bestTso)} <span className="text-slate-500">({d.bestTso.sales})</span></> : "–"}</td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-slate-100 font-bold dark:bg-slate-800">
                  <td className="td">Total</td>
                  {REGIONS.map((r) => <td key={r} className="td text-right tabular-nums">{w.regionTotals[r]}</td>)}
                  <td className="td text-right tabular-nums">{w.total}</td><td className="td" /><td className="td" />
                </tr>
              </tfoot>
            </table>
          </section>

          {/* charts */}
          <section className="grid gap-4 md:grid-cols-2">
            <div className="card"><h3 className="mb-2 text-sm font-semibold">Daily sales by region</h3><StackedBars w={w} /></div>
            <div className="card"><h3 className="mb-3 text-sm font-semibold">Region share</h3><RegionShare w={w} /></div>
          </section>

          {/* exports */}
          <section className="card flex flex-wrap items-center gap-2">
            <button className="btn btn-primary" onClick={() => setModal({ kind: "result" })}>⬇ Download Weekly Result</button>
            <button className="btn" onClick={() => setModal({ kind: "winners" })}>🏆 Copy winners message</button>
            <button className="btn" onClick={() => doCopy(weeklyText(w), "Weekly report copied")}>Copy weekly report (বাংলা)</button>
            <button className="btn" onClick={() => downloadBlob(weeklyCsv(w), `Weekly_Sales_${fmtFile(w.start)}_to_${fmtFile(w.end)}.csv`, "text/csv;charset=utf-8")}>Download CSV</button>
            <span className="ml-auto text-xs text-slate-500">
              {counts.total} employees loaded · {counts.rsi} RSI · {counts.asm} ASM{counts.amm ? ` · ${counts.amm} AMM` : ""} · {counts.tso} TSO
            </span>
          </section>
        </>
      )}

      {modal?.kind === "entry" && <EntryModal initialDate={modal.date} initialRegion={modal.region} emps={emps} onClose={close} onChanged={load} />}
      {modal?.kind === "holiday" && <HolidayModal initialDate={today} onClose={close} onChanged={load} />}
      {modal?.kind === "result" && <WeeklyResultDialog viewed={start} onClose={close} />}
      {modal?.kind === "winners" && <WinnersDialog viewed={start} emps={emps} onClose={close} />}
    </main>
  );
}

function Kpi({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="card !p-3">
      <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</div>
      <div className="mt-1 break-words text-lg font-bold leading-tight">{value}</div>
      {sub && <div className="text-xs text-slate-500">{sub}</div>}
    </div>
  );
}
