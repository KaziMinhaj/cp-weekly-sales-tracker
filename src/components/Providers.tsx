"use client";
import { SessionProvider } from "next-auth/react";
import { createContext, useCallback, useContext, useState } from "react";

type Toast = { id: number; msg: string; kind: "ok" | "err" | "warn" };
const ToastCtx = createContext<(msg: string, kind?: Toast["kind"]) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export default function Providers({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((msg: string, kind: Toast["kind"] = "ok") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, msg, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000);
  }, []);
  return (
    <SessionProvider>
      <ToastCtx.Provider value={push}>
        {children}
        <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[100] flex flex-col items-center gap-2 px-4">
          {toasts.map((t) => (
            <div key={t.id} role="status" className={`pointer-events-auto max-w-md rounded-lg px-4 py-2.5 text-sm font-medium text-white shadow-lg ${t.kind === "ok" ? "bg-emerald-600" : t.kind === "warn" ? "bg-amber-600" : "bg-red-600"}`}>
              {t.msg}
            </div>
          ))}
        </div>
      </ToastCtx.Provider>
    </SessionProvider>
  );
}
