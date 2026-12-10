"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import Header from "@/components/Header";
import Modal from "@/components/Modal";
import { useToast } from "@/components/Providers";
import { api } from "@/lib/client";
import type { Emp } from "@/lib/names";
import type { ImportPreview } from "@/lib/employees-import";

export default function EmployeesPage() {
  const toast = useToast();
  const { data } = useSession();
  const isAdmin = data?.user?.role === "ADMIN";
  const [emps, setEmps] = useState<Emp[]>([]);
  const [q, setQ] = useState("");
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [edit, setEdit] = useState<Emp | null>(null);

  const load = () => api<{ employees: Emp[] }>("/api/employees").then((r) => setEmps(r.employees)).catch((e) => toast(e.message, "err"));
  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? emps.filter((e) => [e.nameEnglish, e.nameBengali, e.alias, e.employeeId, e.area, e.territory].join(" ").toLowerCase().includes(s)) : emps;
  }, [emps, q]);

  async function upload(file: File) {
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/employees/preview", { method: "POST", body: fd });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "Import failed");
      setPreview(j);
    } catch (e) { toast((e as Error).message, "err"); } finally { setBusy(false); if (fileRef.current) fileRef.current.value = ""; }
  }

  async function apply() {
    if (!preview) return;
    setBusy(true);
    try {
      const r = await api<{ count: number }>("/api/employees/apply", { method: "POST", body: JSON.stringify({ employees: preview.employees }) });
      toast(`Employee list replaced (${r.count} people)`);
      setPreview(null);
      load();
    } catch (e) { toast((e as Error).message, "err"); } finally { setBusy(false); }
  }

  const nm = (e: Emp) => e.nameBengali || e.nameEnglish;

  return (
    <>
      <Header />
      <main className="mx-auto max-w-6xl space-y-4 p-3 sm:p-4">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-lg font-bold">Employees</h1>
          <span className="text-sm text-slate-500">{emps.length} loaded</span>
          <input className="input !w-56" placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search employees" />
          {isAdmin && (
            <>
              <input ref={fileRef} type="file" accept=".xlsx,.csv" hidden onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
              <button className="btn btn-primary ml-auto" disabled={busy} onClick={() => fileRef.current?.click()}>⬆ Import employee list</button>
            </>
          )}
        </div>
        <div className="card !p-0 overflow-x-auto">
          <table className="w-full min-w-[980px] text-sm">
            <thead className="border-b border-slate-200 dark:border-slate-800"><tr>{["ID", "Name (English)", "Bengali", "Spellings", "Role", "Status", "Region", "Area", "Territory", ""].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
            <tbody>
              {shown.map((e) => (
                <tr key={e.employeeId} className={`border-b border-slate-100 dark:border-slate-800 ${e.status !== "Active" ? "opacity-60" : ""}`}>
                  <td className="td">{e.employeeId}</td><td className="td">{e.nameEnglish}</td><td className="td">{e.nameBengali || <span className="text-amber-600">—</span>}</td><td className="td text-xs text-slate-500">{e.alias}</td>
                  <td className="td">{e.role}</td><td className="td">{e.status}</td><td className="td">{e.region}</td><td className="td">{e.area}</td><td className="td">{e.territory}</td>
                  <td className="td">{isAdmin && <button className="btn !min-h-[32px] !px-2" onClick={() => setEdit(e)}>Edit</button>}</td>
                </tr>
              ))}
              {!shown.length && <tr><td className="td text-slate-500" colSpan={10}>No employees{isAdmin ? ". Import a list to get started." : "."}</td></tr>}
            </tbody>
          </table>
        </div>
      </main>

      {edit && <EditModal emp={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load(); }} />}
      {preview && (
        <Modal title="Import preview" wide onClose={() => setPreview(null)}>
          <div className="space-y-3 text-sm">
            <p><strong>{preview.read}</strong> employees read · <span className="text-emerald-700">{preview.added.length} added</span> · <span className="text-red-600">{preview.removed.length} removed</span> · <span className="text-amber-600">{preview.changed.length} changed</span></p>
            <List title="Added" items={preview.added.map(nm)} />
            <List title="Removed" items={preview.removed.map(nm)} />
            <List title="Changed" items={preview.changed.map((c) => nm(c.after))} />
            <div className="rounded-lg bg-slate-100 p-3 dark:bg-slate-800">
              <p className="mb-1 font-semibold">Warnings</p>
              <ul className="list-inside list-disc space-y-0.5">
                <li>{preview.warnings.noBengali.length} active people have no Bengali name yet (add it with Edit; it is kept on future imports)</li>
                <li>{preview.warnings.duplicateBengali.length} Bengali names used by different people{preview.warnings.duplicateBengali.length ? `: ${preview.warnings.duplicateBengali.map((d) => `${d.name} (${d.people.map((p) => p.employeeId).join(", ")})`).join("; ")}` : ""}</li>
                <li>{preview.warnings.tsoNoTerritory} TSOs without territory</li>
                <li>{preview.warnings.asmNoArea} ASM/RSI without area</li>
              </ul>
            </div>
            <p className="text-slate-500">Applying replaces the current list. Existing reports are never deleted.</p>
            <div className="flex gap-2">
              <button className="btn btn-primary" disabled={busy} onClick={apply}>Apply new list</button>
              <button className="btn btn-ghost ml-auto" onClick={() => setPreview(null)}>Cancel</button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}

function List({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <details>
      <summary className="cursor-pointer font-medium">{title} ({items.length})</summary>
      <p className="mt-1 text-slate-600 dark:text-slate-300">{items.join(", ")}</p>
    </details>
  );
}

function EditModal({ emp, onClose, onSaved }: { emp: Emp; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({ nameBengali: emp.nameBengali, alias: emp.alias, region: emp.region, area: emp.area, territory: emp.territory });
  async function save() {
    try {
      await api(`/api/employees/${encodeURIComponent(emp.employeeId)}`, { method: "PATCH", body: JSON.stringify(f) });
      toast("Saved");
      onSaved();
    } catch (e) { toast((e as Error).message, "err"); }
  }
  const inp = (k: keyof typeof f, label: string, hint?: string) => (
    <div>
      <label className="label" htmlFor={`ed-${k}`}>{label}</label>
      <input id={`ed-${k}`} className="input" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
  return (
    <Modal title={`Edit · ${emp.nameEnglish}`} onClose={onClose}>
      <div className="space-y-3">
        {inp("nameBengali", "Bengali name", "Used in all reports. Kept when you re-import the list.")}
        {inp("alias", "Other spellings (comma separated)", "Spellings used in daily messages, for automatic matching.")}
        <div>
          <label className="label" htmlFor="ed-region">Region</label>
          <select id="ed-region" className="input" value={f.region} onChange={(e) => setF({ ...f, region: e.target.value })}>
            <option value="">—</option><option value="CENTRAL">Central</option><option value="EAST">East</option><option value="NORTH">North</option><option value="SOUTH">South</option>
          </select>
        </div>
        {inp("area", "Area (ASM/RSI)")}
        {inp("territory", "Territory (TSO)")}
        <p className="text-xs text-slate-500">Area and territory come from the spreadsheet and are overwritten on the next import. Edit them in the sheet for a lasting change.</p>
        <div className="flex gap-2"><button className="btn btn-primary" onClick={save}>Save</button><button className="btn btn-ghost ml-auto" onClick={onClose}>Close</button></div>
      </div>
    </Modal>
  );
}
