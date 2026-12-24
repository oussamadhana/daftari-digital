"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, AlertTriangle, Info, X } from "lucide-react";

type Toast = { id: number; kind: "success" | "error" | "info"; text: string };

const ToastCtx = createContext<{ push: (kind: Toast["kind"], text: string) => void }>({
  push: () => {},
});

export function useToast() {
  return useContext(ToastCtx);
}

const ICONS = {
  success: CheckCircle2,
  error: AlertTriangle,
  info: Info,
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const seq = useRef(0);

  const push = useCallback((kind: Toast["kind"], text: string) => {
    const id = ++seq.current;
    setItems((prev) => [...prev, { id, kind, text }]);
    setTimeout(() => setItems((prev) => prev.filter((t) => t.id !== id)), 4600);
  }, []);

  const value = useMemo(() => ({ push }), [push]);

  return (
    <ToastCtx.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed bottom-4 left-4 z-50 flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2">
        <AnimatePresence>
          {items.map((t) => {
            const Icon = ICONS[t.kind];
            const tone =
              t.kind === "success"
                ? "var(--seal)"
                : t.kind === "error"
                  ? "var(--danger)"
                  : "var(--navy)";
            return (
              <motion.div
                key={t.id}
                layout
                initial={{ opacity: 0, y: 16, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.98 }}
                transition={{ type: "spring", stiffness: 380, damping: 32 }}
                className="pointer-events-auto flex items-start gap-3 rounded-sm border bg-surface px-4 py-3 shadow-lg"
                style={{ borderColor: "var(--line)" }}
              >
                <Icon size={18} style={{ color: tone }} className="mt-0.5 shrink-0" />
                <p className="flex-1 text-sm leading-relaxed">{t.text}</p>
                <button
                  aria-label="إغلاق"
                  onClick={() => setItems((prev) => prev.filter((x) => x.id !== t.id))}
                  className="text-muted hover:text-ink"
                >
                  <X size={15} />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastCtx.Provider>
  );
}
