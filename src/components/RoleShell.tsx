"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import {
  Bell,
  Building2,
  CalendarDays,
  FileStack,
  History,
  Home,
  LayoutDashboard,
  LogOut,
  Moon,
  ScanLine,
  Wallet,
  WifiOff,
  X,
} from "lucide-react";
import { api } from "@/lib/client";
import { isMockActive, resetMockData, ROLE_HOME, stopMock } from "@/lib/mock";
import { LogoMark } from "@/components/Logo";
import { Modal, Spinner } from "@/components/ui";
import { formatDate } from "@/lib/format";

export type NavItem = { href: string; label: string; icon: LucideIcon };

type Me = {
  role: "citizen" | "institution" | "admin";
  fullName: string;
  phone: string;
  cardNumber: string | null;
  frozen: boolean;
  institution: {
    id: number;
    name: string;
    type: string;
    kind: string;
    status: "pending" | "approved" | "rejected";
    wilaya: string;
    rejectReason: string | null;
    frozen: boolean;
  } | null;
};

type Note = { id: number; kind: string; title: string; body: string; read: boolean; createdAt: string };

const ROLE_LABEL: Record<Me["role"], string> = {
  citizen: "مواطن",
  institution: "مؤسسة معتمدة",
  admin: "مدير المنصة",
};

const NAV: Record<Me["role"], NavItem[]> = {
  citizen: [
    { href: "/citizen", label: "الرئيسية", icon: Home },
    { href: "/citizen/documents", label: "محفظة الوثائق", icon: FileStack },
    { href: "/citizen/requests", label: "سجل عمليات التحقق", icon: History },
    { href: "/citizen/appointments", label: "المواعيد والطوابير", icon: CalendarDays },
  ],
  institution: [
    { href: "/institution", label: "التحقق الفوري بالبطاقة", icon: ScanLine },
    { href: "/institution/appointments", label: "المواعيد والطوابير", icon: CalendarDays },
  ],
  admin: [
    { href: "/admin", label: "المراجعة والاعتماد", icon: LayoutDashboard },
    { href: "/admin/institutions", label: "المؤسسات والحسابات", icon: Building2 },
    { href: "/admin/plans", label: "الباقات والإيرادات", icon: Wallet },
  ],
};

