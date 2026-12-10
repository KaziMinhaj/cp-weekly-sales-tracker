"use client";
import { useEffect, useMemo, useState } from "react";
import Modal from "./Modal";
import { useToast } from "./Providers";
import { api, copyText } from "@/lib/client";
import { fmtDate, todayDhaka, weekEndThursday } from "@/lib/dates";
import { computeWeek, hasMissing, missingReports, type EntryLite } from "@/lib/week";
import { defaultWinners, winnersMessage, type WinnersFields } from "@/lib/reports";
import type { Emp } from "@/lib/names";

interface WeekData { start: string; entries: EntryLite[]; holidays: string[] }
const opt = (s: string) => `${fmtDate(s)} – ${fmtDate(weekEndThursday(s))}`;

function useWeekPicker(viewed: string) {
  const [weeks, setWeeks] = useState<string[]>([viewed]);
  const [start, setStart] = useState(viewed);
  const [data, setData] = useState<WeekData | null>(null);
  useEffect(() => {
    api<{ weeks: string[] }>("/api/weeks").then((r) => setWeeks([...new Set([viewed, ...r.weeks])].sort().reverse())).catch(() => {});
  }, [viewed]);
  useEffect(() => {
    setData(null);
    api<WeekData>(`/api/week?start=${start}`).then(setData).catch(() => {});
  }, [start]);
  const today = todayDhaka();
  const summary = useMemo(() => (data ? computeWeek(data.start, data.entries, data.holidays, today) : null), [data, today]);
  const missing = useMemo(() => (data ? missingReports(data.start, data.entries, data.holidays, today) : null), [data, today]);
  return { weeks, start, setStart, summary, missing };
}

function WeekSelect({ weeks, value, onChange }: { weeks: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label className="label" htmlFor="week-select">Week</label>
      <select id="week-select" className="input" value={value} onChange={(e) => onChange(e.target.value)}>
        {weeks.map((w) => <option key={w} value={w}>{opt(w)}</option>)}
      </select>
    </div>
  );
}

export function WeeklyResultDialog({ viewed, onClose }: { viewed: string; onClose: () => void }) {
  const toast = useToast();
  const { weeks, start, setStart, summary, missing } = useWeekPicker(viewed);
  return (
    <Modal title="Download Weekly Result" onClose={onClose}>
      <div className="space-y-4">
        <WeekSelect weeks={weeks} value={start} onChange={setStart} />
        {summary && <p className="text-sm">Total sales: <strong className="text-lg">{summary.total.toLocaleString()}</strong></p>}
        {missing && hasMissing(missing) && <p className="rounded-lg bg-amber-50 p-2 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200">⚠ Some daily reports are missing for this week. The result may be incomplete.</p>}
        <div className="flex gap-2">
          <a className="btn btn-primary" href={`/api/export/docx?start=${start}`} download onClick={() => { toast("Preparing Word file…"); setTimeout(onClose, 600); }}>⬇ Download .docx</a>
          <button className="btn btn-ghost ml-auto" onClick={onClose}>Close</button>
        </div>
      </div>
    </Modal>
  );
}

export function WinnersDialog({ viewed, emps, onClose }: { viewed: string; emps: Emp[]; onClose: () => void }) {
  const toast = useToast();
  const { weeks, start, setStart, summary } = useWeekPicker(viewed);
  const [f, setF] = useState<WinnersFields>({ tso: "", territory: "", asm: "", area: "", region: "" });
  useEffect(() => { if (summary) setF(defaultWinners(summary, emps)); }, [summary, emps]);
  const msg = winnersMessage(start, weekEndThursday(start), f);
  const field = (k: keyof WinnersFields, label: string) => (
    <div key={k}>
      <label className="label" htmlFor={`w-${k}`}>{label}</label>
      <input id={`w-${k}`} className="input" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
    </div>
  );
  return (
    <Modal title="Copy winners message" onClose={onClose}>
      <div className="space-y-4">
        <WeekSelect weeks={weeks} value={start} onChange={setStart} />
        <div className="grid gap-3 sm:grid-cols-2">
          {field("tso", "Best TSO")}{field("territory", "Territory")}{field("asm", "Best ASM")}{field("area", "Area")}{field("region", "Best Region")}
        </div>
        <div>
          <span className="label">Preview</span>
          <pre className="whitespace-pre-wrap rounded-lg bg-slate-100 p-3 text-sm dark:bg-slate-800">{msg}</pre>
        </div>
        <div className="flex gap-2">
          <button className="btn btn-primary" onClick={async () => { const ok = await copyText(msg); toast(ok ? "Winners message copied" : "Copy failed", ok ? "ok" : "err"); }}>Copy</button>
          <button className="btn btn-ghost ml-auto" onClick={onClose}>Close</button>
        </div>
      </div>
    </Modal>
  );
}
