"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Eye, EyeOff, Lock, Phone, ArrowLeft, Zap } from "lucide-react";
import { api } from "@/lib/client";
import { DEMO_ACCOUNTS } from "@/lib/constants";
import {
  demoAccountForPhone,
  getMockSession,
  QUICK_ACCOUNTS,
  ROLE_HOME,
  startMock,
} from "@/lib/mock";
import { Wordmark } from "@/components/Logo";
import { ErrorNote } from "@/components/ui";

export default function LoginPage() {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [quickBusy, setQuickBusy] = useState<string | null>(null);

  // جلسة تجريبية محفوظة مسبقاً: توجيه فوري إلى لوحة الدور
  useEffect(() => {
    const session = getMockSession();
    if (session) router.replace(ROLE_HOME[session.role]);
  }, [router]);

  /** دخول تجريبي سريع — يعمل فوراً داخل المتصفح بلا انتظار الخادم */
  function quickLogin(account: (typeof QUICK_ACCOUNTS)[number]) {
    setQuickBusy(account.role);
    startMock(account.role, account.userId);
    router.replace(ROLE_HOME[account.role]);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await api<{ role?: string }>("/api/auth/login", {
        method: "POST",
        body: { phone, password },
      });
      // توجيه فوري إلى لوحة الدور فقط
      router.replace(res?.role && res.role in ROLE_HOME ? ROLE_HOME[res.role as keyof typeof ROLE_HOME] : "/");
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "خطأ غير متوقع";
      const unreachable = /الخادم|الاتصال|المهلة|الشبكة/.test(message);
      const demo = demoAccountForPhone(phone);
      // الخادم غير متاح؟ ننتقل تلقائياً إلى الوضع التجريبي المحلي
      if (unreachable && demo) {
        startMock(demo.role, demo.userId);
        router.replace(ROLE_HOME[demo.role]);
        return;
      }
      setError(
        unreachable
          ? `${message} — أو استخدم «الدخول التجريبي السريع» بالأسفل الذي يعمل دائماً.`
          : message,
      );
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.02fr_1fr]">
      {/* لوحة النموذج — تظهر يميناً في RTL */}
      <div className="grain relative flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-16">
        <div className="relative z-10 mx-auto w-full max-w-md">
          <Link href="/" aria-label="دفتري الرقمي">
            <Wordmark size={46} />
          </Link>

          <div className="mt-10">
            <p className="label-xs">تسجيل الدخول</p>
            <h1 className="mt-2 text-[2.6rem] leading-[1.15]">
              أهلاً بعودتك إلى
              <br />
              <span style={{ color: "var(--seal)" }}>دفترك الرقمي</span>
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              سجّل الدخول برقم هاتفك وكلمة المرور للوصول إلى واجهتك الخاصة.
            </p>
          </div>

          <form onSubmit={submit} className="mt-8 space-y-4">
            {error && <ErrorNote>{error}</ErrorNote>}

            <label className="block">
              <span className="field-label">رقم الهاتف</span>
              <span className="relative block">
                <Phone
                  size={16}
                  className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted"
                />
                <input
                  className="input tnum pr-10"
                  type="tel"
                  inputMode="tel"
                  autoComplete="username"
                  dir="ltr"
                  placeholder="0555123456"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                />
              </span>
            </label>

            <label className="block">
              <span className="field-label">كلمة المرور</span>
              <span className="relative block">
                <Lock
                  size={16}
                  className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted"
                />
                <input
                  className="input pr-10 pl-10"
                  type={show ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShow((s) => !s)}
                  aria-label={show ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                  className="absolute top-1/2 left-3 -translate-y-1/2 text-muted hover:text-ink"
                >
                  {show ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </span>
            </label>

            <button className="btn btn-seal w-full" disabled={busy} type="submit">
              {busy ? "جارٍ التحقق…" : "دخول إلى التطبيق"}
            </button>

            <p className="text-center text-sm text-muted">
              ليس لديك حساب؟{" "}
              <Link href="/register" className="link-underline font-semibold text-ink">
                إنشاء حساب جديد
              </Link>
            </p>

            <p className="text-center text-xs leading-relaxed text-muted">
              القطاع العام مجاني 100% والقطاع الخاص بباقات شهرية —{" "}
              <Link href="/plans" className="link-underline font-semibold text-ink">
                الباقات ومصادر الربح
              </Link>
            </p>
          </form>

          {/* الدخول التجريبي السريع */}
          <div className="mt-8 border-t border-line pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="label-xs flex items-center gap-1.5">
                <Zap size={13} style={{ color: "var(--seal)" }} /> الدخول التجريبي السريع
              </p>
              <span className="text-[0.7rem] text-muted">يعمل فوراً · بلا انتظار الخادم</span>
            </div>

            <div className="mt-3 grid gap-2">
              {QUICK_ACCOUNTS.map((acc) => (
                <button
                  key={acc.role}
                  type="button"
                  disabled={quickBusy !== null}
                  onClick={() => quickLogin(acc)}
                  className="group flex items-center justify-between gap-3 border bg-surface px-4 py-3 text-right transition hover:border-[var(--seal)] disabled:opacity-60"
                  style={{ borderColor: "var(--line)" }}
                >
                  <span className="flex min-w-0 items-start gap-3">
                    <span
                      className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-sm text-sm font-bold"
                      style={{
                        background:
                          acc.role === "admin"
                            ? "var(--navy)"
                            : acc.role === "institution"
                              ? "var(--seal)"
                              : "var(--seal-soft)",
                        color: acc.role === "citizen" ? "var(--seal)" : "#fff",
                      }}
                    >
                      {acc.role === "citizen" ? "م" : acc.role === "institution" ? "ؤ" : "د"}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-bold">{acc.title}</span>
                      <span className="block truncate text-xs text-muted">{acc.subtitle}</span>
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2 text-xs font-semibold text-muted group-hover:text-seal">
                    {quickBusy === acc.role ? "جارٍ الدخول…" : "دخول"}
                    <ArrowLeft size={14} />
                  </span>
                </button>
              ))}
            </div>

            <p className="mt-3 text-[0.7rem] leading-relaxed text-muted">
              يفتح الوضع التجريبي الواجهة كاملة ببيانات حقيقية (بطاقة QR، وثائق، طلبات تحقق، مواعيد
              محجوزة، وطلبات اعتماد مؤسسات) داخل متصفحك فقط، وكل زر فيه يعمل فعلياً. تسجيل الخروج
              يعيدك إلى الدخول العادي.
            </p>

            <div className="mt-5 border-t border-line pt-4">
              <p className="label-xs">أو سجّل الدخول بحساب حقيقي — كلمة المرور لكلها daftari123</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.phone}
                    type="button"
                    onClick={() => {
                      setPhone(acc.phone);
                      setPassword("daftari123");
                      setError("");
                    }}
                    className="badge badge-neutral tnum cursor-pointer hover:border-[var(--seal)]"
                    dir="ltr"
                  >
                    {acc.phone}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* اللوحة البصرية */}
      <div className="relative order-first min-h-[16rem] overflow-hidden lg:order-last lg:min-h-screen">
        <img
          src="/images/registry-desk.jpg"
          alt="مكتب سجل رسمي: ورق مسطّر وختم أخضر"
          className="absolute inset-0 h-full w-full object-cover"
          style={{ objectPosition: "50% 40%" }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(200deg, rgba(7,26,51,0.86) 0%, rgba(7,26,51,0.55) 45%, rgba(7,26,51,0.78) 100%)",
          }}
        />
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
          className="relative z-10 flex h-full flex-col justify-end p-8 sm:p-12 lg:justify-center"
        >
          <p className="label-xs" style={{ color: "rgba(255,255,255,0.62)" }}>
            محفظة وطنية رقمية
          </p>
          <h2
            className="mt-3 max-w-md text-[2.4rem] leading-[1.2] text-white sm:text-[3rem]"
            style={{ fontFamily: "var(--font-display)" }}
          >
            وثائقك كلها في دفتر واحد، لا تُفتح إلا بموافقتك.
          </h2>
          <ul className="mt-7 max-w-md space-y-3">
            {[
              "بطاقة رقمية واحدة برمز QR يتغيّر باستمرار.",
              "موافقة صريحة لمدة 15 دقيقة على وثيقة واحدة فقط.",
              "حجز المواعيد والتذاكر عن بُعد بلا طوابير.",
            ].map((t, i) => (
              <li key={t} className="flex items-start gap-3 text-sm text-white/85">
                <span
                  className="tnum mt-0.5 text-xs font-bold"
                  style={{ color: "#4fd6a5", letterSpacing: "0.1em" }}
                >
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="leading-relaxed">{t}</span>
              </li>
            ))}
          </ul>
        </motion.div>
      </div>
    </div>
  );
}
