"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { motion } from "framer-motion";
import { Snowflake, RotateCw, ShieldCheck } from "lucide-react";

function Guilloche() {
  const lines = Array.from({ length: 16 });
  return (
    <svg
      viewBox="0 0 600 280"
      preserveAspectRatio="none"
      aria-hidden
      className="pointer-events-none absolute inset-0 h-full w-full"
      style={{ opacity: 0.18 }}
    >
      {lines.map((_, i) => {
        const y = 6 + i * 18;
        return (
          <path
            key={i}
            d={`M0 ${y} C 90 ${y - 16}, 150 ${y + 34}, 300 ${y + 6} S 500 ${y - 20}, 600 ${y + 14}`}
            fill="none"
            stroke="#9ec4ea"
            strokeWidth="0.7"
          />
        );
      })}
      <path
        d="M0 240 C 150 210, 300 270, 600 232"
        fill="none"
        stroke="#9ec4ea"
        strokeWidth="0.7"
        opacity="0.7"
      />
    </svg>
  );
}

export function DigitalCard({
  fullName,
  cardNumber,
  frozen = false,
  compact = false,
}: {
  fullName: string;
  cardNumber: string;
  frozen?: boolean;
  compact?: boolean;
}) {
  const [qr, setQr] = useState<string>("");
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let alive = true;
    const epoch = Math.floor(Date.now() / 30000);
    QRCode.toDataURL(`DAFTARI:${cardNumber}:${epoch + tick}`, {
      margin: 1,
      width: 240,
      errorCorrectionLevel: "M",
      color: { dark: "#071a33", light: "#ffffff" },
    })
      .then((url) => alive && setQr(url))
      .catch(() => alive && setQr(""));
    return () => {
      alive = false;
    };
  }, [cardNumber, tick]);

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 30000);
    return () => clearInterval(id);
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 240, damping: 28 }}
      className="relative overflow-hidden rounded-sm text-white"
      style={{
        background: frozen
          ? "linear-gradient(135deg,#4a5563 0%,#2f3844 55%,#232b35 100%)"
          : "linear-gradient(135deg,#17406f 0%,#0e2c52 55%,#071a33 100%)",
        boxShadow: "0 26px 50px -34px rgba(7,26,51,0.9)",
      }}
    >
      <Guilloche />

      {frozen && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#0b1626]/72 backdrop-blur-[1px]">
          <span className="flex items-center gap-2 rounded-full border border-white/35 px-4 py-1.5 text-sm font-semibold">
            <Snowflake size={15} /> البطاقة مجمّدة — لا تصل أي طلبات تحقق
          </span>
        </div>
      )}

      <div
        className={`relative z-10 grid gap-5 p-5 sm:p-7 ${compact ? "sm:grid-cols-[1fr_auto]" : "sm:grid-cols-[1fr_auto]"}`}
      >
        <div className="flex min-w-0 flex-col justify-between gap-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p
                className="label-xs"
                style={{ color: "rgba(255,255,255,0.6)", letterSpacing: "0.2em" }}
              >
                بطاقة المواطن الرقمية
              </p>
              <p className="mt-2 truncate text-2xl font-bold sm:text-[1.75rem]" dir="rtl">
                {fullName}
              </p>
            </div>
            <span className="flex items-center gap-1.5 rounded-full border border-white/25 px-2.5 py-1 text-[0.7rem] font-semibold text-white/85">
              <ShieldCheck size={13} style={{ color: "#4fd6a5" }} />
              موثّقة
            </span>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="label-xs" style={{ color: "rgba(255,255,255,0.5)" }}>
                رقم البطاقة الفريد
              </p>
              <p
                className="tnum mt-1 text-lg font-semibold tracking-[0.14em]"
                dir="ltr"
                style={{ fontFamily: "var(--font-sans)" }}
              >
                {cardNumber}
              </p>
            </div>
            <div className="text-left">
              <p className="label-xs" style={{ color: "rgba(255,255,255,0.5)" }}>
                صلاحية الرمز
              </p>
              <p className="tnum mt-1 text-sm" style={{ color: "#9fe7cb" }}>
                يتجدّد تلقائياً كل 30 ثانية
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col items-center gap-2">
          <div className="rounded-sm bg-white p-2" style={{ boxShadow: "0 8px 18px -12px #000" }}>
            {qr ? (
              <img src={qr} alt="رمز QR للبطاقة" className="h-28 w-28 sm:h-32 sm:w-32" />
            ) : (
              <div className="h-28 w-28 animate-pulse bg-surface2 sm:h-32 sm:w-32" />
            )}
          </div>
          <span className="flex items-center gap-1.5 text-[0.68rem] text-white/65">
            <RotateCw size={11} /> ديناميكي
          </span>
        </div>
      </div>

      <div
        className="relative z-10 flex items-center justify-between border-t px-5 py-2.5 sm:px-7"
        style={{ borderColor: "rgba(255,255,255,0.16)" }}
      >
        <span className="label-xs" style={{ color: "rgba(255,255,255,0.55)" }}>
          دفتري الرقمي — جمهورية الجزائر
        </span>
        <span className="tnum text-[0.7rem] text-white/55" dir="ltr">
          VALID · 15 MIN
        </span>
      </div>
    </motion.div>
  );
}
