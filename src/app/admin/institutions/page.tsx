"use client";

import { useCallback, useEffect, useState } from "react";
import { Building2, Lock, PlusCircle, ShieldCheck, Unlock } from "lucide-react";
import { api } from "@/lib/client";
import { PUBLIC_TYPES, WILAYAS } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import { Badge, Empty, ErrorNote, Field, Modal, PageHeader, Spinner } from "@/components/ui";
import { useToast } from "@/components/toast";
import type { AdminData, AdminInst } from "../page";

type UserRow = {
  id: number;
  role: "citizen" | "institution" | "admin";
  fullName: string;
  phone: string;
  frozen: boolean;
  createdAt: string;
};

export default function AdminInstitutions() {
  const toast = useToast();
  const [data, setData] = useState<AdminData | null>(null);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    name: "",
    type: PUBLIC_TYPES[0],
    wilaya: "",
    address: "",
    proPhone: "",
    managerName: "",
    phone: "",
    password: "daftari123",
  });

  const load = useCallback(() => {
    api<AdminData>("/api/admin")
      .then(setData)
      .catch((e) => setError(e.message));
    api<{ items: UserRow[] }>("/api/admin/users")
      .then((d) => setUsers(d.items))
      .catch(() => {});
  }, []);
  useEffect(load, [load]);

  async function addPublic(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await api("/api/admin", { method: "POST", body: { action: "addPublic", ...form } });
      toast.push("success", "أُضيفت المؤسسة العمومية وفُعّل حسابها مباشرة.");
      setOpen(false);
      setForm({ ...form, name: "", address: "", proPhone: "", managerName: "", phone: "" });
      load();
    } catch (err) {
      toast.push("error", err instanceof Error ? err.message : "تعذّر الإضافة");
    } finally {
      setBusy(false);
    }
  }

  async function setStatus(inst: AdminInst, action: "approve" | "reject") {
    try {
      await api("/api/admin", {
        method: "POST",
        body: {
          action,
          institutionId: inst.id,
          reason: action === "reject" ? "تجميد من لوحة الإدارة" : undefined,
        },
      });
      toast.push("success", action === "approve" ? "اعتُمدت المؤسسة." : "رُفض/جُمّد الحساب.");
      load();
    } catch (err) {
      toast.push("error", err instanceof Error ? err.message : "تعذّر التنفيذ");
    }
  }

  async function toggleFreeze(u: UserRow) {
    try {
      await api("/api/admin", {
        method: "POST",
        body: { action: "freeze", userId: u.id, frozen: !u.frozen },
      });
      toast.push(
        "info",
        !u.frozen ? `جُمّد حساب ${u.fullName}.` : `أُلغي تجميد حساب ${u.fullName}.`,
      );
      load();
    } catch (err) {
      toast.push("error", err instanceof Error ? err.message : "تعذّر التنفيذ");
    }
  }

  if (error) return <ErrorNote onRetry={load}>{error}</ErrorNote>;
  if (!data) return <Spinner label="جارٍ تحميل بيانات المنصة…" />;

  const all = data.pending;
  const others = users.filter((u) => u.role !== "admin");

  return (
    <div>
      <PageHeader
        eyebrow="المؤسسات والحسابات"
        title="إدارة المنصة"
        description="أضف المؤسسات العمومية مباشرة مع تفعيل فوري، وراجع حسابات المؤسسات الخاصة، وجمّد أي حساب مخالف."
        actions={
          <button className="btn btn-seal" onClick={() => setOpen(true)}>
            <PlusCircle size={16} /> إضافة مؤسسة عمومية
          </button>
        }
      />

      {/* المؤسسات قيد المراجعة */}
      <section className="mb-8">
        <div className="mb-3 flex items-center justify-between border-b border-line pb-3">
          <p className="label-xs">طلبات بانتظار القرار ({all.length})</p>
          <a href="/admin" className="btn btn-ghost btn-sm">
            صفحة المراجعة
          </a>
        </div>
        {all.length === 0 ? (
          <div className="panel">
            <Empty
              icon={<ShieldCheck size={30} />}
              title="لا طلبات معلّقة"
              hint="كل المؤسسات الخاصة تحتوي على قرار نهائي."
            />
          </div>
        ) : (
          <ul className="panel divide-y divide-[var(--line)]">
            {all.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{i.name}</span>
                  <span className="block text-xs text-muted">
                    {i.type} · {i.wilaya}
                  </span>
                </span>
                <span className="flex gap-2">
                  <button className="btn btn-seal btn-sm" onClick={() => setStatus(i, "approve")}>
                    اعتماد
                  </button>
                  <button className="btn btn-danger btn-sm" onClick={() => setStatus(i, "reject")}>
                    رفض
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* كل المؤسسات */}
      <section className="mb-8">
        <div className="mb-3 border-b border-line pb-3">
          <p className="label-xs">المؤسسات المسجّلة</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {users
            .filter((u) => u.role === "institution")
            .map((u) => {
              const inst = data.institutions.find((p) => p.userId === u.id) ?? null;
              return (
                <article key={u.id} className="panel p-4">
                  <div className="flex items-start justify-between gap-2">
                    <span className="flex items-center gap-2">
                      <Building2 size={16} className="text-muted" />
                      <span className="text-sm font-semibold">{u.fullName}</span>
                    </span>
                    <Badge
                      tone={
                        u.frozen
                          ? "danger"
                          : inst?.status === "approved"
                            ? "seal"
                            : inst?.status === "rejected"
                              ? "danger"
                              : "warn"
                      }
                    >
                      {u.frozen
                        ? "مجمّد"
                        : inst?.status === "approved"
                          ? "معتمد"
                          : inst?.status === "rejected"
                            ? "مرفوض"
                            : "قيد المراجعة"}
                    </Badge>
                  </div>
                  <p className="tnum mt-1 text-xs text-muted" dir="ltr">
                    {u.phone}
                  </p>
                  {inst?.status === "rejected" && inst.rejectReason && (
                    <p className="mt-2 text-xs" style={{ color: "var(--danger)" }}>
                      السبب: {inst.rejectReason}
                    </p>
                  )}
                  <div className="mt-3 flex gap-2">
                    {inst && inst.status !== "approved" && (
                      <button
                        className="btn btn-seal btn-sm"
                        onClick={() => setStatus(inst, "approve")}
                      >
                        اعتماد
                      </button>
                    )}
                    <button
                      className="btn btn-ghost btn-sm"
                      onClick={() => toggleFreeze(u)}
                    >
                      {u.frozen ? <Unlock size={14} /> : <Lock size={14} />}
                      {u.frozen ? "فك التجميد" : "تجميد"}
                    </button>
                  </div>
                </article>
              );
            })}
        </div>
      </section>

      {/* المواطنين */}
      <section>
        <div className="mb-3 border-b border-line pb-3">
          <p className="label-xs">الحسابات ({others.length})</p>
        </div>
        <div className="panel overflow-x-auto">
          <table className="w-full min-w-[36rem] text-sm">
            <thead>
              <tr className="border-b border-line bg-surface2 text-right">
                <th className="label-xs px-4 py-2.5">الاسم</th>
                <th className="label-xs px-4 py-2.5">الصفة</th>
                <th className="label-xs px-4 py-2.5">الهاتف</th>
                <th className="label-xs px-4 py-2.5">التسجيل</th>
                <th className="label-xs px-4 py-2.5">الحالة</th>
                <th className="label-xs px-4 py-2.5">إجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)]">
              {others.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-2.5 font-semibold">{u.fullName}</td>
                  <td className="px-4 py-2.5 text-muted">
                    {u.role === "citizen" ? "مواطن" : "مؤسسة"}
                  </td>
                  <td className="tnum px-4 py-2.5 text-muted" dir="ltr">
                    {u.phone}
                  </td>
                  <td className="tnum px-4 py-2.5 text-muted">{formatDate(u.createdAt)}</td>
                  <td className="px-4 py-2.5">
                    <Badge tone={u.frozen ? "danger" : "seal"}>
                      {u.frozen ? "مجمّد" : "نشط"}
                    </Badge>
                  </td>
                  <td className="px-4 py-2.5">
                    <button className="btn btn-ghost btn-sm" onClick={() => toggleFreeze(u)}>
                      {u.frozen ? "فك التجميد" : "تجميد الحساب"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* إضافة مؤسسة عمومية */}
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        eyebrow="مؤسسة عمومية — تفعيل فوري"
        title="إضافة مؤسسة عمومية"
        width="40rem"
      >
        <form onSubmit={addPublic} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="اسم المؤسسة" required>
              <input
                className="input"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="بلدية باب الزوار"
                required
              />
            </Field>
            <Field label="النوع" required>
              <select
                className="input"
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
              >
                {PUBLIC_TYPES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="الولاية" required>
              <select
                className="input"
                value={form.wilaya}
                onChange={(e) => setForm({ ...form, wilaya: e.target.value })}
                required
              >
                <option value="">— اختر الولاية —</option>
                {WILAYAS.map(([code, label]) => (
                  <option key={code} value={`${code} - ${label}`}>
                    {code} — {label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="العنوان">
              <input
                className="input"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="الحي، الشارع"
              />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="الهاتف المهني" required>
              <input
                className="input tnum"
                dir="ltr"
                value={form.proPhone}
                onChange={(e) => setForm({ ...form, proPhone: e.target.value })}
                placeholder="021987654"
                required
              />
            </Field>
            <Field label="اسم المسؤول" required>
              <input
                className="input"
                value={form.managerName}
                onChange={(e) => setForm({ ...form, managerName: e.target.value })}
                placeholder="السيد عبد القادر بن سالم"
                required
              />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="رقم الهاتف لتسجيل الدخول" required>
              <input
                className="input tnum"
                dir="ltr"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="0210000009"
                required
              />
            </Field>
            <Field label="كلمة المرور المؤقتة" required hint="تُسلَّم للمؤسسة عبر القناة الرسمية">
              <input
                className="input"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                required
              />
            </Field>
          </div>

          <div className="flex gap-2">
            <button className="btn btn-seal flex-1" disabled={busy} type="submit">
              {busy ? "جارٍ الإضافة…" : "إضافة وتفعيل فوري"}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>
              إلغاء
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
