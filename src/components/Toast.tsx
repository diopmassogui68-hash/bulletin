"use client";

import { createContext, useCallback, useContext, useRef, useState } from "react";

type Toast = { msg: string; mauvais: boolean } | null;
const Ctx = createContext<(msg: string, mauvais?: boolean) => void>(() => {});

export const useToast = () => useContext(Ctx);

export function Toasts({ children }: { children: React.ReactNode }) {
  const [t, setT] = useState<Toast>(null);
  const [visible, setVisible] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const toast = useCallback((msg: string, mauvais = false) => {
    setT({ msg, mauvais });
    setVisible(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setVisible(false), 3000);
  }, []);

  return (
    <Ctx.Provider value={toast}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className={`fixed bottom-6 left-1/2 z-50 max-w-[90vw] -translate-x-1/2 rounded-md px-5 py-3 text-center font-bold text-white transition-all duration-200 print:hidden ${
          t?.mauvais ? "bg-marge" : "bg-encre"
        } ${visible ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0"}`}
      >
        {t?.msg}
      </div>
    </Ctx.Provider>
  );
}
