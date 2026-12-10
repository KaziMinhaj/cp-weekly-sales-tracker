"use client";
import { useMemo, useRef, useState } from "react";
import { suggestPeople, resolveName, type Emp } from "@/lib/names";
import { REGION_EN, type Region } from "@/lib/constants";

const regionName = (r: string) => REGION_EN[r.toUpperCase() as Region] ?? r;
/** TSO -> territory, ASM/AMM -> area, RSI -> region (falling back to whatever is known). */
function placeOf(e: Emp): string {
  const primary = e.role === "TSO" ? e.territory : e.role === "RSI" ? (e.region ? regionName(e.region) : "") : e.area;
  return primary || e.territory || e.area || (e.region ? regionName(e.region) : "");
}

/** Custom searchable dropdown (not a native datalist: that fails on mobile). Free typing allowed. */
export default function PersonSelect({ label, kind, region, emps, value, onChange, id, onPick }: {
  label: string; kind: "ASM" | "TSO"; region: Region | null; emps: Emp[]; value: string; onChange: (v: string) => void; id: string; onPick?: (e: Emp, previousText: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const ref = useRef<HTMLInputElement>(null);
  const list = useMemo(() => (open ? suggestPeople(emps, kind, region, query).slice(0, 40) : []), [open, emps, kind, region, query]);
  const matched = value.trim() ? resolveName(value, emps).matched : true;

  return (
    <div className="relative">
      <label className="label" htmlFor={id}>{label}</label>
      <input
        id={id} ref={ref} className="input" autoComplete="off" value={value} placeholder="Tap to choose or type a name"
        onFocus={() => { setQuery(""); setOpen(true); }}
        onClick={() => { setQuery(""); setOpen(true); }}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onChange={(e) => { onChange(e.target.value); setQuery(e.target.value); setOpen(true); }}
        role="combobox" aria-expanded={open} aria-controls={`${id}-list`}
      />
      {open && (
        <ul id={`${id}-list`} role="listbox" className="absolute left-0 right-0 z-40 mt-1 max-h-64 overflow-y-auto rounded-lg border border-slate-300 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-800">
          {list.length === 0 && <li className="px-3 py-2 text-sm text-slate-500">No match, the typed name will be used as is</li>}
          {list.map((e) => (
            <li key={e.employeeId} role="option" aria-selected={false}
              className={`cursor-pointer border-b border-slate-100 px-3 py-2 last:border-0 hover:bg-brand-light dark:border-slate-700 dark:hover:bg-slate-700 ${e.status !== "Active" ? "opacity-60" : ""}`}
              onMouseDown={(ev) => ev.preventDefault()}
              onClick={() => { onPick?.(e, value); onChange(e.nameBengali || e.nameEnglish); setOpen(false); ref.current?.blur(); }}>
              <div className="text-sm font-semibold">{e.nameBengali || e.nameEnglish}</div>
              <div className="text-xs text-slate-500">
                {e.nameBengali ? `${e.nameEnglish} · ` : ""}{e.role}{placeOf(e) ? <> · <span className="font-medium text-slate-700 dark:text-slate-200">{placeOf(e)}</span></> : ""}{e.status !== "Active" ? " · Inactive" : ""}
              </div>
            </li>
          ))}
        </ul>
      )}
      {!matched && <p className="mt-1 text-xs text-amber-600">⚠ Not found in employee list</p>}
    </div>
  );
}
