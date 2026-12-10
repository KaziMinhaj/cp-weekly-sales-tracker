"use client";
import { useEffect, useRef, useState } from "react";
import { fmtDate, parseDisplay } from "@/lib/dates";

/** Date input that always shows DD/MM/YYYY (the native date input follows the browser locale). Value is YYYY-MM-DD. */
export default function DateField({ value, onChange, id }: { value: string; onChange: (iso: string) => void; id?: string }) {
  const [text, setText] = useState(fmtDate(value));
  const picker = useRef<HTMLInputElement>(null);
  useEffect(() => setText(fmtDate(value)), [value]);

  const onType = (raw: string) => {
    let t = raw.replace(/[^\d/.\-]/g, "");
    if (/^\d{2}$/.test(t) || /^\d{2}[/.\-]\d{2}$/.test(t)) if (raw.length > text.length) t += "/"; // auto slash while typing
    setText(t);
    const iso = parseDisplay(t);
    if (iso) onChange(iso);
  };
  const invalid = text.length > 0 && !parseDisplay(text);

  return (
    <div className="relative inline-flex items-center">
      <input id={id} className={`input !w-40 pr-10 ${invalid ? "!border-red-500" : ""}`} inputMode="numeric" placeholder="DD/MM/YYYY" maxLength={10}
        value={text} onChange={(e) => onType(e.target.value)} onBlur={() => setText(fmtDate(value))} aria-invalid={invalid} />
      <button type="button" className="absolute right-1 rounded p-1.5 text-lg hover:bg-slate-100 dark:hover:bg-slate-700" aria-label="Open calendar" onClick={() => picker.current?.showPicker?.()}>📅</button>
      <input ref={picker} type="date" tabIndex={-1} aria-hidden className="pointer-events-none absolute bottom-0 right-0 h-0 w-0 opacity-0" value={value} onChange={(e) => e.target.value && onChange(e.target.value)} />
    </div>
  );
}
