"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  BarChart3,
  BadgeDollarSign,
  Building2,
  Check,
  Clock3,
  FileSignature,
  Globe2,
  Landmark,
  Layers,
  Megaphone,
  PlugZap,
  RefreshCw,
  Sparkles,
  Stamp,
  Ticket,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { api } from "@/lib/client";
import { CITIZEN_PREMIUM, formatMoney, planLabel, SEGMENT_LIST } from "@/lib/billing";
import { CADENCE_LABEL, PUBLIC_FREE_NOTE } from "@/lib/revenue";
import type { RevenueModel, RevenueSource } from "@/lib/revenue";
import { Badge, Empty, ErrorNote, Field, PageHeader, Spinner, Stat } from "@/components/ui";
import { useToast } from "@/components/toast";

const ICONS: Record<string, typeof Wallet> = {
  verify_packs: PlugZap,
  contract_notary: FileSignature,
  queue_subs: Ticket,
  pharmacy_dispense: Stamp,
  citizen_premium: Sparkles,
  expat_remote: Globe2,
  enterprise_api: Layers,
  featured: Megaphone,
  reports: BarChart3,
};

type BillingRow = {
  id: number;
  name: string;
  type: string;
  kind: "private" | "public";
  status: "pending" | "approved" | "rejected";
  plan: string;
  monthlyFee: number;
  creditBalance: number;
  segment: string;
  verifications: number;
  included: number;
  extra: number;
  total: number;
};

type Billing = {
  rows: BillingRow[];
  segments: { key: string; label: string; count: number; revenue: number }[];
  revenue: RevenueModel;
  mrr: number;
  subscriptions: number;
  overage: number;
  premiumRevenue: number;
  premiumCitizens: number;
  freeInstitutions: number;
  verificationsThisMonth: number;
};

