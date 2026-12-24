import Link from "next/link";
import type { Metadata } from "next";
import {
  ArrowLeft,
  BadgeCheck,
  Building2,
  Check,
  HeartPulse,
  Landmark,
  Scale,
  Sparkles,
  Wallet,
} from "lucide-react";
import { Wordmark } from "@/components/Logo";
import { CITIZEN_PREMIUM, formatMoney, SEGMENT_LIST } from "@/lib/billing";
import { CADENCE_LABEL, PUBLIC_FREE_NOTE, REVENUE_SOURCES } from "@/lib/revenue";

export const metadata: Metadata = {
  title: "الباقات ومصادر الربح — دفتري الرقمي",
  description:
    "القطاع العام للدولة مجاني 100%، والقطاع الخاص باشتراكات شهرية وباقات رصيد. الحساب الأساسي للمواطن مجاني دائماً.",
};

const ICONS: Record<string, typeof Landmark> = {
  public: Landmark,
  company: Building2,
  clinic: HeartPulse,
  freelance: Scale,
};

export default function PlansPage() {
  return (
    <div className="min-h-screen">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-6 py-4 sm:px-10">
        <Link href="/login" aria-label="دفتري الرقمي">
          <Wordmark size={40} showTagline={false} />
        </Link>
        <Link href="/login" className="btn btn-outline btn-sm">
          <ArrowLeft size={15} /> العودة إلى تسجيل الدخول
        </Link>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-10 sm:px-10 sm:py-14">
        <p className="label-xs">نموذج العمل</p>
        <h1 className="mt-2 max-w-3xl text-4xl leading-tight sm:text-5xl">
          خدمة وطنية مجانية للدولة،
          <br />
          <span style={{ color: "var(--seal)" }}>واشتراكات رمزية للقطاع الخاص</span>
        </h1>
        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted">
          «دفتري الرقمي» مرفق عمومي رقمي: كل مؤسسات الدولة تستعمله مجاناً بالكامل دعماً للتحول
          الرقمي الوطني. التمويل لا يعتمد على الاشتراكات وحدها، بل على <strong className="text-ink">تسعة
          مصادر دخل</strong> من القطاع الخاص والخدمات الإضافية. الحساب الأساسي للمواطن مجاني دائماً
          ولا يُحجب عنه أي شيء ضروري.
        </p>

        {/* القطاع العام */}
        <section
          className="mt-8 overflow-hidden rounded-sm border-r-4 p-6"
          style={{ borderColor: "var(--seal)", background: "var(--seal-soft)" }}
        >
          <div className="flex flex-wrap items-center gap-2">
            <Landmark size={18} style={{ color: "var(--seal)" }} />
            <h2 className="text-2xl">القطاع العام للدولة — مجاني 100%</h2>
            <span className="badge badge-seal">بلا أي تكلفة</span>
          </div>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted">
            البلديات، الدوائر، المحاكم، الجامعات، المستشفيات العمومية، ومراكز التكوين المهني: حساب
            كامل بكل الميزات — تحقق فوري غير محدود بالبطاقة الرقمية، إدارة الطوابير الذكية، والمواعيد
            عن بُعد — دون أي فاتورة.
          </p>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {SEGMENT_LIST[0].features.map((f) => (
              <li key={f} className="flex items-start gap-2 text-sm">
                <Check size={15} className="mt-1 shrink-0" style={{ color: "var(--seal)" }} />
                <span className="leading-relaxed">{f}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* المصادر التسعة */}
        <section className="mt-12">
          <p className="label-xs">نموذج الإيراد</p>
          <h2 className="mt-1 text-3xl leading-snug">تسعة مصادر دخل متكاملة</h2>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted">
            {PUBLIC_FREE_NOTE} أما التمويل فيأتي من القطاع الخاص المستفيد ومن خدمات إضافية اختيارية،
            موزّعة على تسعة مصادر مستقلة حتى لا يعتمد استمرار المنصة على مصدر واحد.
          </p>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {REVENUE_SOURCES.map((src) => (
              <article key={src.key} className="panel flex flex-col p-5">
                <div className="flex items-start justify-between gap-3">
                  <span
                    className="tnum flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold"
                    style={{ background: "var(--seal-soft)", color: "var(--seal)" }}
                  >
                    {src.rank}
                  </span>
                  <span className="badge badge-neutral">{CADENCE_LABEL[src.cadence]}</span>
                </div>
                <h3 className="mt-3 text-lg leading-snug">{src.title}</h3>
                <p className="mt-1 text-xs text-muted">{src.audience}</p>
                <p
                  className="mt-3 border-r-2 pr-3 text-sm font-semibold"
                  style={{ borderColor: "var(--seal)" }}
                >
                  {src.pricing}
                </p>
                <p className="mt-2 text-xs leading-relaxed text-muted">{src.model}</p>
                <p className="mt-2 text-xs leading-relaxed text-muted">{src.detail}</p>
              </article>
            ))}
          </div>

          <p className="mt-5 border-r-2 pr-4 text-xs leading-relaxed text-muted" style={{ borderColor: "var(--rule)" }}>
            تُضبط الأسعار والأحجام بقرار السلطة الوصية. لوحة مدير المنصة تعرض لكل مصدر حجمه وأثره
            المالي والإجماليات المتوقعة، مع إبقاء القطاع العام خارج أي فاتورة.
          </p>
        </section>

        {/* القطاع الخاص */}
        <h2 className="mt-12 text-2xl">الباقات المرجعية للقطاع الخاص</h2>
        <p className="mt-1 text-sm text-muted">ثلاث باقات حسب النشاط، بأسعار شهرية واضحة.</p>

        <div className="mt-5 grid gap-4 lg:grid-cols-3">
          {SEGMENT_LIST.filter((s) => !s.free).map((seg) => {
            const Icon = ICONS[seg.key] ?? Wallet;
            return (
              <article key={seg.key} className="panel flex flex-col p-5">
                <span
                  className="flex h-10 w-10 items-center justify-center rounded-sm"
                  style={{ background: "var(--surface2)", color: "var(--navy)" }}
                >
                  <Icon size={19} />
                </span>
                <h3 className="mt-3 text-xl leading-snug">{seg.label}</h3>
                <p className="mt-1 text-xs leading-relaxed text-muted">{seg.audience}</p>

                <p
                  className="tnum mt-4 text-2xl font-bold"
                  style={{ fontFamily: "var(--font-display)", color: "var(--seal)" }}
                >
                  {seg.price}
                </p>
                <p className="tnum mt-1 text-xs text-muted">
                  {seg.includedVerifications} عملية تحقق مشمولة · ثم {seg.perExtraVerification} د.ج
                  للعملية
                  {seg.commissionPct > 0 ? ` · عمولة ${seg.commissionPct}% على التوثيق الرقمي` : ""}
                </p>

                <ul className="mt-4 space-y-2">
                  {seg.features.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-sm">
                      <Check size={14} className="mt-1 shrink-0" style={{ color: "var(--seal)" }} />
                      <span className="leading-relaxed text-muted">{f}</span>
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>

        {/* باقة المواطن */}
        <section className="panel mt-8 p-6">
          <div className="flex flex-wrap items-center gap-3">
            <span
              className="flex h-10 w-10 items-center justify-center rounded-sm"
              style={{ background: "var(--seal-soft)", color: "var(--seal)" }}
            >
              <Sparkles size={19} />
            </span>
            <div>
              <h2 className="text-2xl">باقة المواطن</h2>
              <p className="text-sm text-muted">
                الأساسية مجانية تماماً · المميزة اختيارية ({CITIZEN_PREMIUM.price})
              </p>
            </div>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div className="border-r-2 pr-4" style={{ borderColor: "var(--seal)" }}>
              <p className="label-xs">الباقة الأساسية</p>
              <p className="mt-1 text-lg font-semibold">مجانية — لكل مواطن</p>
              <ul className="mt-3 space-y-1.5 text-sm text-muted">
                {[
                  "بطاقة رقمية واحدة برمز QR ديناميكي",
                  "محفظة وثائق بكل التصنيفات",
                  "تحقق فوري بالبطاقة وتجميد فوري",
                  "حجز المواعيد والطوابير عن بُعد",
                ].map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <Check size={14} className="mt-1 shrink-0" style={{ color: "var(--seal)" }} />
                    <span className="leading-relaxed">{f}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="border-r-2 pr-4" style={{ borderColor: "var(--navy)" }}>
              <p className="label-xs flex items-center gap-1.5">
                <BadgeCheck size={13} style={{ color: "var(--seal)" }} /> الباقة المميزة (اختيارية)
              </p>
              <p className="tnum mt-1 text-lg font-semibold">{CITIZEN_PREMIUM.price}</p>
              <ul className="mt-3 space-y-1.5 text-sm text-muted">
                {CITIZEN_PREMIUM.features.map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <Check size={14} className="mt-1 shrink-0" style={{ color: "var(--seal)" }} />
                    <span className="leading-relaxed">{f}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-muted">
                تُفعَّل أو تُلغى في أي وقت من لوحة المواطن، ولا تؤثر على مجانية الباقة الأساسية.
              </p>
            </div>
          </div>
        </section>

        {/* شفافية */}
        <section className="mt-8 grid gap-4 sm:grid-cols-3">
          {[
            {
              t: "لماذا مجاني للدولة؟",
              d: "لأن التطبيق مرفق عمومي يقلّص الطوابير والوثائق الورقية، وتكلفته الرمزية تتقاسمها الجهات الخاصة المستفيدة.",
            },
            {
              t: "ما الذي تدفع مقابله المؤسسة الخاصة؟",
              d: "باقات شحن الرصيد والتحقق الفوري، إدارة الطوابير والوصفات الإلكترونية، توثيق العقود، الظهور المميز، وتقارير الأداء.",
            },
            {
              t: "هل بيانات المواطن سلعة؟",
              d: "لا. لا تُباع أي بيانات ولا تُشارك. الموظف يرى الوثيقة المطلوبة فقط، والاطلاع يُغلق تلقائياً بعد 15 دقيقة.",
            },
          ].map((x) => (
            <article key={x.t} className="panel p-5">
              <h3 className="text-lg leading-snug">{x.t}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{x.d}</p>
            </article>
          ))}
        </section>

        <p className="mt-8 border-t border-line pt-4 text-xs leading-relaxed text-muted">
          الأرقام تقديرية لنموذج العمل في النسخة الأولى ({formatMoney(9900)} لباقة الشركات مثالاً،
          و{CITIZEN_PREMIUM.price} للباقة المميزة)، وتُضبط لاحقاً بقرار السلطة الوصية.
        </p>

        <div className="mt-6">
          <Link href="/register" className="btn btn-seal">
            إنشاء حساب جديد <ArrowLeft size={15} />
          </Link>
        </div>
      </main>
    </div>
  );
}
