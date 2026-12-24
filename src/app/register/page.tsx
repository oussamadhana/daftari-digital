"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowRight,
  Building2,
  Check,
  FileText,
  Trash2,
  Upload,
  UserRound,
  ShieldCheck,
} from "lucide-react";
import { api } from "@/lib/client";
import { ROLE_HOME } from "@/lib/mock";
import { PRIVATE_TYPES, WILAYAS, FREE_PROFESSIONS, DISCLAIMER } from "@/lib/constants";
import { Wordmark } from "@/components/Logo";
import { DigitalCard } from "@/components/DigitalCard";
import { ErrorNote, Field } from "@/components/ui";

type Kind = "citizen" | "institution";

export default function RegisterPage() {
  const router = useRouter();
  const [kind, setKind] = useState<Kind | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // مواطن
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [dob, setDob] = useState("");
  const [idNumber, setIdNumber] = useState("");
  const [password, setPassword] = useState("");

  // مؤسسة
  const [name, setName] = useState("");
  const [type, setType] = useState(PRIVATE_TYPES[0]);
  const [wilaya, setWilaya] = useState("");
  const [address, setAddress] = useState("");
  const [proPhone, setProPhone] = useState("");
  const [manager, setManager] = useState("");
  const [rc, setRc] = useState("");
  const [nif, setNif] = useState("");
  const [chamberNo, setChamberNo] = useState("");
  const [attachment, setAttachment] = useState<{ name: string; data: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const isFree = useMemo(() => FREE_PROFESSIONS.includes(type), [type]);

  async function pickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 6_000_000) {
      setError("حجم الملف يتجاوز 6 ميغابايت");
      return;
    }
    const data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("تعذّرت قراءة الملف"));
      reader.readAsDataURL(file);
    });
    setAttachment({ name: file.name, data });
    setError("");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const body =
        kind === "citizen"
          ? { kind, phone, password, fullName, dob, idNumber }
          : {
              kind,
              phone,
              password,
              name,
              type,
              wilaya,
              address,
              proPhone,
              manager,
              rc,
              nif,
              chamberNo,
              attachmentName: attachment?.name,
              attachmentData: attachment?.data,
            };
      const res = await api<{ role?: string }>("/api/auth/register", { method: "POST", body });
      // توجيه فوري إلى لوحة الدور بعد التسجيل
      router.replace(
        res?.role && res.role in ROLE_HOME
          ? ROLE_HOME[res.role as keyof typeof ROLE_HOME]
          : "/",
      );
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطأ غير متوقع");
      setBusy(false);
    }
  }

  const passwordWeak = password.length > 0 && password.length < 6;

  return (
    <div className="min-h-screen">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-6 py-4 sm:px-10">
        <Link href="/login">
          <Wordmark size={40} showTagline={false} />
        </Link>
        <div className="flex items-center gap-4">
          {kind && (
            <button
              type="button"
              onClick={() => {
                setKind(null);
                setError("");
              }}
              className="btn btn-ghost btn-sm"
            >
              تغيير نوع الحساب
            </button>
          )}
          <span className="text-sm text-muted">
            لديك حساب؟{" "}
            <Link href="/login" className="link-underline font-semibold text-ink">
              تسجيل الدخول
            </Link>
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8 sm:px-10 sm:py-12">
        <AnimatePresence mode="wait">
          {!kind ? (
            <motion.section
              key="choose"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.35 }}
              className="mx-auto max-w-3xl"
            >
              <p className="label-xs">الخطوة 01 — إنشاء حساب</p>
              <h1 className="mt-2 text-4xl leading-tight sm:text-5xl">اختر نوع حسابك</h1>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted">
                نوع الحساب يحدد واجهتك وصلاحياتك داخل التطبيق. لا يمكن التبديل بين الأدوار لاحقاً.
              </p>

              <div className="mt-8 grid gap-4 sm:grid-cols-2">
                {(
                  [
                    {
                      key: "citizen" as Kind,
                      icon: UserRound,
                      title: "مواطن",
                      desc: "تجمع وثائقك في بطاقة رقمية، وتوافق على منح المؤسسات صلاحية مؤقتة، وتحجز مواعيدك.",
                      tags: ["تفعيل فوري", "بطاقة + QR", "8 تصنيفات للوثائق"],
                    },
                    {
                      key: "institution" as Kind,
                      icon: Building2,
                      title: "مؤسسة خاصة / مهنة حرة",
                      desc: "شركة، عيادة خاصة، صيدلية، مخبر، موثق أو محامي. تُراجع المنصة ملفك قبل التفعيل.",
                      tags: ["RC / NIF", "مرفق إلزامي", "قيد المراجعة"],
                    },
                  ]
                ).map((opt, i) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setKind(opt.key)}
                    className="group relative overflow-hidden border border-line bg-surface p-6 text-right transition hover:border-[var(--seal)]"
                    style={{ borderRadius: 2 }}
                  >
                    <span
                      className="tnum absolute top-4 left-5 text-xs font-bold"
                      style={{ color: "var(--rule)", letterSpacing: "0.1em" }}
                    >
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span
                      className="flex h-11 w-11 items-center justify-center rounded-sm"
                      style={{ background: "var(--seal-soft)", color: "var(--seal)" }}
                    >
                      <opt.icon size={21} />
                    </span>
                    <h2 className="mt-4 text-2xl">{opt.title}</h2>
                    <p className="mt-2 text-sm leading-relaxed text-muted">{opt.desc}</p>
                    <span className="mt-4 flex flex-wrap gap-1.5">
                      {opt.tags.map((t) => (
                        <span key={t} className="badge badge-neutral">
                          {t}
                        </span>
                      ))}
                    </span>
                    <span className="mt-5 flex items-center gap-2 text-sm font-semibold text-seal opacity-0 transition group-hover:opacity-100">
                      متابعة <ArrowRight size={15} />
                    </span>
                  </button>
                ))}
              </div>

              <p
                className="mt-6 border-r-2 pr-4 text-xs leading-relaxed text-muted"
                style={{ borderColor: "var(--rule)" }}
              >
                خيار «مدير المنصة» غير متاح للعامة: يُنشأ تلقائياً مع أول حساب في النظام ثم يُقفل
                نهائياً. المؤسسات العمومية تُضاف وتُعتمد من لوحة الإدارة فقط.
              </p>
            </motion.section>
          ) : (
            <motion.div
              key={kind}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.35 }}
              className="grid gap-10 lg:grid-cols-[1.05fr_0.8fr]"
            >
              {/* النموذج */}
              <section>
                <p className="label-xs">
                  الخطوة 02 — {kind === "citizen" ? "بيانات المواطن" : "بيانات المؤسسة"}
                </p>
                <h1 className="mt-2 text-3xl sm:text-4xl">
                  {kind === "citizen" ? "بطاقتك تبدأ من هنا" : "ملف المؤسسة"}
                </h1>

                <form onSubmit={submit} className="mt-6 space-y-4">
                  {error && <ErrorNote>{error}</ErrorNote>}

                  {kind === "citizen" ? (
                    <>
                      <Field label="الاسم واللقب" required>
                        <input
                          className="input"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="أمين بلقاسم"
                          required
                        />
                      </Field>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="رقم الهاتف" required hint="يُستخدم لتسجيل الدخول">
                          <input
                            className="input tnum"
                            dir="ltr"
                            inputMode="tel"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="0555123456"
                            required
                          />
                        </Field>
                        <Field label="تاريخ الميلاد" required>
                          <input
                            className="input tnum"
                            type="date"
                            value={dob}
                            onChange={(e) => setDob(e.target.value)}
                            required
                          />
                        </Field>
                      </div>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <Field
                          label="رقم بطاقة التعريف الوطنية"
                          required
                          hint="9 أرقام بدون أصفار"
                        >
                          <input
                            className="input tnum"
                            dir="ltr"
                            inputMode="numeric"
                            value={idNumber}
                            onChange={(e) => setIdNumber(e.target.value)}
                            placeholder="9876543210"
                            required
                          />
                        </Field>
                        <Field
                          label="كلمة المرور"
                          required
                          error={passwordWeak ? "6 أحرف على الأقل" : undefined}
                        >
                          <input
                            className="input"
                            type="password"
                            autoComplete="new-password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="••••••••"
                            required
                          />
                        </Field>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="اسم المؤسسة / المكتب" required>
                          <input
                            className="input"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="شركة النور للبناء والأشغال"
                            required
                          />
                        </Field>
                        <Field label="نوع المؤسسة" required>
                          <select
                            className="input"
                            value={type}
                            onChange={(e) => setType(e.target.value)}
                          >
                            {PRIVATE_TYPES.map((t) => (
                              <option key={t}>{t}</option>
                            ))}
                          </select>
                        </Field>
                      </div>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="الولاية" required>
                          <select
                            className="input"
                            value={wilaya}
                            onChange={(e) => setWilaya(e.target.value)}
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
                            value={address}
                            onChange={(e) => setAddress(e.target.value)}
                            placeholder="الحي، الشارع، الرقم"
                          />
                        </Field>
                      </div>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="رقم الهاتف المهني" required>
                          <input
                            className="input tnum"
                            dir="ltr"
                            inputMode="tel"
                            value={proPhone}
                            onChange={(e) => setProPhone(e.target.value)}
                            placeholder="0211234567"
                            required
                          />
                        </Field>
                        <Field label="اسم المسؤول المباشر" required>
                          <input
                            className="input"
                            value={manager}
                            onChange={(e) => setManager(e.target.value)}
                            placeholder="السيد عبد القادر بن سالم"
                            required
                          />
                        </Field>
                      </div>

                      <div
                        className="border-t border-line pt-4"
                        style={{ background: "transparent" }}
                      >
                        <p className="label-xs mb-3">
                          الإثباتات الإلزامية —{" "}
                          {isFree ? "المهن الحرة (موثق / محامي)" : "الشركات والعيادات والصيدليات والمخابر"}
                        </p>
                        <div className="grid gap-4 sm:grid-cols-2">
                          {isFree ? (
                            <Field
                              label="رقم القيد في الغرفة / النقابة أو قرار التعيين"
                              required
                            >
                              <input
                                className="input tnum"
                                dir="ltr"
                                value={chamberNo}
                                onChange={(e) => setChamberNo(e.target.value)}
                                placeholder="12/2019"
                                required
                              />
                            </Field>
                          ) : (
                            <>
                              <Field label="رقم السجل التجاري (RC)" required>
                                <input
                                  className="input tnum"
                                  dir="ltr"
                                  value={rc}
                                  onChange={(e) => setRc(e.target.value)}
                                  placeholder="16/00-1234567 B 21"
                                  required
                                />
                              </Field>
                              <Field label="رقم التعريف الجبائي (NIF)" required>
                                <input
                                  className="input tnum"
                                  dir="ltr"
                                  value={nif}
                                  onChange={(e) => setNif(e.target.value)}
                                  placeholder="0019160123456789"
                                  required
                                />
                              </Field>
                            </>
                          )}
                        </div>

                        <div className="mt-4">
                          <span className="field-label">
                            {isFree
                              ? "صورة بطاقة المهنة / الاعتماد"
                              : "السجل التجاري أو رخصة الفتح (صورة أو PDF)"}
                            <span className="text-danger"> *</span>
                          </span>
                          <input
                            ref={fileRef}
                            type="file"
                            accept="image/*,application/pdf"
                            onChange={pickFile}
                            className="hidden"
                          />
                          {!attachment ? (
                            <button
                              type="button"
                              onClick={() => fileRef.current?.click()}
                              className="flex w-full items-center justify-center gap-2 border border-dashed px-4 py-6 text-sm font-semibold text-muted transition hover:border-[var(--seal)] hover:text-ink"
                              style={{ borderColor: "var(--rule)" }}
                            >
                              <Upload size={17} /> اختر ملفاً (حد أقصى 6 ميغابايت)
                            </button>
                          ) : (
                            <div className="flex items-center justify-between gap-3 border border-line bg-surface2 px-3 py-2.5">
                              <span className="flex min-w-0 items-center gap-2 text-sm">
                                <FileText size={16} className="shrink-0 text-seal" />
                                <span className="truncate font-semibold">{attachment.name}</span>
                              </span>
                              <button
                                type="button"
                                onClick={() => setAttachment(null)}
                                className="btn btn-ghost btn-sm"
                                aria-label="حذف المرفق"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      <Field label="رقم الهاتف (لتسجيل الدخول)" required>
                        <input
                          className="input tnum"
                          dir="ltr"
                          inputMode="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="0211234567"
                          required
                        />
                      </Field>
                      <Field
                        label="كلمة المرور"
                        required
                        error={passwordWeak ? "6 أحرف على الأقل" : undefined}
                      >
                        <input
                          className="input"
                          type="password"
                          autoComplete="new-password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="••••••••"
                          required
                        />
                      </Field>
                    </>
                  )}

                  <button className="btn btn-seal w-full" disabled={busy} type="submit">
                    {busy
                      ? "جارٍ إنشاء الحساب…"
                      : kind === "citizen"
                        ? "إنشاء الحساب والدخول"
                        : "إرسال ملف المراجعة"}
                  </button>

                  <p className="text-center text-xs leading-relaxed text-muted">
                    بإنشائك حساباً فأنت تقرّ بأن الوثائق التي ترفعها نسخ رقمية شخصية تابعة لك.
                  </p>
                </form>
              </section>

              {/* اللوحة الجانبية */}
              <aside className="lg:sticky lg:top-8 lg:h-fit">
                {kind === "citizen" ? (
                  <div>
                    <p className="label-xs">معاينة — بطاقتك الرقمية</p>
                    <div className="mt-3">
                      <DigitalCard
                        compact
                        fullName={fullName || "اسمك الكامل يظهر هنا"}
                        cardNumber="DFT-2026-0000"
                      />
                    </div>
                    <ul className="mt-5 space-y-3">
                      {[
                        "تفعيل فوري: تدخل واجهة المواطن مباشرة بعد التسجيل.",
                        "رقم بطاقة فريد يبدأ بـ DFT ويُولَّد تلقائياً.",
                        "تجميد فوري للبطاقة عند الضياع، وإلغاء التجميد وقت تجدّدها.",
                      ].map((t) => (
                        <li key={t} className="flex items-start gap-2.5 text-sm text-muted">
                          <Check
                            size={15}
                            className="mt-1 shrink-0"
                            style={{ color: "var(--seal)" }}
                          />
                          <span className="leading-relaxed">{t}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <div className="panel p-5">
                    <p className="label-xs">مسار الملف</p>
                    <h2 className="mt-1 text-2xl">بعد الإرسال: قيد المراجعة</h2>
                    <ol className="mt-5 space-y-4">
                      {[
                        { t: "استلام الملف", d: "يُحفظ بياناتك ومرفقك لدى المنصة." },
                        {
                          t: "مراجعة مدير المنصة",
                          d: "يُطابق السجل التجاري / رقم القيد والمرفق المرفوع.",
                        },
                        {
                          t: "القرار",
                          d: "الاعتماد يفعّل ميزاتك، أو الرفض مع السبب يظهر لك داخل التطبيق.",
                        },
                      ].map((s, i) => (
                        <li key={s.t} className="flex gap-3">
                          <span
                            className="tnum flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold"
                            style={{ background: "var(--seal-soft)", color: "var(--seal)" }}
                          >
                            {i + 1}
                          </span>
                          <span>
                            <span className="block text-sm font-semibold">{s.t}</span>
                            <span className="block text-sm text-muted">{s.d}</span>
                          </span>
                        </li>
                      ))}
                    </ol>
                    <div
                      className="mt-5 flex items-start gap-2 border-r-2 pr-3 text-xs leading-relaxed text-muted"
                      style={{ borderColor: "var(--seal)" }}
                    >
                      <ShieldCheck size={15} className="mt-0.5 shrink-0 text-seal" />
                      لا تُفعّل أي ميزة (طلب تحقق، نشر مواعيد) قبل الاعتماد، ولا يرى أحد ملفك في هذه
                      الفترة.
                    </div>
                  </div>
                )}
                <p className="mt-5 text-xs leading-relaxed text-muted">{DISCLAIMER}</p>
              </aside>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