export default function AdminPlansPage() {
  const toast = useToast();
  const [billing, setBilling] = useState<Billing | null>(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<number | null>(null);
  const [draft, setDraft] = useState({ plan: "company", monthlyFee: 9900, creditBalance: 0 });
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api<{ billing: Billing }>("/api/admin")
      .then((d) => setBilling(d.billing))
      .catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  async function savePlan(id: number) {
    setBusy(true);
    try {
      await api("/api/admin", {
        method: "POST",
        body: {
          action: "setPlan",
          institutionId: id,
          plan: draft.plan,
          monthlyFee: Number(draft.monthlyFee),
          creditBalance: Number(draft.creditBalance),
        },
      });
      toast.push("success", "حُدّثت باقة المؤسسة وقيمة اشتراكها.");
      setEditing(null);
      load();
    } catch (e) {
      toast.push("error", e instanceof Error ? e.message : "تعذّر التحديث");
    } finally {
      setBusy(false);
    }
  }

  if (error) return <ErrorNote onRetry={load}>{error}</ErrorNote>;
  if (!billing) return <Spinner label="جارٍ تحميل نموذج الإيرادات…" />;

  const rev = billing.revenue;
  const maxSource = Math.max(1, ...rev.sources.map((s) => s.monthly));
  const privateRows = billing.rows.filter((r) => r.kind === "private");

  return (
    <div>
      <PageHeader
        eyebrow="نموذج الربح ومصادر الدخل"
        title="القطاع العام مجاني، وتسعة مصادر دخل من القطاع الخاص"
        description={PUBLIC_FREE_NOTE}
        actions={
          <>
            <Link href="/admin" className="btn btn-ghost">
              لوحة المراجعة <ArrowLeft size={14} />
            </Link>
            <Link href="/plans" className="btn btn-ghost">
              صفحة التعريف <ArrowLeft size={14} />
            </Link>
            <button className="btn btn-outline" onClick={load}>
              <RefreshCw size={15} /> تحديث
            </button>
          </>
        }
      />

      {/* الإجماليات */}
      <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr_1fr_1fr]">
        <section className="panel p-5">
          <p className="label-xs">إجمالي الأرباح المتوقعة شهرياً</p>
          <div className="mt-3">
            <Stat value={formatMoney(rev.total)} label="من 9 مصادر دخل" />
          </div>
          <p className="tnum mt-3 text-xs text-muted">
            ما يعادل {formatMoney(rev.annual)} سنوياً · إيراد القطاع العام: 0 د.ج
          </p>
        </section>
        <section className="panel p-5">
          <Stat value={formatMoney(rev.recurring)} label="إيراد متكرر (اشتراكات وعقود)" tone="var(--navy)" />
          <p className="tnum mt-3 text-xs text-muted">
            {Math.round((rev.recurring / rev.total) * 100)}% من الإجمالي
          </p>
        </section>
        <section className="panel p-5">
          <Stat value={formatMoney(rev.transactional)} label="إيراد حسب الاستعمال" tone="var(--warn)" />
          <p className="tnum mt-3 text-xs text-muted">
            {Math.round((rev.transactional / rev.total) * 100)}% من الإجمالي
          </p>
        </section>
        <section className="panel p-5">
          <Stat value={rev.activeSources} label="مصدر دخل نشط (من 9)" tone="var(--seal)" />
          <p className="tnum mt-3 text-xs text-muted">
            {billing.freeInstitutions} مؤسسة عمومية مجانية · {billing.premiumCitizens} مشترك مميز
          </p>
        </section>
      </div>

      {/* قاعدة القطاع العام */}
      <section
        className="mt-6 rounded-sm border-r-4 p-5"
        style={{ borderColor: "var(--seal)", background: "var(--seal-soft)" }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <Landmark size={17} style={{ color: "var(--seal)" }} />
          <p className="label-xs">القاعدة الثابتة</p>
          <Badge tone="seal">مجاني 100%</Badge>
        </div>
        <h2 className="mt-1 text-2xl">القطاع العام للدولة لا يدفع شيئاً</h2>
        <p className="mt-2 max-w-4xl text-sm leading-relaxed text-muted">
          {PUBLIC_FREE_NOTE} الربح يأتي بالكامل من القطاع الخاص والخدمات الإضافية للمواطن، ولا يمكن
          في النظام إسناد باقة مدفوعة لأي مؤسسة عمومية.
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {["البلديات", "الدوائر", "المحاكم", "الجامعات", "المستشفيات العمومية", "مراكز التكوين المهني"].map(
            (x) => (
              <span key={x} className="badge badge-seal">
                {x}
              </span>
            ),
          )}
        </div>
      </section>

      {/* ترتيب المصادر بحسب الإيراد */}
      <section className="mt-8">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3 border-b border-line pb-3">
          <div>
            <p className="label-xs">توزيع الإيراد</p>
            <h2 className="mt-1 text-2xl">المصادر التسعة مرتّبة بحسب الإيراد الشهري</h2>
          </div>
          <span className="text-xs text-muted">أرقام تجريبية للعرض</span>
        </div>

        <div className="panel p-5">
          <ul className="space-y-4">
            {[...rev.sources]
              .sort((a, b) => b.monthly - a.monthly)
              .map((s) => (
                <li key={s.key}>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className="tnum flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[0.7rem] font-bold"
                        style={{ background: "var(--seal-soft)", color: "var(--seal)" }}
                      >
                        {s.rank}
                      </span>
                      <span className="truncate font-semibold">{s.title}</span>
                    </span>
                    <span className="tnum shrink-0 text-muted">
                      <span className="font-bold text-ink">{formatMoney(s.monthly)}</span> · {s.share}%
                    </span>
                  </div>
                  <div
                    className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full"
                    style={{ background: "var(--surface2)" }}
                  >
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${(s.monthly / maxSource) * 100}%` }}
                      transition={{ duration: 0.7, ease: "easeOut" }}
                      className="h-full rounded-full"
                      style={{
                        background: s.cadence === "usage" ? "var(--navy)" : "var(--seal)",
                      }}
                    />
                  </div>
                </li>
              ))}
          </ul>
          <div className="mt-5 flex flex-wrap gap-4 border-t border-line pt-3 text-xs text-muted">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-6 rounded-full" style={{ background: "var(--seal)" }} /> إيراد
              متكرر
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-6 rounded-full" style={{ background: "var(--navy)" }} /> إيراد
              حسب الاستعمال
            </span>
          </div>
        </div>
      </section>

      {/* بطاقات المصادر التسعة */}
      <section className="mt-8">
        <div className="mb-3 border-b border-line pb-3">
          <p className="label-xs">تفاصيل كل مصدر</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {rev.sources.map((s) => (
            <SourceCard key={s.key} source={s} />
          ))}
        </div>
      </section>

      {/* القراءة الحقيقية الحالية */}
      <section className="mt-8 panel p-5">
        <div className="flex flex-wrap items-center gap-2">
          <TrendingUp size={16} style={{ color: "var(--seal)" }} />
          <p className="label-xs">القراءة الفعلية للمنصة الآن</p>
        </div>
        <h2 className="mt-1 text-xl">أرقام مباشرة من قاعدة البيانات</h2>
        <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="border-r-2 pr-3" style={{ borderColor: "var(--navy)" }}>
            <p className="tnum text-2xl font-bold">{billing.verificationsThisMonth}</p>
            <p className="label-xs mt-1">عملية تحقق هذا الشهر</p>
          </div>
          <div className="border-r-2 pr-3" style={{ borderColor: "var(--seal)" }}>
            <p className="tnum text-2xl font-bold">{privateRows.filter((r) => r.status === "approved").length}</p>
            <p className="label-xs mt-1">مؤسسة خاصة مفعّلة</p>
          </div>
          <div className="border-r-2 pr-3" style={{ borderColor: "var(--seal)" }}>
            <p className="tnum text-2xl font-bold">{formatMoney(billing.subscriptions)}</p>
            <p className="label-xs mt-1">اشتراكات محصّلة شهرياً</p>
          </div>
          <div className="border-r-2 pr-3" style={{ borderColor: "var(--warn)" }}>
            <p className="tnum text-2xl font-bold">{formatMoney(billing.overage)}</p>
            <p className="label-xs mt-1">رصيد عمليات إضافية</p>
          </div>
        </div>
        <p className="mt-4 text-xs leading-relaxed text-muted">
          بطاقات المصادر التسعة أعلاه تعرض أرقاماً تجريبية للعرض (Demo) تُحفظ في وحدة نموذج الإيراد؛
          أما هذه المؤشرات فتُحسب مباشرة من عمليات المنصة الحقيقية.
        </p>
      </section>

      {/* القطاع الخاص: باقات وفواتير */}
      <section className="mt-8">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3 border-b border-line pb-3">
          <div>
            <p className="label-xs">القطاع الخاص</p>
            <h2 className="mt-1 text-2xl">باقات المؤسسات وفواتير الشهر</h2>
          </div>
          <span className="text-xs text-muted">
            العملية المشمولة في الباقة مجانية، وما زاد يُحسب كرصيد
          </span>
        </div>

        {privateRows.length === 0 ? (
          <div className="panel">
            <Empty
              icon={<Wallet size={30} />}
              title="لا مؤسسات خاصة بعد"
              hint="عند اعتماد مؤسسة خاصة تُسند لها باقة تلقائياً حسب نشاطها."
            />
          </div>
        ) : (
          <div className="panel overflow-x-auto">
            <table className="w-full min-w-[52rem] text-sm">
              <thead>
                <tr className="border-b border-line bg-surface2 text-right">
                  <th className="label-xs px-4 py-2.5">المؤسسة</th>
                  <th className="label-xs px-4 py-2.5">الباقة</th>
                  <th className="label-xs px-4 py-2.5">الاشتراك</th>
                  <th className="label-xs px-4 py-2.5">عمليات الشهر</th>
                  <th className="label-xs px-4 py-2.5">إضافي</th>
                  <th className="label-xs px-4 py-2.5">فاتورة الشهر</th>
                  <th className="label-xs px-4 py-2.5">إجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {privateRows.map((r) => (
                  <tr key={r.id} style={{ opacity: r.status === "approved" ? 1 : 0.6 }}>
                    <td className="px-4 py-2.5">
                      <span className="block font-semibold">{r.name}</span>
                      <span className="block text-xs text-muted">
                        {r.type}
                        {r.status !== "approved" && " · غير مفعّلة"}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      {editing === r.id ? (
                        <select
                          className="input"
                          value={draft.plan}
                          onChange={(e) => setDraft({ ...draft, plan: e.target.value })}
                        >
                          <option value="company">الشركات والتأمينات</option>
                          <option value="clinic">العيادات والمخابر والصيدليات</option>
                          <option value="freelance">الموثقون والمحامون</option>
                        </select>
                      ) : (
                        <Badge tone={r.status === "approved" ? "seal" : "neutral"}>
                          {planLabel(r.plan)}
                        </Badge>
                      )}
                    </td>
                    <td className="tnum px-4 py-2.5">
                      {editing === r.id ? (
                        <input
                          className="input tnum"
                          type="number"
                          min={0}
                          value={draft.monthlyFee}
                          onChange={(e) => setDraft({ ...draft, monthlyFee: Number(e.target.value) })}
                        />
                      ) : (
                        formatMoney(r.monthlyFee)
                      )}
                    </td>
                    <td className="tnum px-4 py-2.5 text-muted">
                      {r.verifications}
                      {r.included > 0 && (
                        <span className="block text-xs">من {r.included} مشمولة</span>
                      )}
                    </td>
                    <td className="tnum px-4 py-2.5 text-muted">
                      {r.extra > 0 ? `${r.extra} عملية` : "—"}
                      {r.plan === "company" && (
                        <span className="block text-xs">رصيد: {r.creditBalance}</span>
                      )}
                    </td>
                    <td className="tnum px-4 py-2.5 font-bold" style={{ color: "var(--seal)" }}>
                      {formatMoney(r.total)}
                    </td>
                    <td className="px-4 py-2.5">
                      {editing === r.id ? (
                        <span className="flex gap-2">
                          <button
                            className="btn btn-seal btn-sm"
                            disabled={busy}
                            onClick={() => savePlan(r.id)}
                          >
                            حفظ
                          </button>
                          <button className="btn btn-ghost btn-sm" onClick={() => setEditing(null)}>
                            إلغاء
                          </button>
                        </span>
                      ) : (
                        <button
                          className="btn btn-ghost btn-sm"
                          onClick={() => {
                            setEditing(r.id);
                            setDraft({
                              plan: r.plan === "free" ? "company" : r.plan,
                              monthlyFee: r.monthlyFee,
                              creditBalance: r.creditBalance,
                            });
                          }}
                        >
                          تعديل الباقة
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* الباقات المرجعية */}
      <section className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {SEGMENT_LIST.map((seg) => {
          const stat = billing.segments.find((s) => s.key === seg.key);
          return (
            <article key={seg.key} className="panel p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="label-xs">{seg.free ? "مجاني" : "مدفوع"}</p>
                <Badge tone={seg.free ? "seal" : "neutral"}>{stat?.count ?? 0} حساب</Badge>
              </div>
              <h3 className="mt-1 text-lg leading-snug">{seg.label}</h3>
              <p className="tnum mt-2 text-sm font-bold" style={{ color: "var(--seal)" }}>
                {seg.price}
              </p>
              <ul className="mt-3 space-y-1.5">
                {seg.features.slice(0, 3).map((f) => (
                  <li key={f} className="flex items-start gap-2 text-xs leading-relaxed text-muted">
                    <Check size={13} className="mt-0.5 shrink-0" style={{ color: "var(--seal)" }} />
                    {f}
                  </li>
                ))}
              </ul>
            </article>
          );
        })}
      </section>

      <div className="panel mt-6 p-5">
        <Field
          label="ملاحظة"
          hint="تُطبَّق الباقات تلقائياً عند اعتماد مؤسسة خاصة حسب نشاطها، والقطاع العام يبقى مجانياً دائماً"
        >
          <p className="text-sm leading-relaxed text-muted">
            نموذج الربح مبني على القطاع الخاص والخدمات الإضافية: باقات شحن الرصيد والتحقق الفوري،
            عمولة توثيق العقود، اشتراكات الطوابير والمواعيد، رسوم الصرف والربط للصيدليات والمخابر،
            الباقة المميزة للمواطن، خدمات المغتربين، ربط API السنوي للشركات، الظهور المميز، وتقارير
            الأداء. الأرقام المعروضة تقديرية للنسخة الأولى ({CITIZEN_PREMIUM.price} للباقة المميزة
            مثالاً) وتُضبط لاحقاً بقرار السلطة الوصية.
          </p>
        </Field>
      </div>
    </div>
  );
}

function SourceCard({ source }: { source: RevenueSource }) {
  const Icon = ICONS[source.key] ?? BadgeDollarSign;
  return (
    <article className="panel flex flex-col p-5">
      <div className="flex items-start justify-between gap-3">
        <span
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm"
          style={{ background: "var(--seal-soft)", color: "var(--seal)" }}
        >
          <Icon size={19} />
        </span>
        <span className="flex items-center gap-2">
          <Badge tone={source.cadence === "usage" ? "neutral" : "seal"}>
            <Clock3 size={11} /> {CADENCE_LABEL[source.cadence]}
          </Badge>
          <span
            className="tnum flex h-6 w-6 items-center justify-center rounded-full text-[0.7rem] font-bold"
            style={{ background: "var(--surface2)", color: "var(--muted)" }}
          >
            {source.rank}
          </span>
        </span>
      </div>

      <h3 className="mt-3 text-lg leading-snug">{source.title}</h3>
      <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
        <Building2 size={12} /> {source.audience}
      </p>

      <p className="mt-3 border-r-2 pr-3 text-sm font-semibold" style={{ borderColor: "var(--seal)" }}>
        {source.pricing}
      </p>
      <p className="mt-1 text-xs leading-relaxed text-muted">{source.model}</p>

      <ul className="mt-3 space-y-1.5">
        {source.components.map((c) => (
          <li
            key={c.label}
            className="tnum flex items-center justify-between gap-3 border-b border-line py-1 text-xs"
            dir="rtl"
          >
            <span className="text-muted">{c.label}</span>
            <span className="font-semibold">
              {c.count.toLocaleString("en-US").replace(/,/g, " ")} ×{" "}
              {c.unitPrice.toLocaleString("en-US").replace(/,/g, " ")}
            </span>
          </li>
        ))}
      </ul>

      <p className="mt-3 text-xs leading-relaxed text-muted">{source.detail}</p>

      <div
        className="mt-auto flex items-end justify-between gap-3 border-t border-line pt-3"
        style={{ marginTop: "auto" }}
      >
        <span className="label-xs">{source.cadence === "annual" ? "سنوياً" : "شهرياً"}</span>
        <span className="text-right">
          <span
            className="tnum block text-xl font-bold"
            style={{ fontFamily: "var(--font-display)", color: "var(--seal)" }}
          >
            {formatMoney(source.amount)}
          </span>
          {source.cadence === "annual" && (
            <span className="tnum block text-[0.7rem] text-muted">
              ≈ {formatMoney(source.monthly)} شهرياً
            </span>
          )}
          <span className="tnum block text-[0.7rem] text-muted">
            {source.share}% من الإجمالي
          </span>
        </span>
      </div>
    </article>
  );
}
