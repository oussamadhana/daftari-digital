"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Ban,
  Building2,
  Clock,
  Eye,
  FileText,
  History,
  Nfc,
  QrCode,
  ScanLine,
  Search,
  Stamp,
  Wallet,
} from "lucide-react";
import { api } from "@/lib/client";
import {
  CATEGORIES,
  CATEGORY_LABEL,
  CHANNEL_LABEL,
  DISCLAIMER,
  type DocCategory,
} from "@/lib/constants";
import { planLabel } from "@/lib/billing";
import { formatDate } from "@/lib/format";
import { CountdownRing } from "@/components/CountdownRing";
import { Badge, Empty, ErrorNote, Spinner, Stat } from "@/components/ui";
import { useToast } from "@/components/toast";

type SessionDoc = {
  id: number;
  title: string;
  number: string | null;
  issuedAt: string | null;
  expiresAt: string | null;
  authority: string | null;
  paperPlace: string | null;
  notes: string | null;
  fileData: string | null;
  fileName: string | null;
  verifiedBy: string | null;
};

type Grant = {
  id: number;
  citizenName: string;
  category: DocCategory;
  reason: string | null;
  channel: string;
  expiresAt: string;
  stampedAt: string | null;
  document: SessionDoc | null;
};

type Sent = {
  id: number;
  citizenName: string;
  category: DocCategory;
  status: "pending" | "approved" | "rejected" | "expired";
  channel: string;
  reason: string | null;
  createdAt: string;
  expiresAt: string | null;
};

type Log = {
  id: number;
  citizenName: string;
  category: DocCategory;
  action: string;
  createdAt: string;
};

type InstInfo = {
  name: string;
  type: string;
  kind: "private" | "public";
  plan: string;
  monthlyFee: number;
  creditBalance: number;
};

type Data = {
  grants: Grant[];
  sent: Sent[];
  logs: Log[];
  approved: boolean;
  institution: InstInfo | null;
};

type DemoCard = { cardNumber: string; fullName: string; frozen: boolean };
type Outcome =
  | { kind: "ok"; title: string; detail: string }
  | { kind: "rejected"; title: string; detail: string };

/** أمثلة الوثائق الأكثر طلباً حسب نوع المؤسسة */
const SECTOR_HINTS: Record<string, DocCategory[]> = {
  "جامعة": ["certificate", "identity", "medical"],
  "مركز تكوين مهني": ["certificate", "identity"],
  "مستشفى عمومي": ["medical", "identity", "certificate"],
  "بلدية": ["identity", "certificate", "administrative"],
  "محكمة": ["identity", "contract", "certificate"],
  "محكمة إدارية": ["identity", "contract", "certificate"],
  "صيدلية": ["medical", "identity"],
  "عيادة خاصة": ["medical", "identity"],
  "مخبر طبي": ["medical", "identity"],
  "شركة": ["identity", "vehicle", "certificate"],
  "موثق": ["contract", "identity", "certificate"],
  "محامي": ["contract", "identity", "certificate"],
};

