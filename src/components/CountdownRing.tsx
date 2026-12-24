"use client";

import { useEffect, useState } from "react";
import { clock, timeUntil } from "@/lib/format";

/**
 * حلقة العد التنازلي لصلاحية الاطلاع (15 دقيقة).
 * تُشتعل بالأخضر ثم تنطفئ كلما اقترب الإغلاق التلقائي.
 */
export function CountdownRing({
  expiresAt,
  size = 76,
  onExpire,
}: {
  expiresAt: string;
  size?: number;
  onExpire?: () => void;
}) {
  const [left, setLeft] = useState(() => timeUntil(expiresAt));
  const total = 15 * 60;

  useEffect(() => {
    setLeft(timeUntil(expiresAt));
    const id = setInterval(() => {
      const next = timeUntil(expiresAt);
      setLeft(next);
      if (next <= 0) onExpire?.();
    }, 1000);
    return () => clearInterval(id);
  }, [expiresAt, onExpire]);

  const ratio = Math.min(1, left / total);
  const r = size / 2 - 6;
  const c = 2 * Math.PI * r;
  const urgent = left < 120;

  const color = left <= 0 ? "var(--muted)" : urgent ? "var(--danger)" : "var(--seal)";

  return (
    <div className="flex items-center gap-3">
      <span className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90" aria-hidden>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="var(--rule)"
            strokeWidth="4"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={color}
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - ratio)}
            style={{ transition: "stroke-dashoffset 1s linear, stroke 0.4s ease" }}
          />
        </svg>
        <span
          className="tnum absolute text-sm font-bold"
          style={{ color, fontFamily: "var(--font-sans)" }}
          dir="ltr"
        >
          {clock(left)}
        </span>
      </span>
      <span className="text-xs leading-tight text-muted">
        {left <= 0 ? (
          <>انتهت الصلاحية<br />أُغلق الوصول تلقائياً</>
        ) : (
          <>متبقٍ على الإغلاق<br />التلقائي للصلاحية</>
        )}
      </span>
    </div>
  );
}
