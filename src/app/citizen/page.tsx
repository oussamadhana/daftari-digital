"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowLeftCircle,
  BadgeCheck,
  CalendarCheck,
  FileStack,
  FileWarning,
  LockOpen,
  ScanFace,
  Snowflake,
  Sparkles,
  Stamp,
} from "lucide-react";
import { api } from "@/lib/client";
import {
  CATEGORY_LABEL,
  CHANNEL_LABEL,
  DISCLAIMER,
  type DocCategory,
} from "@/lib/constants";
import { CITIZEN_PREMIUM } from "@/lib/billing";
import { clock, formatDate, timeUntil } from "@/lib/format";
import { DigitalCard } from "@/components/DigitalCard";
import { Badge, Empty, ErrorNote, Modal, PageHeader, Spinner, Stat } from "@/components/ui";
import { useToast } from "@/components/toast";

type Check = {
  id: number;
  institutionName: string;
  institutionType: string;
  category: DocCategory;
  channel: string;
  reason: string | null;
  status: "pending" | "approved" | "rejected" | "expired";
  createdAt: string;
  expiresAt: string | null;
  stampedAt: string | null;
  documentTitle: string | null;
};

type Overview = {
  user: {
    fullName: string;
    cardNumber: string;
    frozen: boolean;
    dob: string | null;
    idNumber: string | null;
    phone: string;
  };
  premium: boolean;
  stats: { documents: number; expiring: number; checks: number; appointments: number };
  alerts: {
    id: number;
    title: string;
    category: DocCategory;
    expiresAt: string;
    days: number | null;
  }[];
  checks: Check[];
  appointments: {
    id: number;
    ticket: string;
    status: string;
    day: string;
    time: string;
    service: string;
    institutionName: string;
    position: number | null;
    peopleAhead: number | null;
  }[];
  recentDocs: {
    id: number;
    title: string;
    category: DocCategory;
    verifiedBy: string | null;
    expiresAt: string | null;
  }[];
};

