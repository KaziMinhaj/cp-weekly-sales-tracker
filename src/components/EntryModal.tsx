"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Modal from "./Modal";
import PersonSelect from "./PersonSelect";
import { useToast } from "./Providers";
import { api } from "@/lib/client";
import { REGIONS, REGION_EN, REGION_BN, type Region } from "@/lib/constants";
import { fmtDate, todayDhaka, weekStart, yesterdayDhaka } from "@/lib/dates";
import { parseMessage } from "@/lib/parser";
import { resolveName, type Emp } from "@/lib/names";
import type { EntryLite } from "@/lib/week";

interface Fields { sup: string; col: string; asmName: string; asmSales: string; tsoName: string; tsoSales: string }
const EMPTY: Fields = { sup: "", col: "", asmName: "", asmSales: "", tsoName: "", tsoSales: "" };
const fromEntry = (e: EntryLite): Fields => ({
  sup: String(e.supplementSales), col: String(e.collegeSales), asmName: e.bestAsmName, asmSales: e.bestAsmSales ? String(e.bestAsmSales) : "",
  tsoName: e.bestTsoName, tsoSales: e.bestTsoSales ? String(e.bestTsoSales) : "",
});
const isCount = (s: string) => /^\d+$/.test(s.trim());

interface WeekData { start: string; entries: EntryLite[]; holidays: string[] }