export default function InstitutionHome() {
  const toast = useToast();
  const [data, setData] = useState<Data | null>(null);
  const [cards, setCards] = useState<DemoCard[]>([]);
  const [error, setError] = useState("");

  const [card, setCard] = useState("");
  const [category, setCategory] = useState<DocCategory>("identity");
  const [reason, setReason] = useState("");
  const [channel, setChannel] = useState<"qr" | "nfc" | "manual">("qr");
  const [scanning, setScanning] = useState<null | "qr" | "nfc">(null);
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [previewDoc, setPreviewDoc] = useState<SessionDoc | null>(null);
  const cardIndex = useRef(0);

  const load = useCallback(() => {
    api<Data>("/api/requests?scope=institution")
      .then(setData)
      .catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    load();
    const id = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, 20000);
    return () => clearInterval(id);
  }, [load]);

  useEffect(() => {
    api<{ items: DemoCard[] }>("/api/demo/cards")
      .then((d) => setCards(d.items))
      .catch(() => setCards([]));
  }, []);

  const hints = SECTOR_HINTS[data?.institution?.type ?? ""] ?? ["identity", "certificate", "medical"];

  async function verify(opts: { cardNumber: string; channel: "qr" | "nfc" | "manual" }) {
    setBusy(true);
    setOutcome(null);
    try {
      const res = await api<{
        ok: boolean;
        rejected?: boolean;
        missing?: boolean;
        reason?: string;
        citizenName?: string;
        session?: { citizenName: string; document: { title: string } | null };
      }>("/api/requests", {
        method: "POST",
        body: {
          cardNumber: opts.cardNumber,
          category,
          channel: opts.channel,
          reason: reason.trim() || undefined,
        },
      });

      if (res.ok && res.session) {
        setOutcome({
          kind: "ok",
          title: `${res.session.citizenName} — ${CATEGORY_LABEL[category]}`,
          detail: `ظهرت للموظف الوثيقة المطلوبة فقط: «${res.session.document?.title ?? CATEGORY_LABEL[category]}». الجلسة صالحة 15 دقيقة ثم تُغلق تلقائياً.`,
        });
        toast.push("success", "تم التحقق فوراً: الوثيقة المطلوبة فقط ظاهرة أمامك.");
        setReason("");
        load();
      } else {
        setOutcome({
          kind: "rejected",
          title: res.rejected
            ? `رفض تلقائي — ${res.citizenName ?? "مواطن"}`
            : `لا توجد وثيقة مطلوبة — ${res.citizenName ?? "مواطن"}`,
          detail: res.reason ?? "تعذّر إتمام الفحص",
        });
        toast.push("error", res.reason ?? "تعذّر إتمام الفحص");
        load();
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "تعذّر إتمام الفحص";
      setOutcome({ kind: "rejected", title: "تعذّر إتمام الفحص", detail: message });
      toast.push("error", message);
    } finally {
      setBusy(false);
    }
  }

  /** محاكاة مسح رمز QR أو تمرير البطاقة: النتيجة تظهر فوراً */
  function simulateScan(kind: "qr" | "nfc") {
    if (busy || scanning) return;
    const pool = cards.filter((c) => !c.frozen);
    const fallback = cards[0]?.cardNumber ?? "DFT-2026-3391";
    const pick = pool.length
      ? pool[cardIndex.current % pool.length].cardNumber
      : fallback;
    cardIndex.current += 1;
    setChannel(kind);
    setScanning(kind);
    setOutcome(null);
    setTimeout(() => {
      setScanning(null);
      setCard(pick ?? fallback);
      void verify({ cardNumber: pick ?? fallback, channel: kind });
    }, 900);
  }

  async function stamp(grant: Grant) {
    try {
      await api(`/api/requests/${grant.id}`, { method: "POST", body: { action: "stamp" } });
      toast.push("success", "خُتمت الوثيقة: أصبحت «مصادق عليها» لدى المواطن.");
      load();
    } catch (err) {
      toast.push("error", err instanceof Error ? err.message : "تعذّر الختم");
    }
  }

  async function revoke(grant: Grant) {
    try {
      await api(`/api/requests/${grant.id}`, { method: "POST", body: { action: "revoke" } });
      toast.push("info", "أُغلق الاطلاع قبل موعده.");
      load();
    } catch (err) {
      toast.push("error", err instanceof Error ? err.message : "تعذّر الإغلاق");
    }
  }

  if (error) return <ErrorNote onRetry={load}>{error}</ErrorNote>;
  if (!data) return <Spinner label="جارٍ فتح واجهة المؤسسة…" />;

  const locked = !data.approved;
  const inst = data.institution;

  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="label-xs">واجهة المؤسسة المعتمدة</p>
          <h1 className="mt-2 text-3xl leading-tight sm:text-[2.4rem]">التحقق الفوري بالبطاقة</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
            المواطن حاضر أمامك: امسح رمز QR أو مرّر بطاقته، اختر الوثيقة المطلوبة، وتحصل على النتيجة
            في نفس اللحظة — الوثيقة المطلوبة فقط، دون أي طلب معلّق عن بُعد.
          </p>
        </div>
        <Badge tone={locked ? "warn" : "seal"}>
          {locked ? "الحساب قيد المراجعة" : "الحساب معتمد ونشط"}
        </Badge>
      </div>

      {/* بطاقة الباقة */}
      {inst && (
        <div className="mb-5 flex flex-wrap items-center gap-x-6 gap-y-2 border-r-4 px-4 py-3 text-sm"
          style={{
            borderColor: inst.kind === "public" ? "var(--seal)" : "var(--navy)",
            background: inst.kind === "public" ? "var(--seal-soft)" : "var(--surface2)",
          }}
        >
          <span className="flex items-center gap-2 font-semibold">
            <Wallet size={15} />
            {inst.kind === "public" ? "القطاع العام — مجاني 100%" : planLabel(inst.plan)}
          </span>
          {inst.kind === "private" && (
            <>
              <span className="tnum text-muted">
                الاشتراك الشهري: {inst.monthlyFee.toLocaleString("en-US").replace(/,/g, " ")} د.ج
              </span>
              {inst.plan === "company" && (
                <span className="tnum text-muted">رصيد عمليات التحقق: {inst.creditBalance}</span>
              )}
            </>
          )}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[23rem_1fr]">
        {/* الماسح */}
        <section className="panel h-fit p-5 xl:sticky xl:top-6">
          <div className="flex items-center gap-2">
            <ScanLine size={17} style={{ color: "var(--seal)" }} />
            <p className="label-xs">محاكاة مسح / تمرير البطاقة</p>
          </div>
          <h2 className="mt-1 text-2xl">افحص الآن</h2>

          {/* زرّا المحاكاة */}
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              type="button"
              className="btn btn-seal flex-col gap-1 py-3"
              disabled={busy || locked || scanning !== null}
              onClick={() => simulateScan("qr")}
            >
              <QrCode size={20} />
              <span className="text-xs font-semibold">
                {scanning === "qr" ? "جارٍ المسح…" : "مسح رمز QR"}
              </span>
            </button>
            <button
              type="button"
              className="btn btn-navy flex-col gap-1 py-3"
              disabled={busy || locked || scanning !== null}
              onClick={() => simulateScan("nfc")}
            >
              <Nfc size={20} />
              <span className="text-xs font-semibold">
                {scanning === "nfc" ? "جارٍ القراءة…" : "تمرير البطاقة"}
              </span>
            </button>
          </div>

          {/* شاشة المسح */}
          <div
            className="relative mt-3 flex h-24 items-center justify-center overflow-hidden rounded-sm border"
            style={{
              borderColor: "var(--line)",
              background: "var(--surface2)",
            }}
          >
            {scanning ? (
              <>
                <span
                  className="tnum text-xs font-semibold"
                  style={{ color: "var(--seal)" }}
                >
                  {scanning === "qr" ? "جارٍ قراءة رمز QR من البطاقة…" : "جارٍ قراءة شريحة NFC…"}
                </span>
                <motion.span
                  className="absolute inset-x-0 h-0.5"
                  style={{ background: "var(--seal)" }}
                  animate={{ top: ["12%", "86%", "12%"] }}
                  transition={{ duration: 1.1, repeat: Infinity, ease: "easeInOut" }}
                />
              </>
            ) : (
              <span className="px-4 text-center text-xs leading-relaxed text-muted">
                {card ? (
                  <>
                    آخر بطاقة:{" "}
                    <span className="tnum font-semibold text-ink" dir="ltr">
                      {card}
                    </span>
                  </>
                ) : (
                  "اضغط «مسح رمز QR» أو «تمرير البطاقة» — أو أدخل الرمز يدوياً بالأسفل."
                )}
              </span>
            )}
          </div>

          {/* نوع الوثيقة المطلوبة */}
          <div className="mt-4">
            <span className="field-label">الوثيقة المطلوبة (واحدة فقط)</span>
            <select
              className="input"
              value={category}
              onChange={(e) => setCategory(e.target.value as DocCategory)}
              disabled={locked}
            >
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {hints.map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => setCategory(h)}
                  className="badge cursor-pointer"
                  style={{
                    background: category === h ? "var(--seal)" : "var(--surface2)",
                    color: category === h ? "#fff" : "var(--muted)",
                    border: "1px solid var(--line)",
                  }}
                >
                  {CATEGORY_LABEL[h]}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3">
            <span className="field-label">سبب الفحص (اختياري)</span>
            <input
              className="input"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="التحقق من شهادة التأمين"
              disabled={locked}
            />
          </div>

          {/* إدخال يدوي */}
          <div className="mt-4 border-t border-line pt-4">
            <span className="field-label">أو إدخال رمز البطاقة يدوياً</span>
            <div className="flex gap-2">
              <input
                className="input tnum"
                dir="ltr"
                value={card}
                onChange={(e) => setCard(e.target.value)}
                placeholder="DFT-2026-3391"
                disabled={locked}
              />
              <button
                type="button"
                className="btn btn-outline shrink-0"
                disabled={busy || locked || !card.trim()}
                onClick={() => verify({ cardNumber: card.trim(), channel: "manual" })}
              >
                {busy ? "…" : "تحقق"}
              </button>
            </div>
            <p className="mt-2 text-[0.7rem] leading-relaxed text-muted">
              البطاقة المجمّدة من صاحبها تُرفض تلقائياً، ولا تظهر أي وثيقة عند الرفض.
            </p>
          </div>

          {locked && (
            <p className="mt-3 text-xs leading-relaxed text-muted">
              الميزات معطّلة حتى يعتمد مدير المنصة ملف مؤسستكم.
            </p>
          )}
        </section>

        {/* النتيجة والجلسات */}
        <div className="min-w-0">
          {/* نتيجة آخر فحص */}
          <AnimatePresence>
            {outcome && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="mb-4 flex items-start gap-3 border-r-4 px-4 py-3"
                style={{
                  borderColor: outcome.kind === "ok" ? "var(--seal)" : "var(--danger)",
                  background: outcome.kind === "ok" ? "var(--seal-soft)" : "var(--danger-soft)",
                }}
              >
                {outcome.kind === "ok" ? (
                  <Stamp size={18} style={{ color: "var(--seal)" }} className="mt-0.5 shrink-0" />
                ) : (
                  <Ban size={18} style={{ color: "var(--danger)" }} className="mt-0.5 shrink-0" />
                )}
                <div className="min-w-0">
                  <p className="text-sm font-bold">{outcome.title}</p>
                  <p className="mt-0.5 text-sm leading-relaxed text-muted">{outcome.detail}</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="mb-3 flex items-center justify-between border-b border-line pb-3">
            <p className="label-xs">جلسات الفحص السارية ({data.grants.length})</p>
            <span className="text-xs text-muted">الاطلاع 15 دقيقة ثم يُغلق تلقائياً</span>
          </div>

          <div className="space-y-3">
            <AnimatePresence initial={false}>
              {data.grants.map((g) => (
                <motion.article
                  key={g.id}
                  layout
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  className="panel overflow-hidden"
                >
                  <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-start">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="seal">تحقق فوري ناجح</Badge>
                        <Badge tone="neutral">{CHANNEL_LABEL[g.channel] ?? g.channel}</Badge>
                        <span className="label-xs">{CATEGORY_LABEL[g.category]}</span>
                        {g.stampedAt && <Badge tone="neutral">خُتمت</Badge>}
                      </div>
                      <h3 className="mt-2 flex items-center gap-2 text-xl">
                        <Building2 size={16} className="text-muted" />
                        {g.citizenName}
                      </h3>
                      {g.reason && <p className="text-xs text-muted">{g.reason}</p>}

                      {g.document ? (
                        <div className="mt-3 border-r-2 pr-3" style={{ borderColor: "var(--seal)" }}>
                          <p className="text-sm font-semibold">{g.document.title}</p>
                          <p className="tnum text-xs text-muted" dir="auto">
                            {g.document.number
                              ? `الرقم: ${g.document.number}`
                              : CATEGORY_LABEL[g.category]}
                            {g.document.authority ? ` · ${g.document.authority}` : ""}
                          </p>
                          <p className="mt-1 text-xs text-muted">
                            النسخة الورقية: {g.document.paperPlace ?? "غير محددة"}
                          </p>
                          {g.document.notes && (
                            <p className="mt-1 text-xs text-muted">{g.document.notes}</p>
                          )}
                          {g.document.fileData &&
                            (g.document.fileData.startsWith("data:application/pdf") ? (
                              <a
                                href={g.document.fileData}
                                target="_blank"
                                rel="noreferrer"
                                className="btn btn-ghost btn-sm mt-2"
                              >
                                <FileText size={14} /> فتح المرفق
                              </a>
                            ) : (
                              <button
                                className="btn btn-ghost btn-sm mt-2"
                                onClick={() => setPreviewDoc(g.document)}
                              >
                                <Eye size={14} /> معاينة المرفق
                              </button>
                            ))}
                        </div>
                      ) : (
                        <p className="mt-3 text-sm text-muted">
                          لا توجد وثيقة من هذا التصنيف لدى المواطن.
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 flex-row items-center gap-4 sm:flex-col sm:items-end">
                      <CountdownRing expiresAt={g.expiresAt} />
                      <div className="flex gap-2">
                        <button
                          className="btn btn-seal btn-sm"
                          onClick={() => stamp(g)}
                          disabled={!!g.stampedAt}
                        >
                          <Stamp size={14} /> {g.stampedAt ? "خُتمت" : "ختم: مصادق عليها"}
                        </button>
                        <button className="btn btn-ghost btn-sm" onClick={() => revoke(g)}>
                          إغلاق
                        </button>
                      </div>
                    </div>
                  </div>
                </motion.article>
              ))}
            </AnimatePresence>

            {data.grants.length === 0 && (
              <div className="panel">
                <Empty
                  icon={<Search size={32} />}
                  title="لا جلسات فحص سارية"
                  hint="امسح بطاقة المواطن الحاضر أمامك، وستظهر الوثيقة المطلوبة هنا فوراً — ولن ترى أي وثيقة أخرى."
                />
              </div>
            )}
          </div>

          {/* الإحصاءات الصغيرة */}
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <div className="panel p-4">
              <Stat value={data.sent.length} label="عملية فحص" tone="var(--navy)" />
            </div>
            <div className="panel p-4">
              <Stat
                value={data.sent.filter((s) => s.status === "rejected").length}
                label="رفض تلقائي / لا وثيقة"
                tone="var(--danger)"
              />
            </div>
            <div className="panel p-4">
              <Stat
                value={data.sent.filter((s) => s.status === "approved").length}
                label="تحقق ناجح"
                tone="var(--seal)"
              />
            </div>
          </div>

          {/* آخر عمليات الفحص */}
          <section className="mt-8">
            <div className="mb-3 flex items-center gap-2 border-b border-line pb-3">
              <History size={15} className="text-muted" />
              <p className="label-xs">آخر عمليات الفحص ({data.sent.length})</p>
            </div>
            {data.sent.length === 0 ? (
              <p className="py-4 text-sm text-muted">لا عمليات بعد.</p>
            ) : (
              <div className="panel overflow-hidden">
                <ul className="divide-y divide-[var(--line)]">
                  {data.sent.slice(0, 8).map((s) => (
                    <li
                      key={s.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="truncate font-semibold">{s.citizenName}</span>
                        <span className="text-muted">· {CATEGORY_LABEL[s.category]}</span>
                      </span>
                      <span className="flex items-center gap-2">
                        <Badge
                          tone={
                            s.status === "approved"
                              ? "seal"
                              : s.status === "rejected"
                                ? "danger"
                                : s.status === "pending"
                                  ? "warn"
                                  : "neutral"
                          }
                        >
                          {s.status === "approved"
                            ? "ناجح"
                            : s.status === "rejected"
                              ? "مرفوض"
                              : s.status === "pending"
                                ? "معلّق"
                                : "منتهي"}
                        </Badge>
                        <span className="hidden text-xs text-muted sm:inline">
                          {CHANNEL_LABEL[s.channel] ?? s.channel}
                        </span>
                        <span className="tnum text-xs text-muted">{formatDate(s.createdAt)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* سجل التحقق */}
          <section className="mt-8">
            <div className="mb-3 flex items-center gap-2 border-b border-line pb-3">
              <Clock size={15} className="text-muted" />
              <p className="label-xs">سجل التحقق الخاص بالمؤسسة</p>
            </div>
            {data.logs.length === 0 ? (
              <p className="py-4 text-sm text-muted">لا نشاط مسجّل بعد.</p>
            ) : (
              <div className="panel overflow-hidden">
                <ul className="divide-y divide-[var(--line)]">
                  {data.logs.map((l) => (
                    <li
                      key={l.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm"
                    >
                      <span className="flex items-center gap-2">
                        <span className="font-semibold">{l.citizenName}</span>
                        <span className="text-muted">· {CATEGORY_LABEL[l.category]}</span>
                      </span>
                      <span className="text-xs text-muted">{l.action}</span>
                      <span className="tnum text-xs text-muted">{formatDate(l.createdAt)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* معاينة المرفق */}
      {previewDoc?.fileData && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          onClick={() => setPreviewDoc(null)}
        >
          <div className="absolute inset-0 bg-[#071a33]/70" />
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            className="relative z-10 max-h-[86vh] max-w-3xl overflow-auto bg-surface p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={previewDoc.fileData}
              alt={previewDoc.title}
              className="max-h-[70vh] w-full object-contain"
            />
            <div className="mt-3 flex items-center justify-between gap-3">
              <span className="text-sm font-semibold">{previewDoc.title}</span>
              <button className="btn btn-ghost btn-sm" onClick={() => setPreviewDoc(null)}>
                إغلاق
              </button>
            </div>
          </motion.div>
        </div>
      )}

      <p className="mt-8 border-t border-line pt-4 text-xs leading-relaxed text-muted">
        {DISCLAIMER}
      </p>
    </div>
  );
}
