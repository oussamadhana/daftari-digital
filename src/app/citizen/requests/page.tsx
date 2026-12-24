"use client";

import { useCallback, useEffect, useState } from "react";
import { Ban, History, ScanFace, ShieldCheck, Stamp } from "lucide-react";
import { api } from "@/lib/client";
import {
  CATEGORY_LABEL,
  CHANNEL_LABEL,
  DISCLAIMER,
  type DocCategory,
} from "@/lib/constants";
import { clock, formatDate, timeUntil } from "@/lib/format";
import { Badge, Empty, ErrorNote, PageHeader, Spinner } from "@/components/ui";

type Row = {
  id: number;
  institutionName: string;
  institutionType: string;
  category: DocCategory;
  reason: string | null;
  channel: string;
  status: "pending" | "approved" | "rejected" | "expired";
  createdAt: string;
  expiresAt: string | null;
  decidedAt: string | null;
  stampedAt: string | null;
  documentTitle: string | null;
};

const TABS = [
  { key: "all", label: "الكل" },
  { key: "approved", label: "تحقق ناجح" },
  { key: "rejected", label: "رفض تلقائي" },
  { key: "expired", label: "منتهية" },
] as const;

export default function VerificationLogPage() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("all");
  const [, force] = useState(0);

  const load = useCallback(() => {
    api<{ items: Row[] }>("/api/requests")
      .then((d) => setRows(d.items))
      .catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);
  useEffect(() => {
    const id = setInterval(() => force((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, []);

  if (error) return <ErrorNote onRetry={load}>{error}</ErrorNote>;
  if (!rows) return <Spinner label="جارٍ فتح سجل عمليات التحقق…" />;

  const filtered = rows.filter((r) => (tab === "all" ? true : r.status === tab));
  const live = rows.filter(
    (r) => r.status === "approved" && r.expiresAt && timeUntil(r.expiresAt) > 0,
  ).length;

  return (
    <div>
      <PageHeader
        eyebrow="سجل عمليات التحقق"
        title="من فحص بطاقتك وماذا رأى"
        description={`التحقق يتم حضورياً أمام الموظف بمسح رمز QR أو تمرير البطاقة، والنتيجة فورية. يُسجَّل هنا كل فحص: المؤسسة، الوثيقة التي ظهرت فقط، ومدة الاطلاع.${live ? ` لديك ${live} جلسة اطلاع سارية الآن.` : ""}`}
      />

      <div className="mb-4 flex gap-1.5 overflow-x-auto pb-1">
        {TABS.map((t) => {
          const n = t.key === "all" ? rows.length : rows.filter((r) => r.status === t.key).length;
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className="btn btn-sm shrink-0"
              style={{
                background: active ? "var(--navy)" : "var(--surface)",
                color: active ? "#fff" : "var(--muted)",
                border: "1px solid var(--line)",
              }}
            >
              {t.label} ({n})
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="panel">
          <Empty
            icon={<ScanFace size={34} />}
            title="لا عمليات في هذا التصنيف"
            hint="حين تمسح مؤسسة معتمدة بطاقتك أمام الموظف تُسجَّل العملية هنا فوراً، مع اسم المؤسسة والوثيقة التي ظهرت فقط."
          />
        </div>
      ) : (
        <div className="panel overflow-hidden">
          <div className="hidden border-b border-line bg-surface2 px-4 py-2.5 md:grid md:grid-cols-[1.4fr_1fr_9rem_7rem]">
            <span className="label-xs">المؤسسة والوثيقة</span>
            <span className="label-xs">الطريقة</span>
            <span className="label-xs">التاريخ</span>
            <span className="label-xs">الحالة</span>
          </div>
          <ul className="divide-y divide-[var(--line)]">
            {filtered.map((r) => {
              const left = r.status === "approved" && r.expiresAt ? timeUntil(r.expiresAt) : 0;
              const rejected = r.status === "rejected";
              return (
                <li
                  key={r.id}
                  className="grid gap-2 px-4 py-3.5 md:grid-cols-[1.4fr_1fr_9rem_7rem] md:items-center"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{r.institutionName}</p>
                    <p className="truncate text-xs text-muted">
                      {r.documentTitle
                        ? `ظهرت: ${r.documentTitle}`
                        : r.reason ?? CATEGORY_LABEL[r.category]}
                    </p>
                    <p className="truncate text-[0.7rem] text-muted">
                      {r.institutionType} · {CATEGORY_LABEL[r.category]}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 text-xs text-muted">
                    <History size={13} />
                    {CHANNEL_LABEL[r.channel] ?? r.channel}
                  </div>

                  <div className="tnum text-xs text-muted">
                    {formatDate(r.createdAt)}
                    {left > 0 && (
                      <span
                        className="mt-1 block text-xs font-bold"
                        style={{ color: "var(--seal)" }}
                        dir="ltr"
                      >
                        متبقٍ {clock(left)}
                      </span>
                    )}
                  </div>

                  <div>
                    {rejected ? (
                      <Badge tone="danger">
                        <Ban size={11} /> رفض تلقائي
                      </Badge>
                    ) : r.status === "approved" ? (
                      left > 0 ? (
                        <Badge tone="seal">
                          <ShieldCheck size={11} /> جلسة سارية
                        </Badge>
                      ) : (
                        <Badge tone="neutral">أُغلق الاطلاع</Badge>
                      )
                    ) : r.status === "pending" ? (
                      <Badge tone="warn">معلّق</Badge>
                    ) : (
                      <Badge tone="neutral">منتهية</Badge>
                    )}
                    {r.stampedAt && (
                      <span className="mt-1 flex items-center gap-1 text-[0.7rem] font-semibold text-seal">
                        <Stamp size={11} /> مصادق عليها
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div
        className="mt-5 border-r-4 px-4 py-3 text-xs leading-relaxed text-muted"
        style={{ borderColor: "var(--seal)", background: "var(--seal-soft)" }}
      >
        <strong className="font-semibold">الخصوصية:</strong> الموظف لا يرى إلا الوثيقة المطلوبة
        لوظيفته (مثلاً شهادة التأمين فقط، أو شهادة التسجيل فقط، أو الوصفة فقط). بقية وثائقك تبقى
        مخفية، والاطلاع يُغلق تلقائياً بعد 15 دقيقة.
      </div>

      <p className="mt-6 text-xs leading-relaxed text-muted">{DISCLAIMER}</p>
    </div>
  );
}
