"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { useEffect, useState } from "react";

export default function Header() {
  const { data } = useSession();
  const path = usePathname();
  const [dark, setDark] = useState(false);
  useEffect(() => setDark(document.documentElement.classList.contains("dark")), []);
  const toggle = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("theme", next ? "dark" : "light");
  };
  const isAdmin = data?.user?.role === "ADMIN";
  const link = (href: string, label: string) => (
    <Link href={href} className={`rounded-md px-3 py-1.5 text-sm font-medium ${path === href ? "bg-brand text-white" : "hover:bg-slate-200 dark:hover:bg-slate-800"}`}>{label}</Link>
  );
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-3 py-2">
        <Link href="/" className="mr-2 flex items-center" aria-label="Captain – Dashboard">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="ক্যাপটেন" width={682} height={192} className="h-8 w-auto" />
        </Link>
        <nav className="flex gap-1">
          {link("/", "Dashboard")}
          {link("/employees", "Employees")}
          {isAdmin && link("/users", "Users")}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <span className="hidden text-xs text-slate-500 sm:inline">{data?.user?.name} · {data?.user?.role}</span>
          <button className="btn btn-ghost !min-h-[36px] !px-2" onClick={toggle} aria-label="Toggle dark mode">{dark ? "☀️" : "🌙"}</button>
          <button className="btn !min-h-[36px]" onClick={() => signOut({ callbackUrl: "/login" })}>Sign out</button>
        </div>
      </div>
    </header>
  );
}
