"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Eye,
  FilePlus2,
  FileText,
  Pencil,
  Search,
  ShieldCheck,
  Stamp,
  Trash2,
  X,
} from "lucide-react";
import { api } from "@/lib/client";
import { CATEGORIES, CATEGORY_LABEL, DISCLAIMER, type DocCategory } from "@/lib/constants";
import { daysLeft, formatDate } from "@/lib/format";
import { Badge, Empty, ErrorNote, Field, Modal, PageHeader, Spinner } from "@/components/ui";
import { useToast } from "@/components/toast";

type Doc = {
  id: number;
  category: DocCategory;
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
  verifiedAt: string | null;
};

const EMPTY = {
  category: "identity" as DocCategory,
  title: "",
  number: "",
  issuedAt: "",
  expiresAt: "",
  authority: "",
  paperPlace: "",
  notes: "",
};

export default function DocumentsPage() {
  const toast = useToast();
  const [docs, setDocs] = useState<Doc[] | null>(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<DocCategory | "all">("all");

  const [form, setForm] = useState<typeof EMPTY & { id?: number }>(EMPTY);
  const [file, setFile] = useState<{ name: string; data: string } | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const [preview, setPreview] = useState<Doc | null>(null);
  const [toDelete, setToDelete] = useState<Doc | null>(null);

  const load = useCallback(() => {
    api<{ items: Doc[] }>("/api/documents")
      .then((d) => setDocs(d.items))
      .catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  const filtered = useMemo(() => {
    if (!docs) return [];
    const q = query.trim();
    return docs.filter((d) => {
      if (filter !== "all" && d.category !== filter) return false;
      if (!q) return true;
      return [d.title, d.number, d.authority, d.notes, CATEGORY_LABEL[d.category]]
        .filter(Boolean)
        .some((v) => String(v).includes(q));
    });
  }, [docs, query, filter]);

  const expiring = useMemo(
    () =>
      (docs ?? [])
        .map((d) => ({ d, days: daysLeft(d.expiresAt) }))
        .filter((x) => x.days !== null && x.days <= 30)
        .sort((a, b) => (a.days ?? 0) - (b.days ?? 0)),
    [docs],
  );

  function openCreate() {
    setForm(EMPTY);
    setFile(null);
    setFormError("");
    setFormOpen(true);
  }

  function openEdit(d: Doc) {
    setForm({
      id: d.id,
      category: d.category,
      title: d.title,
      number: d.number ?? "",
      issuedAt: d.issuedAt ?? "",
      expiresAt: d.expiresAt ?? "",
      authority: d.authority ?? "",
      paperPlace: d.paperPlace ?? "",
      notes: d.notes ?? "",
    });
    setFile(d.fileData && d.fileName ? { name: d.fileName, data: d.fileData } : null);
    setFormError("");
    setFormOpen(true);
  }

  async function pickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 6_000_000) return setFormError("حجم الملف يتجاوز 6 ميغابايت");
    const data = await new Promise<string>((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(String(r.result));
      r.onerror = () => rej(new Error("تعذّرت قراءة الملف"));
      r.readAsDataURL(f);
    });
    setFile({ name: f.name, data });
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError("");
    try {
      const body = {
        ...form,
        fileData: file?.data ?? null,
        fileName: file?.name ?? null,
      };
      if (form.id) {
        await api(`/api/documents/${form.id}`, { method: "PATCH", body });
        toast.push("success", "حُفظت التعديلات على الوثيقة.");
      } else {
        await api("/api/documents", { method: "POST", body });
        toast.push("success", "أُضيفت الوثيقة إلى محفظتك.");
      }
      setFormOpen(false);
      load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "تعذّر الحفظ");
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!toDelete) return;
    try {
      await api(`/api/documents/${toDelete.id}`, { method: "DELETE" });
      toast.push("info", "حُذفت الوثيقة من محفظتك.");
      setToDelete(null);
      setPreview(null);
      load();
    } catch (err) {
      toast.push("error", err instanceof Error ? err.message : "تعذّر الحذف");
    }
  }

  if (error) return <ErrorNote onRetry={load}>{error}</ErrorNote>;
  if (!docs) return <Spinner label="جارٍ فتح محفظة الوثائق…" />;

  return (
    <div>
      <PageHeader
        eyebrow="محفظة الوثائق"
        title="كل أوراقك في مكان واحد"
        description="ارفع صورة أو PDF، صنّف الوثيقة، وتابع صلاحيتها. الوثائق المصادق عليها تحمل شارة خاصة."
        actions={
          <button className="btn btn-seal" onClick={openCreate}>
            <FilePlus2 size={16} /> رفع وثيقة
          </button>
        }
      />

      {/* تنبيهات الصلاحية */}
      {expiring.length > 0 && (
        <div
          className="mb-5 border-r-4 px-4 py-3 text-sm"
          style={{ borderColor: "var(--warn)", background: "var(--warnsoft)" }}
        >
          <strong className="font-semibold">تنبيه صلاحية: </strong>
          {expiring.map(({ d, days }) => (
            <span key={d.id} className="mr-2 inline-flex items-center gap-1">
              <span className="font-semibold">{d.title}</span>
              <span
                className="tnum text-xs font-bold"
                style={{ color: (days ?? 0) < 0 ? "var(--danger)" : "var(--warn)" }}
              >
                {(days ?? 0) < 0 ? "منتهية" : days === 0 ? "تنتهي اليوم" : `${days} يوم`}
              </span>
            </span>
          ))}
        </div>
      )}

      {/* البحث والتصفية */}
      <div className="mb-4 flex flex-col gap-3">
        <div className="relative">
          <Search
            size={16}
            className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted"
          />
          <input
            className="input pr-10"
            placeholder="ابحث بالعنوان، الرقم، الجهة، أو الملاحظات…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button
              className="absolute top-1/2 left-3 -translate-y-1/2 text-muted hover:text-ink"
              onClick={() => setQuery("")}
              aria-label="مسح البحث"
            >
              <X size={15} />
            </button>
          )}
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          <button
            className="btn btn-sm shrink-0"
            style={{
              background: filter === "all" ? "var(--navy)" : "var(--surface)",
              color: filter === "all" ? "#fff" : "var(--muted)",
              border: "1px solid var(--line)",
            }}
            onClick={() => setFilter("all")}
          >
            الكل ({docs.length})
          </button>
          {CATEGORIES.map((c) => {
            const n = docs.filter((d) => d.category === c.value).length;
            const active = filter === c.value;
            return (
              <button
                key={c.value}
                className="btn btn-sm shrink-0"
                style={{
                  background: active ? "var(--seal)" : "var(--surface)",
                  color: active ? "#fff" : "var(--muted)",
                  border: "1px solid var(--line)",
                }}
                onClick={() => setFilter(c.value)}
              >
                {c.label} ({n})
              </button>
            );
          })}
        </div>
      </div>

      {/* الشبكة */}
      {filtered.length === 0 ? (
        <div className="panel">
          <Empty
            image="/images/empty-folder.jpg"
            title={docs.length === 0 ? "محفظتك فارغة" : "لا نتائج مطابقة"}
            hint={
              docs.length === 0
                ? "ابدأ برفع بطاقة التعريف أو شهادة الميلاد — كل وثيقة تُحفظ في تصنيفها وتحصل على شارة عند توثيقها."
                : "جرّب كلمة بحث أخرى أو أزل التصفية الحالية."
            }
            action={
              docs.length === 0 ? (
                <button className="btn btn-seal" onClick={openCreate}>
                  <FilePlus2 size={16} /> رفع أول وثيقة
                </button>
              ) : (
                <button
                  className="btn btn-ghost"
                  onClick={() => {
                    setQuery("");
                    setFilter("all");
                  }}
                >
                  إعادة ضبط البحث
                </button>
              )
            }
          />
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <AnimatePresence initial={false}>
            {filtered.map((d) => {
              const days = daysLeft(d.expiresAt);
              return (
                <motion.article
                  key={d.id}
                  layout
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  className="panel flex flex-col p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className="flex h-9 w-9 items-center justify-center rounded-sm"
                      style={{ background: "var(--surface2)", color: "var(--navy)" }}
                    >
                      <FileText size={17} />
                    </span>
                    <div className="flex gap-1">
                      <button
                        className="btn btn-ghost btn-sm"
                        onClick={() => setPreview(d)}
                        aria-label="معاينة"
                      >
                        <Eye size={14} />
                      </button>
                      <button
                        className="btn btn-ghost btn-sm"
                        onClick={() => openEdit(d)}
                        aria-label="تعديل"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        className="btn btn-ghost btn-sm"
                        onClick={() => setToDelete(d)}
                        aria-label="حذف"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  <h3 className="mt-3 text-lg leading-snug">{d.title}</h3>
                  <p className="tnum mt-0.5 text-xs text-muted" dir="auto">
                    {d.number ? `الرقم: ${d.number}` : CATEGORY_LABEL[d.category]}
                  </p>

                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    <Badge tone="neutral">{CATEGORY_LABEL[d.category]}</Badge>
                    {d.verifiedBy && (
                      <Badge tone="seal">
                        <ShieldCheck size={11} /> مصادق عليها
                      </Badge>
                    )}
                    {days !== null && (
                      <Badge tone={days < 0 ? "danger" : days <= 30 ? "warn" : "neutral"}>
                        {days < 0
                          ? "منتهية الصلاحية"
                          : days === 0
                            ? "تنتهي اليوم"
                            : days <= 30
                              ? `${days} يوم متبقٍ`
                              : `تنتهي ${formatDate(d.expiresAt)}`}
                      </Badge>
                    )}
                  </div>

                  <p className="mt-auto pt-3 text-xs text-muted">
                    {d.verifiedBy
                      ? `ختم ${d.verifiedBy}${d.verifiedAt ? ` · ${formatDate(d.verifiedAt)}` : ""}`
                      : d.authority ?? "لم تُصادق عليها مؤسسة بعد"}
                  </p>
                </motion.article>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      <p className="mt-8 border-t border-line pt-4 text-xs leading-relaxed text-muted">
        {DISCLAIMER}
      </p>

      {/* نموذج الإضافة/التعديل */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        eyebrow={form.id ? "تعديل وثيقة" : "رفع وثيقة جديدة"}
        title={form.id ? form.title || "تعديل الوثيقة" : "بيانات الوثيقة"}
      >
        <form onSubmit={save} className="space-y-4">
          {formError && <ErrorNote>{formError}</ErrorNote>}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="التصنيف" required>
              <select
                className="input"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as DocCategory })}
              >
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="عنوان الوثيقة" required>
              <input
                className="input"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="شهادة السكنى"
                required
              />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="الرقم">
              <input
                className="input tnum"
                dir="auto"
                value={form.number}
                onChange={(e) => setForm({ ...form, number: e.target.value })}
                placeholder="H-2026/0091"
              />
            </Field>
            <Field label="الجهة / الطرف الآخر">
              <input
                className="input"
                value={form.authority}
                onChange={(e) => setForm({ ...form, authority: e.target.value })}
                placeholder="بلدية الجزائر الوسطى"
              />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="تاريخ الإصدار">
              <input
                className="input tnum"
                type="date"
                value={form.issuedAt}
                onChange={(e) => setForm({ ...form, issuedAt: e.target.value })}
              />
            </Field>
            <Field label="تاريخ نهاية الصلاحية" hint="اتركه فارغاً إذا كانت الوثيقة دائمة">
              <input
                className="input tnum"
                type="date"
                value={form.expiresAt}
                onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
              />
            </Field>
          </div>
          <Field label="مكان النسخة الورقية">
            <input
              className="input"
              value={form.paperPlace}
              onChange={(e) => setForm({ ...form, paperPlace: e.target.value })}
              placeholder="خزانة الأوراق، الدرج الأول"
            />
          </Field>
          <Field label="ملاحظات">
            <textarea
              className="input"
              rows={3}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="أي تفاصيل تساعدك لاحقاً…"
            />
          </Field>

          <div>
            <span className="field-label">الملف (صورة أو PDF)</span>
            <input
              type="file"
              accept="image/*,application/pdf"
              onChange={pickFile}
              className="hidden"
              id="doc-file"
            />
            <div className="flex items-center justify-between gap-3 border border-dashed px-3 py-3">
              <span className="truncate text-sm text-muted">
                {file ? file.name : "لم يتم اختيار ملف بعد (اختياري)"}
              </span>
              <span className="flex gap-2">
                <label htmlFor="doc-file" className="btn btn-ghost btn-sm cursor-pointer">
                  اختيار ملف
                </label>
                {file && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setFile(null)}
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </span>
            </div>
          </div>

          <div className="flex gap-2 pt-1">
            <button className="btn btn-seal flex-1" disabled={saving} type="submit">
              {saving ? "جارٍ الحفظ…" : form.id ? "حفظ التعديلات" : "إضافة إلى المحفظة"}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setFormOpen(false)}>
              إلغاء
            </button>
          </div>
        </form>
      </Modal>

      {/* المعاينة */}
      <Modal
        open={!!preview}
        onClose={() => setPreview(null)}
        eyebrow={preview ? CATEGORY_LABEL[preview.category] : ""}
        title={preview?.title ?? ""}
        width="40rem"
      >
        {preview && (
          <div>
            {preview.verifiedBy && (
              <div
                className="mb-4 flex items-center gap-2 border-r-4 px-3 py-2 text-sm font-semibold"
                style={{
                  borderColor: "var(--seal)",
                  background: "var(--seal-soft)",
                  color: "var(--seal)",
                }}
              >
                <Stamp size={16} /> مصادق عليها من {preview.verifiedBy}
                {preview.verifiedAt ? ` · ${formatDate(preview.verifiedAt)}` : ""}
              </div>
            )}

            {preview.fileData ? (
              preview.fileData.startsWith("data:application/pdf") ? (
                <a
                  href={preview.fileData}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-outline w-full"
                >
                  <FileText size={16} /> فتح {preview.fileName ?? "الملف"} في نافذة جديدة
                </a>
              ) : (
                <img
                  src={preview.fileData}
                  alt={preview.title}
                  className="max-h-[46vh] w-full rounded-sm border object-contain"
                  style={{ borderColor: "var(--line)", background: "var(--surface2)" }}
                />
              )
            ) : (
              <div
                className="flex h-40 flex-col items-center justify-center gap-2 rounded-sm border border-dashed text-sm text-muted"
                style={{ borderColor: "var(--rule)", background: "var(--surface2)" }}
              >
                <FileText size={26} />
                لا ملف مرفق — تُحفظ بيانات الوثيقة فقط
              </div>
            )}

            <dl className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
              {[
                ["الرقم", preview.number],
                ["الجهة", preview.authority],
                ["تاريخ الإصدار", preview.issuedAt ? formatDate(preview.issuedAt) : null],
                [
                  "نهاية الصلاحية",
                  preview.expiresAt ? formatDate(preview.expiresAt) : "بدون تاريخ انتهاء",
                ],
                ["مكان النسخة الورقية", preview.paperPlace],
                ["الملف", preview.fileName],
              ].map(([k, v]) => (
                <div key={String(k)} className="flex justify-between gap-3 border-b border-line py-1.5">
                  <dt className="shrink-0 text-muted">{k}</dt>
                  <dd className="tnum truncate text-left font-medium">{v ?? "—"}</dd>
                </div>
              ))}
            </dl>

            {preview.notes && (
              <p className="mt-3 text-sm leading-relaxed text-muted">
                <span className="font-semibold text-ink">ملاحظات: </span>
                {preview.notes}
              </p>
            )}

            <div className="mt-5 flex gap-2">
              <button className="btn btn-outline flex-1" onClick={() => openEdit(preview)}>
                <Pencil size={15} /> تعديل
              </button>
              <button className="btn btn-danger" onClick={() => setToDelete(preview)}>
                <Trash2 size={15} /> حذف
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* تأكيد الحذف */}
      <Modal
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        eyebrow="حذف نهائي"
        title={`حذف «${toDelete?.title ?? ""}»؟`}
      >
        <p className="text-sm leading-relaxed text-muted">
          ستُحذف الوثيقة من محفظتك نهائياً مع المرفق المرصود بها. لا يمكن التراجع عن هذا الإجراء، وقد
          تُلغى أي شارة توثيق مرتبطة بها.
        </p>
        <div className="mt-5 flex gap-2">
          <button className="btn btn-danger flex-1" onClick={remove}>
            نعم، احذف الوثيقة
          </button>
          <button className="btn btn-ghost" onClick={() => setToDelete(null)}>
            تراجع
          </button>
        </div>
      </Modal>
    </div>
  );
}
