"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Modal from "./Modal";
import { useToast } from "./Providers";
import { api } from "@/lib/client";
import { dayOfWeek, fmtDate, todayDhaka } from "@/lib/dates";

const HEAD = ["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"];
const monthName = (y: number, m: number) => new Date(Date.UTC(y, m, 1)).toLocaleString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
const iso = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

export default function HolidayModal({ initialDate, onClose, onChanged }: { initialDate: string; onClose: () => void; onChanged: () => void }) {
  const toast = useToast();
  const [y, setY] = useState(+initialDate.slice(0, 4));
  const [m, setM] = useState(+initialDate.slice(5, 7) - 1);
  const [server, setServer] = useState<Set<string>>(new Set());
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [locked, setLocked] = useState<Set<string>>(new Set());
  const loaded = useRef(new Set<string>());
  const [busy, setBusy] = useState(false);
  const today = todayDhaka();

  const load = useCallback(async (yy: number, mm: number) => {
    const key = `${yy}-${mm}`;
    if (loaded.current.has(key)) return;
    loaded.current.add(key);
    const from = iso(yy, mm, 1), to = iso(yy, mm, 31);
    const r = await api<{ holidays: string[]; locked: string[] }>(`/api/holidays?from=${from}&to=${to}`);
    setServer((s) => new Set([...s, ...r.holidays]));
    setSel((s) => new Set([...s, ...r.holidays]));
    setLocked((s) => new Set([...s, ...r.locked]));
  }, []);
  useEffect(() => { load(y, m).catch((e) => toast(e.message, "err")); }, [y, m, load, toast]);

  const first = iso(y, m, 1);
  const offset = (dayOfWeek(first) + 1) % 7; // Saturday-first grid
  const dim = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const cells: (number | null)[] = [...Array(offset).fill(null), ...Array.from({ length: dim }, (_, i) => i + 1)];

  const nav = (delta: number) => {
    const d = new Date(Date.UTC(y, m + delta, 1));
    setY(d.getUTCFullYear());
    setM(d.getUTCMonth());
  };
  const toggle = (d: string) => {
    if (locked.has(d)) return;
    setSel((s) => { const n = new Set(s); if (n.has(d)) n.delete(d); else n.add(d); return n; });
  };

  const add = [...sel].filter((d) => !server.has(d));
  const remove = [...server].filter((d) => !sel.has(d));

  async function save() {
    setBusy(true);
    try {
      await api("/api/holidays", { method: "POST", body: JSON.stringify({ add, remove }) });
      toast(`Holidays saved (${add.length} added, ${remove.length} removed)`);
      onChanged();
      onClose();
    } catch (e) { toast((e as Error).message, "err"); } finally { setBusy(false); }
  }

  return (
    <Modal title="🏖 Add Holiday" onClose={onClose}>
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <button className="btn" onClick={() => nav(-1)} aria-label="Previous month">←</button>
          <strong>{monthName(y, m)}</strong>
          <button className="btn" onClick={() => nav(1)} aria-label="Next month">→</button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-slate-500">{HEAD.map((h) => <div key={h}>{h}</div>)}</div>
        <div className="grid grid-cols-7 gap-1">
          {cells.map((d, i) => {
            if (d === null) return <div key={i} />;
            const id = iso(y, m, d);
            const on = sel.has(id), lock = locked.has(id);
            return (
              <button key={i} type="button" disabled={lock} onClick={() => toggle(id)} title={lock ? "Has entries (locked)" : undefined}
                className={`min-h-[44px] rounded-lg border text-sm font-medium ${lock ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400 dark:border-slate-800 dark:bg-slate-800" : on ? "border-brand bg-brand text-white" : "border-slate-200 hover:border-brand dark:border-slate-700"} ${id === today ? "ring-2 ring-amber-400" : ""}`}>
                {d}{lock ? "🔒" : ""}
              </button>
            );
          })}
        </div>
        <p className="text-xs text-slate-500">Tap days to mark/unmark. 🔒 days already have entries. Today is outlined.</p>
        {(add.length > 0 || remove.length > 0) && (
          <p className="text-sm">
            {add.length > 0 && <>Adding: {add.sort().map(fmtDate).join(", ")}. </>}
            {remove.length > 0 && <>Removing: {remove.sort().map(fmtDate).join(", ")}.</>}
          </p>
        )}
        <div className="flex gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
          <button className="btn btn-primary" onClick={save} disabled={busy || (!add.length && !remove.length)}>Save holidays</button>
          <button className="btn btn-ghost ml-auto" onClick={onClose}>Close</button>
        </div>
      </div>
    </Modal>
  );
}
