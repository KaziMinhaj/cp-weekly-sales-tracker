"use client";
import { signIn } from "next-auth/react";
import { useState } from "react";

const field =
  "peer w-full border-0 border-b-2 border-slate-300 bg-slate-50 px-3 py-3.5 text-[15px] text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-brand focus:bg-white dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-100 dark:focus:border-brand dark:focus:bg-slate-800";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const res = await signIn("credentials", { email, password, redirect: false });
    setBusy(false);
    if (res?.error) setError("Wrong email or password");
    else window.location.href = "/";
  }

  return (
    <main className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      {/* brand panel */}
      <section className="relative flex flex-col justify-between overflow-hidden bg-gradient-to-br from-[#14532d] via-[#166534] to-[#0b3b22] px-8 py-8 text-white sm:px-14 sm:py-12 lg:min-h-screen">
        <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-25" viewBox="0 0 800 900" preserveAspectRatio="xMidYMid slice" aria-hidden>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <path key={i} d={`M ${-60 + i * 60} 940 C ${160 + i * 70} 520 ${340 + i * 70} 300 ${620 + i * 40} ${90 + i * 40}`} fill="none" stroke="#86efac" strokeWidth="1.2" opacity={0.9 - i * 0.12} />
          ))}
          <circle cx="720" cy="140" r="210" fill="none" stroke="#86efac" strokeWidth="1" opacity="0.4" />
          <circle cx="720" cy="140" r="130" fill="none" stroke="#86efac" strokeWidth="1" opacity="0.4" />
        </svg>
        <div className="pointer-events-none absolute -bottom-32 -left-24 h-96 w-96 rounded-full bg-lime-400/20 blur-3xl" aria-hidden />

        <div className="relative">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="ক্যাপটেন" className="h-10 w-auto brightness-0 invert sm:h-14" />
        </div>

        <div className="relative my-8 max-w-xl lg:my-0">
          <h1 className="text-4xl font-bold leading-tight sm:text-5xl lg:text-6xl">
            Weekly Sales<br />Dashboard
          </h1>
          <p className="mt-5 max-w-md text-base leading-relaxed text-green-50/85 sm:text-lg">
            Collect the daily regional reports, spot what is missing, and turn the week into a ready-to-share report in a few clicks.
          </p>
        </div>

        <p className="relative hidden text-sm text-green-100/60 lg:block">© {new Date().getFullYear()} Captain Publishers. All rights reserved.</p>
      </section>

      {/* form panel */}
      <section className="flex items-center justify-center bg-white px-6 py-12 dark:bg-slate-900 sm:px-10">
        <form onSubmit={submit} className="w-full max-w-sm">
          <h2 className="text-3xl font-bold tracking-tight">Welcome back!</h2>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Sign in with your account to continue.</p>

          <div className="mt-10 space-y-6">
            <div>
              <label className="sr-only" htmlFor="email">Email</label>
              <input id="email" className={field} type="email" autoComplete="username" required placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="relative">
              <label className="sr-only" htmlFor="password">Password</label>
              <input id="password" className={`${field} pr-14`} type={show ? "text" : "password"} autoComplete="current-password" required placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
              <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded px-2 py-1 text-xs font-semibold text-slate-500 hover:text-brand" aria-label={show ? "Hide password" : "Show password"}>
                {show ? "Hide" : "Show"}
              </button>
            </div>
          </div>

          {error && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300" role="alert">{error}</p>}

          <button disabled={busy} className="mt-8 w-full rounded-xl bg-slate-900 py-3.5 text-[15px] font-semibold text-white shadow-sm transition hover:bg-brand disabled:opacity-60 dark:bg-brand dark:hover:bg-brand-dark">
            {busy ? "Signing in…" : "Sign in"}
          </button>

          <p className="mt-8 text-center text-xs text-slate-400 lg:hidden">© {new Date().getFullYear()} Captain Publishers</p>
        </form>
      </section>
    </main>
  );
}