export default function EntryModal({ initialDate, initialRegion, emps, onClose, onChanged }: {
  initialDate: string; initialRegion: Region | null; emps: Emp[]; onClose: () => void; onChanged: () => void;
}) {
  const toast = useToast();
  const [tab, setTab] = useState<"paste" | "manual">("paste");
  const [date, setDate] = useState(initialDate);
  const [region, setRegion] = useState<Region | null>(initialRegion);
  const [text, setText] = useState("");
  const [f, setF] = useState<Fields>(EMPTY);
  const [read, setRead] = useState<{ found: string[]; notFound: string[]; total: number | null } | null>(null);
  const [week, setWeek] = useState<WeekData | null>(null);
  const [busy, setBusy] = useState(false);
  const lastSlot = useRef("");
  const suppress = useRef(false);

  const loadWeek = useCallback(async (d: string) => {
    const w = await api<WeekData>(`/api/week?start=${weekStart(d)}`);
    setWeek(w);
    return w;
  }, []);
  useEffect(() => { loadWeek(date).catch((e) => toast(e.message, "err")); }, [date, loadWeek, toast]);

  const existing = (r: Region | null) => (r && week && week.start === weekStart(date) ? week.entries.find((e) => e.date === date && e.region === r) : undefined);
  const isHoliday = !!week && week.start === weekStart(date) && week.holidays.includes(date) && !week.entries.some((e) => e.date === date);
  const current = existing(region);

  // Load the saved entry into the form when the date/region slot changes (but not right after a paste).
  useEffect(() => {
    if (!week || week.start !== weekStart(date)) return;
    const key = `${date}|${region}`;
    if (lastSlot.current === key) return;
    lastSlot.current = key;
    if (suppress.current) { suppress.current = false; return; }
    const ex = region ? week.entries.find((e) => e.date === date && e.region === region) : undefined;
    setF(ex ? fromEntry(ex) : EMPTY);
    setRead(null);
  }, [week, date, region]);

  const sum = (isCount(f.sup) ? +f.sup : 0) + (isCount(f.col) ? +f.col : 0);

  function onPaste(v: string) {
    setText(v);
    if (!v.trim()) return;
    const p = parseMessage(v);
    const nd = p.date ?? date;
    const nr = p.region ?? region;
    if (`${nd}|${nr}` !== `${date}|${region}`) suppress.current = true;
    if (p.date) setDate(p.date);
    if (p.region) setRegion(p.region);
    setF({
      sup: p.supplement !== null ? String(p.supplement) : "",
      col: p.college !== null ? String(p.college) : "",
      asmName: p.asmName ? resolveName(p.asmName, emps).name : "",
      asmSales: p.asmSales !== null ? String(p.asmSales) : "",
      tsoName: p.tsoName ? resolveName(p.tsoName, emps).name : "",
      tsoSales: p.tsoSales !== null ? String(p.tsoSales) : "",
    });
    setRead({ found: p.found, notFound: p.notFound, total: p.reportedTotal });
  }

  // Picking a person for a name that was not recognised teaches the app that spelling.
  async function learn(e: Emp, typed: string) {
    const t = typed.trim();
    if (!t || resolveName(t, emps).matched) return;
    try { await api("/api/employees/alias", { method: "POST", body: JSON.stringify({ employeeId: e.employeeId, alias: t }) }); toast(`Remembered "${t}" as ${e.nameEnglish}`); } catch { /* not critical */ }
  }

  const clear = () => { setText(""); setF(EMPTY); setRead(null); };
  const set = (k: keyof Fields) => (v: string) => setF((x) => ({ ...x, [k]: v }));

  const mismatch = read?.total != null && isCount(f.sup) && isCount(f.col) && read.total !== sum;

  async function save() {
    if (!region) return toast("Select a region", "err");
    if (!isCount(f.sup) || !isCount(f.col)) return toast("Supplement and college sales must be whole numbers (0 or more)", "err");
    for (const k of ["asmSales", "tsoSales"] as const) if (f[k].trim() && !isCount(f[k])) return toast("Sales must be whole numbers (0 or more)", "err");
    setBusy(true);
    try {
      await api("/api/entries", {
        method: "POST",
        body: JSON.stringify({
          date, region, supplementSales: +f.sup, collegeSales: +f.col,
          bestAsmName: f.asmName, bestAsmSales: f.asmSales.trim() ? +f.asmSales : 0,
          bestTsoName: f.tsoName, bestTsoSales: f.tsoSales.trim() ? +f.tsoSales : 0,
        }),
      });
      toast(`Saved ${REGION_EN[region]} · ${fmtDate(date)}`);
      onChanged();
      const w = await loadWeek(date);
      const done = new Set(w.entries.filter((e) => e.date === date).map((e) => e.region));
      const order = [...REGIONS.slice(REGIONS.indexOf(region) + 1), ...REGIONS.slice(0, REGIONS.indexOf(region))];
      const next = order.find((r) => !done.has(r));
      if (!next) { toast("All 4 regions are done for this date"); onClose(); return; }
      lastSlot.current = `${date}|${next}`;
      setRegion(next);
      clear();
    } catch (e) {
      toast((e as Error).message, "err");
    } finally { setBusy(false); }
  }

  async function del() {
    if (!region || !current) return;
    if (!confirm(`Delete ${REGION_EN[region]} entry for ${fmtDate(date)}? This cannot be undone.`)) return;
    try {
      await api(`/api/entries?date=${date}&region=${region}`, { method: "DELETE" });
      toast("Entry deleted");
      onChanged();
      await loadWeek(date);
      clear();
    } catch (e) { toast((e as Error).message, "err"); }
  }

  async function markHoliday() {
    if (week?.entries.some((e) => e.date === date)) return toast("This date already has entries. Delete them first.", "err");
    try {
      await api("/api/holidays", { method: "POST", body: JSON.stringify({ add: [date], remove: [] }) });
      toast(`${fmtDate(date)} marked as holiday`);
      onChanged();
      onClose();
    } catch (e) { toast((e as Error).message, "err"); }
  }

  return (
    <Modal title="Add Daily Entry" onClose={onClose}>
      <div className="space-y-4">
        <div>
          <label className="label" htmlFor="entry-date">Date</label>
          <div className="flex flex-wrap items-center gap-2">
            <input id="entry-date" type="date" className="input !w-auto" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
            <button type="button" className="btn" onClick={() => setDate(todayDhaka())}>Today</button>
            <button type="button" className="btn" onClick={() => setDate(yesterdayDhaka())}>Yesterday</button>
            <span className="text-sm text-slate-500">{fmtDate(date)}</span>
          </div>
        </div>

        <div>
          <span className="label">Region</span>
          <div className="flex flex-wrap gap-2">
            {REGIONS.map((r) => {
              const has = !!existing(r);
              return (
                <button key={r} type="button" className={`chip ${region === r ? "chip-active" : ""}`} onClick={() => setRegion(r)} aria-pressed={region === r}>
                  {has ? "✓" : ""} {REGION_EN[r]}
                </button>
              );
            })}
          </div>
        </div>

        {current && region && <p className="rounded-lg bg-amber-50 p-2 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200">⚠ An entry for {REGION_EN[region]} on {fmtDate(date)} already exists. Saving will replace it.</p>}
        {isHoliday && <p className="rounded-lg bg-amber-50 p-2 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200">🏖 {fmtDate(date)} is a holiday. Saving will remove the holiday.</p>}

        <div className="flex gap-1 border-b border-slate-200 dark:border-slate-800">
          {(["paste", "manual"] as const).map((t) => (
            <button key={t} type="button" onClick={() => setTab(t)} className={`-mb-px border-b-2 px-4 py-2 text-sm font-semibold ${tab === t ? "border-brand text-brand" : "border-transparent text-slate-500"}`}>
              {t === "paste" ? "Paste message" : "Enter manually"}
            </button>
          ))}
        </div>

        {tab === "paste" && (
          <div className="space-y-2">
            <textarea className="input min-h-[180px]" placeholder="Paste the daily report message here…" value={text} onChange={(e) => onPaste(e.target.value)} aria-label="Pasted message" />
            {read && (
              <div className="space-y-1 text-sm">
                {read.found.length > 0 && <p className="text-emerald-700 dark:text-emerald-400">✓ Read: {read.found.join(", ")}</p>}
                {read.notFound.length > 0 && <p className="text-amber-600">⚠ Not found: {read.notFound.join(", ")}</p>}
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="sup">Supplement sales</label>
            <input id="sup" inputMode="numeric" className="input" value={f.sup} onChange={(e) => set("sup")(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="col">College sales</label>
            <input id="col" inputMode="numeric" className="input" value={f.col} onChange={(e) => set("col")(e.target.value)} />
          </div>
          <PersonSelect id="asm" label="Best ASM" kind="ASM" region={region} emps={emps} value={f.asmName} onChange={set("asmName")} onPick={learn} />
          <div>
            <label className="label" htmlFor="asmS">Best ASM sales</label>
            <input id="asmS" inputMode="numeric" className="input" value={f.asmSales} onChange={(e) => set("asmSales")(e.target.value)} />
          </div>
          <PersonSelect id="tso" label="Best TSO" kind="TSO" region={region} emps={emps} value={f.tsoName} onChange={set("tsoName")} onPick={learn} />
          <div>
            <label className="label" htmlFor="tsoS">Best TSO sales</label>
            <input id="tsoS" inputMode="numeric" className="input" value={f.tsoSales} onChange={(e) => set("tsoSales")(e.target.value)} />
          </div>
        </div>
        <div className="rounded-lg bg-slate-100 p-3 text-sm dark:bg-slate-800">
          Region total (auto): <strong className="text-base">{sum}</strong>
          {region && <span className="ml-2 text-slate-500">{REGION_BN[region]}</span>}
        </div>
        {mismatch && <p className="text-sm text-amber-600">⚠ The message says region total = {read!.total}, but supplement + college = {sum}. Please check.</p>}

        <div className="flex flex-wrap gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
          <button className="btn btn-primary" onClick={save} disabled={busy}>{busy ? "Saving…" : "Save entry"}</button>
          {current && <button className="btn btn-danger" onClick={del}>Delete entry</button>}
          <button className="btn" onClick={markHoliday} disabled={isHoliday}>🏖 Mark date as holiday</button>
          <button className="btn" onClick={clear}>Clear form</button>
          <button className="btn btn-ghost ml-auto" onClick={onClose}>Close</button>
        </div>
      </div>
    </Modal>
  );
}
