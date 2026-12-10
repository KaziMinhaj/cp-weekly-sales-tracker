"use client";
import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import Header from "@/components/Header";
import { useToast } from "@/components/Providers";
import { api } from "@/lib/client";

interface U { id: string; email: string; name: string; role: "ADMIN" | "EDITOR" }

export default function UsersPage() {
  const toast = useToast();
  const { data, status } = useSession();
  const [users, setUsers] = useState<U[]>([]);
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "EDITOR" });
  const isAdmin = data?.user?.role === "ADMIN";

  const load = () => api<{ users: U[] }>("/api/users").then((r) => setUsers(r.users)).catch((e) => toast(e.message, "err"));
  useEffect(() => { if (isAdmin) load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [isAdmin]);

  if (status === "loading") return <Header />;
  if (!isAdmin) return (<><Header /><main className="p-6">Admins only.</main></>);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api("/api/users", { method: "POST", body: JSON.stringify(form) });
      toast("User created");
      setForm({ name: "", email: "", password: "", role: "EDITOR" });
      load();
    } catch (er) { toast((er as Error).message, "err"); }
  }
  async function resetPw(u: U) {
    const password = prompt(`New password for ${u.email} (min 8 characters)`);
    if (!password) return;
    try { await api(`/api/users/${u.id}`, { method: "PATCH", body: JSON.stringify({ password }) }); toast("Password updated"); } catch (er) { toast((er as Error).message, "err"); }
  }
  async function setRole(u: U, role: string) {
    try { await api(`/api/users/${u.id}`, { method: "PATCH", body: JSON.stringify({ role }) }); toast("Role updated"); load(); } catch (er) { toast((er as Error).message, "err"); }
  }
  async function remove(u: U) {
    if (!confirm(`Delete user ${u.email}?`)) return;
    try { await api(`/api/users/${u.id}`, { method: "DELETE" }); toast("User deleted"); load(); } catch (er) { toast((er as Error).message, "err"); }
  }

  return (
    <>
      <Header />
      <main className="mx-auto max-w-3xl space-y-4 p-3 sm:p-4">
        <h1 className="text-lg font-bold">Users</h1>
        <form onSubmit={create} className="card grid gap-3 sm:grid-cols-2">
          <div><label className="label" htmlFor="u-name">Name</label><input id="u-name" className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div><label className="label" htmlFor="u-email">Email</label><input id="u-email" type="email" className="input" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          <div><label className="label" htmlFor="u-pw">Password</label><input id="u-pw" type="password" minLength={8} className="input" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
          <div><label className="label" htmlFor="u-role">Role</label><select id="u-role" className="input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}><option>EDITOR</option><option>ADMIN</option></select></div>
          <button className="btn btn-primary sm:col-span-2">Add user</button>
        </form>
        <div className="card !p-0 overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr><th className="th">Name</th><th className="th">Email</th><th className="th">Role</th><th className="th" /></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-t border-slate-100 dark:border-slate-800">
                  <td className="td">{u.name}</td><td className="td">{u.email}</td>
                  <td className="td"><select className="input !w-auto !py-1" value={u.role} onChange={(e) => setRole(u, e.target.value)}><option>EDITOR</option><option>ADMIN</option></select></td>
                  <td className="td whitespace-nowrap text-right"><button className="btn !min-h-[34px]" onClick={() => resetPw(u)}>Reset password</button> <button className="btn btn-danger !min-h-[34px]" onClick={() => remove(u)} disabled={u.id === data?.user?.id}>Delete</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>
    </>
  );
}
