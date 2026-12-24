"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowLeft, CheckCircle2, FileCheck2, Paperclip, XCircle } from "lucide-react";
import { api } from "@/lib/client";
import { formatDate } from "@/lib/format";
import { Badge, Empty, ErrorNote, Modal, PageHeader, Spinner, Stat } from "@/components/ui";
import { useToast } from "@/components/toast";

export type AdminInst = {
  id: number;
  userId: number | null;
  kind: "private" | "public";
  name: string;
  type: string;
  wilaya: string;
  address: string | null;
  proPhone: string;
  managerName: string;
  rc: string | null;
  nif: string | null;
  chamberNo: string | null;
  attachmentName: string | null;
  attachmentData: string | null;
  status: "pending" | "approved" | "rejected";
  plan: string;
  monthlyFee: number;
  creditBalance: number;
  rejectReason: string | null;
  frozen: boolean;
  createdAt: string;
};

export type AdminData = {
  stats: {
    citizens: number;
    institutions: number;
    pending: number;
    requests: number;
    liveGrants: number;
    appointments: number;
    documents: number;
  };
  pending: AdminInst[];
  institutions: AdminInst[];
  billing: {
    revenue: {
      total: number;
      annual: number;
      recurring: number;
      transactional: number;
      activeSources: number;
      sources: { key: string; title: string; monthly: number; share: number }[];
    };
    mrr: number;
    subscriptions: number;
    premiumRevenue: number;
    freeInstitutions: number;
    segments: { key: string; label: string; count: number; revenue: number }[];
  };
};