export default function CitizenHome() {
  const toast = useToast();
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState("");
  const [confirmFreeze, setConfirmFreeze] = useState(false);
  const [busy, setBusy] = useState(false);
  const [, force] = useState(0);

  const load = useCallback(() => {
    api<Overview>("/api/overview")
      .then(setData)
      .catch((e) => setError(e.message));
  }, []);

  // تحديث دوري: عمليات الفحص الواردة تظهر فوراً دون إعادة تحميل الصفحة
  useEffect(() => {
    load();
    const id = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, 30000);
    const tick = setInterval(() => force((n) => n + 1), 1000);
    return () => {
      clearInterval(id);
      clearInterval(tick);
    };
  }, [load]);

  async function toggleFreeze() {
    if (!data) return;
    setBusy(true);
    try {
      await api("/api/profile", { method: "PATCH", body: { frozen: !data.user.frozen } });
      setData({ ...data, user: { ...data.user, frozen: !data.user.frozen } });
      toast.push(
        "success",
        !data.user.frozen
          ? "تم تجميد البطاقة فوراً — أي محاولة فحص من مؤسسة ستُرفض تلقائياً."
          : "أُلغي التجميد — بطاقتك تقبل التحقق الفوري من جديد.",
      );
      setConfirmFreeze(false);
    } catch (e) {
      toast.push("error", e instanceof Error ? e.message : "تعذّر تنفيذ العملية");
    } finally {
      setBusy(false);
    }
  }

  async function togglePremium() {
    if (!data) return;
    try {
      await api("/api/profile", { method: "PATCH", body: { premium: !data.premium } });
      setData({ ...data, premium: !data.premium });
      toast.push(
        "success",
        !data.premium
          ? `فُعّلت الباقة المميزة (${CITIZEN_PREMIUM.price}).`
          : "عدت إلى الباقة الأساسية المجانية.",
      );
    } catch (e) {
      toast.push("error", e instanceof Error ? e.message : "تعذّر تنفيذ العملية");
    }
  }

  if (error) return <ErrorNote onRetry={load}>{error}</ErrorNote>;
  if (!data) return <Spinner label="جارٍ فتح لوحة المواطن…" />;

  const firstName = data.user.fullName.split(" ")[0];
  const now = new Date();

  return (
    <div>
      <PageHeader
        eyebrow="لوحة المواطن"
        title={`مرحباً، ${firstName}`}
        description={`${formatDate(now.toISOString())} · ${data.stats.documents} وثيقة في محفظتك · ${data.stats.checks} عملية فحص بالبطاقة`}
        actions={
          <Link href="/citizen/documents" className="btn btn-outline">
            <FileStack size={16} /> محفظة الوثائق
          </Link>
        }
      />

      {/* البطاقة + التحكم */}
      <div className="grid gap-5 lg:grid-cols-[1.55fr_1fr]">
        <div>
          <DigitalCard
            fullName={data.user.fullName}
            cardNumber={data.user.cardNumber}
            frozen={data.user.frozen}
          />
          <p className="mt-3 text-xs leading-relaxed text-muted">
            اعرض رمز QR (أو مرّر البطاقة) أمام الموظف: يختار الوثيقة المطلوبة فتظهر له{" "}
            <strong className="text-ink">تلك الوثيقة وحدها فوراً</strong>. إن كانت البطاقة مجمّدة
            يُرفض الفحص تلقائياً.
          </p>
        </div>

        <section className="panel flex flex-col justify-between p-5">
          <div>
            <p className="label-xs">حماية الحساب</p>
            <h2 className="mt-1 text-2xl">تجميد فوري للبطاقة</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              عند الضياع: جمّد البطاقة فوراً. البطاقة المجمّدة{" "}
              <strong className="text-ink">لا تُظهر أي وثيقة</strong> ويُرفض كل فحص تلقائياً حتى
              تُلغي التجميد بنفسك.
            </p>
            <div className="mt-4">
              <Badge tone={data.user.frozen ? "danger" : "seal"}>
                {data.user.frozen ? (
                  <>
                    <Snowflake size={12} /> مجمّدة الآن
                  </>
                ) : (
                  <>
                    <LockOpen size={12} /> سارية وتقبل التحقق الفوري
                  </>
                )}
              </Badge>
            </div>
          </div>
          <button
            className={`btn mt-5 w-full ${data.user.frozen ? "btn-seal" : "btn-danger"}`}
            onClick={() => setConfirmFreeze(true)}
          >
            {data.user.frozen ? (
              <>
                <LockOpen size={16} /> إلغاء التجميد
              </>
            ) : (
              <>
                <Snowflake size={16} /> تجميد البطاقة فوراً
              </>
            )}
          </button>
        </section>
      </div>

      {/* تنبيهات الصلاحية */}
      {data.alerts.length > 0 && (
        <section
          className="mt-6 border-r-4 p-4 sm:p-5"
          style={{ borderColor: "var(--warn)", background: "var(--warnsoft)" }}
        >
          <div className="flex flex-wrap items-center gap-2">
            <AlertTriangle size={17} style={{ color: "var(--warn)" }} />
            <h2 className="text-lg" style={{ fontFamily: "var(--font-display)" }}>
              وثائق تحتاج انتباهك
            </h2>
            <span className="badge badge-warn">{data.alerts.length}</span>
          </div>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {data.alerts.map((a) => (
              <li
                key={a.id}
                className="flex items-start justify-between gap-3 border bg-surface px-3 py-2"
                style={{ borderColor: "var(--line)" }}
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{a.title}</span>
                  <span className="block text-xs text-muted">{CATEGORY_LABEL[a.category]}</span>
                </span>
                <span
                  className="tnum shrink-0 text-xs font-bold"
                  style={{ color: (a.days ?? -1) < 0 ? "var(--danger)" : "var(--warn)" }}
                >
                  {(a.days ?? 0) < 0 ? "منتهية" : a.days === 0 ? "اليوم" : `${a.days} يوم`}
                </span>
              </li>
            ))}
          </ul>
          <Link
            href="/citizen/documents"
            className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold"
            style={{ color: "var(--warn)" }}
          >
            <FileWarning size={15} /> إدارة الوثائق
          </Link>
        </section>
      )}

      {/* عمليات التحقق الفوري */}
      <section className="mt-8">
        <div className="mb-4 flex items-end justify-between gap-3 border-b border-line pb-3">
          <div>
            <p className="label-xs">التحقق الفوري بالبطاقة</p>
            <h2 className="mt-1 text-2xl">آخر عمليات الفحص</h2>
          </div>
          <Link href="/citizen/requests" className="btn btn-ghost btn-sm">
            السجل الكامل <ArrowLeft size={14} />
          </Link>
        </div>

        {data.checks.length === 0 ? (
          <div className="panel">
            <Empty
              icon={<ScanFace size={32} />}
              title="لم تُفحص بطاقتك بعد"
              hint="حين تمسح مؤسسة معتمدة بطاقتك أمام الموظف، تُسجَّل العملية هنا فوراً مع اسم المؤسسة والوثيقة التي ظهرت فقط."
            />
          </div>
        ) : (
          <ul className="panel divide-y divide-[var(--line)]">
            {data.checks.map((c) => {
              const left = c.status === "approved" && c.expiresAt ? timeUntil(c.expiresAt) : 0;
              const rejected = c.status === "rejected";
              return (
                <motion.li
                  key={c.id}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{c.institutionName}</p>
                    <p className="truncate text-xs text-muted">
                      {c.documentTitle
                        ? `الوثيقة التي ظهرت: ${c.documentTitle}`
                        : c.reason ?? CATEGORY_LABEL[c.category]}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {c.channel && !rejected && (
                      <Badge tone="neutral">{CHANNEL_LABEL[c.channel] ?? c.channel}</Badge>
                    )}
                    {rejected ? (
                      <Badge tone="danger">رفض تلقائي</Badge>
                    ) : c.status === "approved" ? (
                      left > 0 ? (
                        <Badge tone="seal">
                          جلسة سارية <span className="tnum">{clock(left)}</span>
                        </Badge>
                      ) : (
                        <Badge tone="neutral">أُغلق الاطلاع</Badge>
                      )
                    ) : (
                      <Badge tone="neutral">منتهية</Badge>
                    )}
                    {c.stampedAt && (
                      <span className="flex items-center gap-1 text-[0.7rem] font-semibold text-seal">
                        <Stamp size={11} /> مصادق عليها
                      </span>
                    )}
                    <span className="tnum text-xs text-muted">{formatDate(c.createdAt)}</span>
                  </div>
                </motion.li>
              );
            })}
          </ul>
        )}
      </section>

      {/* الإحصاءات + المواعيد */}
      <div className="mt-8 grid gap-5 lg:grid-cols-[1fr_1.2fr]">
        <section className="panel p-5">
          <p className="label-xs">خلاصة</p>
          <div className="mt-4 grid grid-cols-2 gap-5">
            <Stat value={data.stats.documents} label="وثيقة محفوظة" />
            <Stat value={data.stats.appointments} label="موعد محجوز" tone="var(--navy)" />
            <Stat
              value={data.stats.expiring}
              label="تنتهي خلال 30 يوماً"
              tone={data.stats.expiring ? "var(--warn)" : "var(--seal)"}
            />
            <Stat value={data.stats.checks} label="عملية فحص" tone="var(--navy)" />
          </div>
        </section>

        <section className="panel p-5">
          <div className="flex items-center justify-between gap-3">
            <p className="label-xs">الطوابير والمواعيد القادمة</p>
            <Link href="/citizen/appointments" className="btn btn-ghost btn-sm">
              كل المواعيد <ArrowLeft size={14} />
            </Link>
          </div>
          <ul className="mt-3 divide-y divide-[var(--line)]">
            {data.appointments.slice(0, 3).map((a) => (
              <li key={a.id} className="flex items-center gap-3 py-3">
                <span
                  className="flex h-10 w-14 shrink-0 flex-col items-center justify-center rounded-sm text-white"
                  style={{ background: "var(--navy)" }}
                >
                  <span className="tnum text-[0.65rem] leading-none opacity-70">{a.time}</span>
                  <span className="tnum text-[0.6rem] leading-none opacity-60">
                    {a.day.slice(5)}
                  </span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{a.institutionName}</span>
                  <span className="block truncate text-xs text-muted">
                    {a.service}
                    {a.position === 1
                      ? " · دورك الآن"
                      : a.position
                        ? ` · ترتيبك ${a.position} في الطابور`
                        : ""}
                  </span>
                </span>
                <span className="tnum shrink-0 text-sm font-bold" style={{ color: "var(--seal)" }}>
                  {a.ticket}
                </span>
              </li>
            ))}
            {data.appointments.length === 0 && (
              <li className="py-6 text-center text-sm text-muted">
                لا مواعيد محجوزة.{" "}
                <Link href="/citizen/appointments" className="link-underline font-semibold">
                  احجز الآن
                </Link>
              </li>
            )}
          </ul>
        </section>
      </div>

      {/* باقة المواطن */}
      <section className="panel mt-6 flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="label-xs">باقة المواطن</p>
          <h2 className="mt-1 flex items-center gap-2 text-xl">
            {data.premium ? (
              <>
                <BadgeCheck size={18} style={{ color: "var(--seal)" }} /> عضوية مميزة مفعّلة
              </>
            ) : (
              "الحساب الأساسي — مجاني دائماً"
            )}
          </h2>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted">
            {data.premium
              ? `تتمتع بمساحة تخزين أكبر وخدمات المغتربين عن بُعد (${CITIZEN_PREMIUM.price}).`
              : `كل ما تحتاجه من وثائق وبطاقة ومواعيد مجاني. يمكنك اختيارياً تفعيل مزايا إضافية (${CITIZEN_PREMIUM.price}): مساحة سحابية أكبر وخدمات المغتربين.`}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <button
            className={`btn ${data.premium ? "btn-outline" : "btn-seal"}`}
            onClick={togglePremium}
          >
            <Sparkles size={15} /> {data.premium ? "إلغاء الباقة المميزة" : "تفعيل الباقة المميزة"}
          </button>
          <Link href="/plans" className="btn btn-ghost">
            الباقات ومصادر الربح
          </Link>
        </div>
      </section>

      {/* آخر الوثائق */}
      {data.recentDocs.length > 0 && (
        <section className="mt-8">
          <div className="mb-3 flex items-center justify-between border-b border-line pb-3">
            <p className="label-xs">أضيفت مؤخراً</p>
            <Link href="/citizen/documents" className="btn btn-ghost btn-sm">
              محفظة الوثائق <ArrowLeftCircle size={14} />
            </Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {data.recentDocs.map((d) => (
              <motion.div
                key={d.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="panel flex items-start justify-between gap-3 p-4"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{d.title}</p>
                  <p className="mt-1 text-xs text-muted">{CATEGORY_LABEL[d.category]}</p>
                </div>
                {d.verifiedBy ? (
                  <Badge tone="seal">مصادق عليها</Badge>
                ) : (
                  <Badge tone="neutral">غير مصادق</Badge>
                )}
              </motion.div>
            ))}
          </div>
        </section>
      )}

      <p className="mt-10 border-t border-line pt-4 text-xs leading-relaxed text-muted">
        {DISCLAIMER}
      </p>

      <Modal
        open={confirmFreeze}
        onClose={() => setConfirmFreeze(false)}
        eyebrow="إجراء حرج"
        title={data.user.frozen ? "إلغاء تجميد البطاقة" : "تجميد البطاقة فوراً"}
      >
        <p className="text-sm leading-relaxed text-muted">
          {data.user.frozen ? (
            <>
              بعد إلغاء التجميد تقبل بطاقتك التحقق الفوري من جديد، وستظهر عمليات الفحص هنا لحظياً.
            </>
          ) : (
            <>
              سيُرفض <strong className="text-ink">كل</strong> فحص بالبطاقة تلقائياً ولن تظهر أي وثيقة
              لأي مؤسسة، وستبقى وثائقك ومواعيدك كما هي. يمكنك إلغاء التجميد في أي وقت.
            </>
          )}
        </p>
        <div className="mt-5 flex gap-2">
          <button
            className={`btn flex-1 ${data.user.frozen ? "btn-seal" : "btn-danger"}`}
            onClick={toggleFreeze}
            disabled={busy}
          >
            {busy ? "جارٍ التنفيذ…" : data.user.frozen ? "تأكيد إلغاء التجميد" : "تأكيد التجميد"}
          </button>
          <button className="btn btn-ghost" onClick={() => setConfirmFreeze(false)}>
            تراجع
          </button>
        </div>
      </Modal>

      <div className="mt-6 flex items-center gap-2 text-xs text-muted">
        <CalendarCheck size={14} /> تُحفظ المواعيد بتوقيت الجزائر، ويُسلَّم رقم التذكرة عند الحضور.
      </div>
    </div>
  );
}