export function RoleShell({
  expectedRole,
  children,
}: {
  expectedRole: Me["role"];
  children: React.ReactNode;
}) {
  const nav = NAV[expectedRole];
  const router = useRouter();
  const pathname = usePathname();
  const [me, setMe] = useState<Me | null>(null);
  const [failed, setFailed] = useState(false);
  const [notes, setNotes] = useState<Note[]>([]);
  const [openNotes, setOpenNotes] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    setFailed(false);
    api<{ user: Me | null }>("/api/auth/me")
      .then((d) => {
        if (!alive) return;
        if (!d.user) {
          router.replace("/login");
          return;
        }
        if (d.user.role !== expectedRole) {
          router.replace(ROLE_HOME[d.user.role]);
          return;
        }
        setMe(d.user);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [expectedRole, router, attempt]);

  // إعادة محاولة تلقائية محدودة إذا انقطع الاتصال لحظياً
  useEffect(() => {
    if (!failed || attempt >= 3) return;
    const id = setTimeout(() => setAttempt((a) => a + 1), 1200);
    return () => clearTimeout(id);
  }, [failed, attempt]);

  useEffect(() => {
    if (!me) return;
    api<{ items: Note[] }>("/api/notifications")
      .then((d) => setNotes(d.items))
      .catch(() => {});
  }, [me, pathname]);

  async function logout() {
    try {
      await api("/api/auth/logout", { method: "POST" });
    } catch {
      /* تجاهل: الخروج محلي دائماً */
    }
    stopMock();
    router.replace("/login");
  }

  async function toggleTheme() {
    const root = document.documentElement;
    const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    root.setAttribute("data-theme", next);
    try {
      localStorage.setItem("daftari-theme", next);
    } catch {
      /* ignore */
    }
  }

  async function markRead() {
    await api("/api/notifications", { method: "PATCH" }).catch(() => {});
    setNotes((prev) => prev.map((n) => ({ ...n, read: true })));
  }

  if (failed) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
        <span
          className="flex h-12 w-12 items-center justify-center rounded-full"
          style={{ background: "var(--danger-soft)", color: "var(--danger)" }}
        >
          <WifiOff size={22} />
        </span>
        <div>
          <p className="text-lg font-semibold">تعذّر الاتصال بالخادم</p>
          <p className="mt-1 text-sm text-muted">
            {attempt < 3
              ? "جارٍ إعادة المحاولة تلقائياً…"
              : "تحقّق من اتصالك بالشبكة ثم أعد المحاولة."}
          </p>
        </div>
        <div className="flex gap-2">
          <button className="btn btn-seal" onClick={() => setAttempt((a) => a + 1)}>
            إعادة المحاولة
          </button>
          <button className="btn btn-ghost" onClick={() => router.replace("/login")}>
            تسجيل الدخول من جديد
          </button>
        </div>
      </div>
    );
  }

  if (!me) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner label="جارٍ فتح دفترك…" />
      </div>
    );
  }

  const unread = notes.filter((n) => !n.read).length;
  const demo = isMockActive();
  const inst = me.institution;
  const showPending =
    expectedRole === "institution" && inst && inst.status !== "approved";

  const rail = (
    <div className="flex h-full flex-col bg-navy text-white">
      <div className="flex items-center gap-3 px-5 py-5">
        <LogoMark size={38} halo="var(--navy)" />
        <div className="leading-tight">
          <p
            className="text-lg font-bold"
            style={{ fontFamily: "var(--font-display)" }}
          >
            دفتري الرقمي
          </p>
          <p className="label-xs" style={{ color: "rgba(255,255,255,0.5)" }}>
            {ROLE_LABEL[expectedRole]}
          </p>
          {demo && (
            <span
              className="mt-1.5 inline-block rounded-full px-2 py-0.5 text-[0.65rem] font-bold"
              style={{ background: "var(--seal)", color: "#fff" }}
            >
              وضع تجريبي محلي
            </span>
          )}
        </div>
      </div>

      <nav className="mt-2 flex flex-col gap-1 px-2">
        {nav.map((item) => {
          const active = pathname === item.href;
          return (
            <Link key={item.href} href={item.href} className="rail-link" data-active={active}>
              <item.icon size={17} className="shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto px-4 pb-5">
        <button
          onClick={() => setOpenNotes(true)}
          className="mb-3 flex w-full items-center justify-between gap-2 border border-white/15 px-3 py-2 text-sm transition hover:border-white/40"
        >
          <span className="flex items-center gap-2">
            <Bell size={15} /> الإشعارات
          </span>
          {unread > 0 && (
            <span
              className="tnum flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[0.7rem] font-bold"
              style={{ background: "var(--seal)" }}
            >
              {unread}
            </span>
          )}
        </button>

        <div className="border-t border-white/15 pt-3">
          <p className="truncate text-sm font-semibold">{me.fullName}</p>
          <p className="tnum truncate text-xs text-white/55" dir="ltr">
            {inst ? inst.name : me.phone}
          </p>
          <div className="mt-3 flex gap-2">
            <button
              onClick={toggleTheme}
              className="btn btn-sm flex-1 border border-white/20 text-white/80 hover:border-white/50"
              aria-label="تبديل الوضع الليلي"
            >
              <Moon size={14} />
              ليلي
            </button>
            <button
              onClick={logout}
              className="btn btn-sm flex-1 border border-white/20 text-white/80 hover:border-white/50"
            >
              <LogOut size={14} /> خروج
            </button>
          </div>

          {demo && (
            <button
              onClick={() => {
                resetMockData();
                window.location.reload();
              }}
              className="mt-2 w-full text-[0.7rem] text-white/45 underline underline-offset-2 transition hover:text-white/80"
            >
              إعادة ضبط البيانات التجريبية
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen lg:flex">
      {/* الشريط الجانبي — كعب الدفتر على اليمين */}
      <aside
        className="relative hidden lg:block lg:w-64 lg:shrink-0"
        style={{ position: "sticky", top: 0, height: "100vh" }}
      >
        <div className="absolute inset-0">{rail}</div>
        <div
          className="pointer-events-none absolute inset-y-0 left-0 w-px"
          style={{
            backgroundImage:
              "repeating-linear-gradient(to bottom, rgba(255,255,255,0.35) 0 5px, transparent 5px 11px)",
          }}
        />
      </aside>

      {/* رأس الجوال */}
      <div className="sticky top-0 z-40 bg-navy text-white lg:hidden">
        <div className="flex items-center justify-between px-4 py-3">
          <span className="flex items-center gap-2">
            <LogoMark size={30} halo="var(--navy)" />
            <span className="text-base font-bold" style={{ fontFamily: "var(--font-display)" }}>
              دفتري الرقمي
            </span>
          </span>
          <span className="flex gap-2">
            <button
              onClick={() => setOpenNotes(true)}
              className="relative border border-white/20 p-2"
              aria-label="الإشعارات"
            >
              <Bell size={16} />
              {unread > 0 && (
                <span
                  className="absolute -top-1.5 -left-1.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[0.6rem] font-bold"
                  style={{ background: "var(--seal)" }}
                >
                  {unread}
                </span>
              )}
            </button>
            <button
              onClick={logout}
              className="border border-white/20 p-2"
              aria-label="تسجيل الخروج"
            >
              <LogOut size={16} />
            </button>
          </span>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-2 pb-2">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="flex shrink-0 items-center gap-2 px-3 py-2 text-sm"
              style={{
                background: pathname === item.href ? "rgba(255,255,255,0.12)" : "transparent",
                borderTop: `2px solid ${pathname === item.href ? "var(--seal)" : "transparent"}`,
              }}
            >
              <item.icon size={15} /> {item.label}
            </Link>
          ))}
        </nav>
      </div>

      <main className="grain relative min-w-0 flex-1">
        <div className="ledger-lines pointer-events-none absolute inset-0 opacity-40" />
        <div className="relative z-10 px-5 py-7 sm:px-8 lg:px-12 lg:py-10">
          {showPending && (
            <div
              className="mb-6 border-r-4 px-4 py-3 text-sm leading-relaxed"
              style={{
                borderColor: inst?.status === "rejected" ? "var(--danger)" : "var(--warn)",
                background: inst?.status === "rejected" ? "var(--danger-soft)" : "var(--warnsoft)",
                color: "var(--ink)",
              }}
            >
              <strong className="font-semibold">
                {inst?.status === "rejected" ? "رُفض طلب انضمام مؤسستكم" : "حساب المؤسسة قيد المراجعة"}
              </strong>{" "}
              {inst?.status === "rejected"
                ? `— السبب: ${inst?.rejectReason ?? "لم يُذكر"}`
                : "— لم تُفعّل ميزات الحساب بعد (طلب التحقق، نشر المواعيد). يراجع الملف مدير المنصة."}
            </div>
          )}
          {me.frozen && (
            <div
              className="mb-6 border-r-4 px-4 py-3 text-sm"
              style={{ borderColor: "var(--danger)", background: "var(--danger-soft)" }}
            >
              حسابك مجمّد حالياً. تواصل مع إدارة المنصة لإعادة التفعيل.
            </div>
          )}
          {children}
        </div>
      </main>

      <Modal
        open={openNotes}
        onClose={() => {
          setOpenNotes(false);
          markRead();
        }}
        title="الإشعارات"
        eyebrow="داخل التطبيق فقط — بدون رسائل نصية"
      >
        {notes.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted">لا توجد إشعارات حتى الآن.</p>
        ) : (
          <ul className="divide-y divide-[var(--line)]">
            {notes.slice(0, 12).map((n) => (
              <li key={n.id} className="flex gap-3 py-3">
                <span
                  className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                  style={{ background: n.read ? "var(--rule)" : "var(--seal)" }}
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{n.title}</p>
                  <p className="mt-0.5 text-sm leading-relaxed text-muted">{n.body}</p>
                  <p className="tnum mt-1 text-xs text-muted">{formatDate(n.createdAt)}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
        <button className="btn btn-ghost mt-4 w-full" onClick={() => setOpenNotes(false)}>
          <X size={14} /> إغلاق
        </button>
      </Modal>
    </div>
  );
}