export default function AdminHome() {
  const toast = useToast();
  const [data, setData] = useState<AdminData | null>(null);
  const [error, setError] = useState("");
  const [detail, setDetail] = useState<AdminInst | null>(null);
  const [rejecting, setRejecting] = useState<AdminInst | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api<AdminData>("/api/admin")
      .then(setData)
      .catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  async function approve(inst: AdminInst) {
    setBusy(true);
    try {
      await api("/api/admin", { method: "POST", body: { action: "approve", institutionId: inst.id } });
      toast.push("success", `اعتُمدت «${inst.name}» وتفعّلت ميزات حسابها فوراً.`);
      setDetail(null);
      load();
    } catch (e) {
      toast.push("error", e instanceof Error ? e.message : "تعذّر الاعتماد");
    } finally {
      setBusy(false);
    }
  }

  async function reject() {
    if (!rejecting || reason.trim().length < 5) return;
    setBusy(true);
    try {
      await api("/api/admin", {
        method: "POST",
        body: { action: "reject", institutionId: rejecting.id, reason: reason.trim() },
      });
      toast.push("info", "رُفض الطلب، وسيظهر السبب للمؤسسة داخل التطبيق.");
      setRejecting(null);
      setReason("");
      load();
    } catch (e) {
      toast.push("error", e instanceof Error ? e.message : "تعذّر الرفض");
    } finally {
      setBusy(false);
    }
  }

  if (error) return <ErrorNote onRetry={load}>{error}</ErrorNote>;
  if (!data) return <Spinner label="جارٍ فتح لوحة الإدارة…" />;

  return (
    <div>
      <PageHeader
        eyebrow="لوحة مدير المنصة"
        title="المراجعة والاعتماد"
        description="ملفات المؤسسات الخاصة بانتظار القرار، مع ملخّص نشاط المنصة لحظياً."
      />

      <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
        <div className="panel flex flex-wrap items-center gap-6 p-5">
          <Stat value={data.stats.citizens} label="مواطن مسجّل" />
          <Stat value={data.stats.institutions} label="مؤسسة" tone="var(--navy)" />
        </div>
        <div className="panel p-5">
          <Stat
            value={data.stats.pending}
            label="طلب اعتماد معلّق"
            tone={data.stats.pending ? "var(--warn)" : "var(--seal)"}
          />
          <p className="mt-3 text-xs text-muted">
            تُراجع المرفقات (RC / NIF / رقم القيد) قبل القرار.
          </p>
        </div>
        <div className="panel p-5">
          <Stat value={data.stats.requests} label="عملية تحقق بالبطاقة" tone="var(--navy)" />
          <p className="tnum mt-3 text-xs text-muted">
            {data.stats.liveGrants} جلسة فحص سارية الآن · {data.stats.appointments} موعد محجوز ·{" "}
            {data.stats.documents} وثيقة
          </p>
        </div>
        <div className="panel p-5">
          <Stat
            value={`${data.billing.revenue.total.toLocaleString("en-US").replace(/,/g, " ")} د.ج`}
            label="أرباح متوقعة شهرياً (9 مصادر)"
            tone="var(--seal)"
          />
          <p className="tnum mt-3 text-xs text-muted">
            متكرر {data.billing.revenue.recurring.toLocaleString("en-US").replace(/,/g, " ")} ·
            حسب الاستعمال {data.billing.revenue.transactional.toLocaleString("en-US").replace(/,/g, " ")} ·{" "}
            {data.billing.freeInstitutions} مؤسسة عمومية مجانية
          </p>
          <Link href="/admin/plans" className="btn btn-ghost btn-sm mt-3">
            نموذج الربح ومصادر الدخل <ArrowLeft size={14} />
          </Link>
        </div>
      </div>

      <section className="mt-6 panel p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="label-xs">أهم مصادر الدخل</p>
            <h2 className="mt-1 text-xl">الإيراد الشهري لكل مصدر ({data.billing.revenue.activeSources} مصادر)</h2>
          </div>
          <Link href="/admin/plans" className="btn btn-outline btn-sm">
            التفاصيل الكاملة <ArrowLeft size={14} />
          </Link>
        </div>
        <ul className="mt-4 space-y-2.5">
          {data.billing.revenue.sources.map((s, i) => (
            <li key={s.key} className="flex items-center gap-3 text-sm">
              <span
                className="tnum flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[0.7rem] font-bold"
                style={{ background: "var(--seal-soft)", color: "var(--seal)" }}
              >
                {i + 1}
              </span>
              <span className="min-w-0 flex-1 truncate">{s.title}</span>
              <span className="tnum shrink-0 text-xs text-muted">{s.share}%</span>
              <span className="tnum w-28 shrink-0 text-left font-semibold">
                {s.monthly.toLocaleString("en-US").replace(/,/g, " ")} د.ج
              </span>
            </li>
          ))}
        </ul>
        <p className="tnum mt-4 border-t border-line pt-3 text-xs text-muted">
          القطاع العام للدولة (بلديات، دوائر، محاكم، جامعات، مستشفيات عمومية، مراكز تكوين مهني): مجاني
          100% — إيراده 0 د.ج.
        </p>
      </section>

      <section className="mt-8">
        <div className="mb-3 flex items-center justify-between border-b border-line pb-3">
          <p className="label-xs">طلبات المؤسسات الخاصة ({data.pending.length})</p>
          <span className="text-xs text-muted">الحالة الافتراضية: قيد المراجعة</span>
        </div>

        {data.pending.length === 0 ? (
          <div className="panel">
            <Empty
              icon={<FileCheck2 size={32} />}
              title="لا طلبات انتظار"
              hint="كل ملفات المؤسسات الخاصة تمت مراجعتها. ستظهر هنا فور تسجيل مؤسسة جديدة."
            />
          </div>
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {data.pending.map((inst) => (
              <motion.article
                key={inst.id}
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="panel p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-lg leading-snug">{inst.name}</h3>
                      <Badge tone="warn">قيد المراجعة</Badge>
                    </div>
                    <p className="text-xs text-muted">
                      {inst.type} · {inst.wilaya} · مسؤول: {inst.managerName}
                    </p>
                  </div>
                  <span className="tnum shrink-0 text-xs text-muted">
                    {formatDate(inst.createdAt)}
                  </span>
                </div>

                <dl className="tnum mt-3 grid grid-cols-2 gap-x-4 text-xs" dir="auto">
                  {inst.rc && (
                    <div className="flex justify-between border-b border-line py-1">
                      <dt className="text-muted">RC</dt>
                      <dd className="font-semibold">{inst.rc}</dd>
                    </div>
                  )}
                  {inst.nif && (
                    <div className="flex justify-between border-b border-line py-1">
                      <dt className="text-muted">NIF</dt>
                      <dd className="font-semibold">{inst.nif}</dd>
                    </div>
                  )}
                  {inst.chamberNo && (
                    <div className="flex justify-between border-b border-line py-1">
                      <dt className="text-muted">القيد</dt>
                      <dd className="font-semibold">{inst.chamberNo}</dd>
                    </div>
                  )}
                  <div className="flex justify-between border-b border-line py-1">
                    <dt className="text-muted">الهاتف المهني</dt>
                    <dd className="font-semibold">{inst.proPhone}</dd>
                  </div>
                </dl>

                <div className="mt-3 flex flex-wrap gap-2">
                  <button className="btn btn-outline btn-sm" onClick={() => setDetail(inst)}>
                    <Paperclip size={14} /> مراجعة الملف والمرفق
                  </button>
                  <button className="btn btn-seal btn-sm" onClick={() => approve(inst)}>
                    <CheckCircle2 size={14} /> اعتماد
                  </button>
                  <button
                    className="btn btn-danger btn-sm"
                    onClick={() => {
                      setRejecting(inst);
                      setReason("");
                    }}
                  >
                    <XCircle size={14} /> رفض
                  </button>
                </div>
              </motion.article>
            ))}
          </div>
        )}
      </section>

      {/* تفاصيل الملف */}
      <Modal
        open={!!detail}
        onClose={() => setDetail(null)}
        eyebrow={detail ? `${detail.type} · ${detail.wilaya}` : ""}
        title={detail?.name ?? ""}
        width="42rem"
      >
        {detail && (
          <div>
            <dl className="grid gap-x-6 text-sm sm:grid-cols-2">
              {[
                ["المسؤول المباشر", detail.managerName],
                ["الهاتف المهني", detail.proPhone],
                ["العنوان", detail.address],
                ["رقم السجل التجاري", detail.rc],
                ["رقم التعريف الجبائي", detail.nif],
                ["رقم القيد / القرار", detail.chamberNo],
                ["تاريخ التسجيل", formatDate(detail.createdAt)],
              ].map(([k, v]) => (
                <div key={String(k)} className="flex justify-between gap-3 border-b border-line py-1.5">
                  <dt className="shrink-0 text-muted">{k}</dt>
                  <dd className="tnum truncate text-left font-medium">{v ?? "—"}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-4">
              <p className="label-xs mb-2">المرفق الإلزامي</p>
              {detail.attachmentData ? (
                detail.attachmentData.startsWith("data:application/pdf") ? (
                  <a
                    href={detail.attachmentData}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-outline w-full"
                  >
                    <Paperclip size={15} /> فتح {detail.attachmentName}
                  </a>
                ) : (
                  <img
                    src={detail.attachmentData}
                    alt={detail.attachmentName ?? "المرفق"}
                    className="max-h-72 w-full rounded-sm border object-contain"
                    style={{ borderColor: "var(--line)", background: "var(--surface2)" }}
                  />
                )
              ) : (
                <p className="text-sm text-muted">لا مرفق.</p>
              )}
              <p className="mt-1 text-xs text-muted">{detail.attachmentName}</p>
            </div>

            <div className="mt-5 flex gap-2">
              <button className="btn btn-seal flex-1" onClick={() => approve(detail)} disabled={busy}>
                <CheckCircle2 size={15} /> اعتماد الحساب
              </button>
              <button
                className="btn btn-danger"
                onClick={() => {
                  setRejecting(detail);
                  setDetail(null);
                  setReason("");
                }}
              >
                <XCircle size={15} /> رفض
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* سبب الرفض */}
      <Modal
        open={!!rejecting}
        onClose={() => setRejecting(null)}
        eyebrow="قرار رفض"
        title={`رفض «${rejecting?.name ?? ""}»`}
      >
        <p className="mb-3 text-sm leading-relaxed text-muted">
          يظهر هذا السبب للمؤسسة داخل التطبيق، ويمكنها إعادة الإرسال بعد التصحيح.
        </p>
        <textarea
          className="input"
          rows={4}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="مثال: المرفق غير واضح أو لا يطابق رقم السجل التجاري المُدخل."
          required
        />
        <div className="mt-4 flex gap-2">
          <button
            className="btn btn-danger flex-1"
            onClick={reject}
            disabled={busy || reason.trim().length < 5}
          >
            {busy ? "جارٍ الإرسال…" : "تأكيد الرفض"}
          </button>
          <button className="btn btn-ghost" onClick={() => setRejecting(null)}>
            تراجع
          </button>
        </div>
      </Modal>
    </div>
  );
}
