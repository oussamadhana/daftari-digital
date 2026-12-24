/**
 * نموذج العمل: القطاع العام مجاني 100%، والقطاع الخاص مدفوع.
 * تُستخدم هذه القواعد في لوحة المدير وفي صفحة الباقات وفي الطبقة التجريبية.
 */

export type Segment = "public" | "company" | "clinic" | "freelance";

export type SegmentInfo = {
  key: Segment;
  label: string;
  audience: string;
  price: string;
  monthlyFee: number;
  includedVerifications: number;
  perExtraVerification: number;
  commissionPct: number;
  free: boolean;
  features: string[];
};

export const SEGMENTS: Record<Segment, SegmentInfo> = {
  public: {
    key: "public",
    label: "القطاع العام للدولة",
    audience: "البلديات، الدوائر، المحاكم، الجامعات، المستشفيات العمومية، مراكز التكوين المهني",
    price: "مجاني 100%",
    monthlyFee: 0,
    includedVerifications: 0,
    perExtraVerification: 0,
    commissionPct: 0,
    free: true,
    features: [
      "استعمال كامل للمنصة دون أي تكلفة",
      "تحقق فوري غير محدود بالبطاقة الرقمية",
      "إدارة الطوابير الذكية والمواعيد عن بُعد",
      "دعم فني وتكوين للموظفين",
    ],
  },
  company: {
    key: "company",
    label: "الشركات والتأمينات",
    audience: "شركات التأمين، البنوك، شركات التشغيل والخدمات",
    price: "9 900 د.ج / شهر",
    monthlyFee: 9900,
    includedVerifications: 500,
    perExtraVerification: 20,
    commissionPct: 0,
    free: false,
    features: [
      "500 عملية تحقق فوري مشمولة شهرياً",
      "باقات شحن رصيد لكل عملية إضافية (20 د.ج)",
      "التحقق من الهوية والشهادات والملفات الطبية للتأمين",
      "تصدير سجل التحقق للمراجعة الداخلية",
    ],
  },
  clinic: {
    key: "clinic",
    label: "العيادات الخاصة والمخابر والصيدليات",
    audience: "العيادات الخاصة، المخابر الطبية، الصيدليات",
    price: "4 900 د.ج / شهر",
    monthlyFee: 4900,
    includedVerifications: 250,
    perExtraVerification: 10,
    commissionPct: 0,
    free: false,
    features: [
      "إدارة الطوابير الذكية وتنبيهات اقتراب الدور",
      "الوصفات الإلكترونية والاطلاع على الملف الطبي فقط",
      "250 عملية تحقق مشمولة شهرياً",
      "لوحة مواعيد لكل خدمة وعدد أماكن",
    ],
  },
  freelance: {
    key: "freelance",
    label: "الموثقون والمحامون",
    audience: "الموثقون، المحامون، الخبراء المحاسبون",
    price: "2 900 د.ج / شهر + 1.5% عمولة",
    monthlyFee: 2900,
    includedVerifications: 100,
    perExtraVerification: 15,
    commissionPct: 1.5,
    free: false,
    features: [
      "اشتراك شهري مخفّض للمهنة الحرة",
      "عمولة 1.5% على خدمات التوثيق الرقمي وتنظيم العقود",
      "أرشيف العقود والوصول للوثائق بموافقة المواطن",
      "محرّر عقود رقمية مع ختم إلكتروني",
    ],
  },
};

export const SEGMENT_LIST: SegmentInfo[] = [
  SEGMENTS.public,
  SEGMENTS.company,
  SEGMENTS.clinic,
  SEGMENTS.freelance,
];

export const CITIZEN_PREMIUM = {
  price: "990 د.ج / شهر",
  monthlyFee: 990,
  features: [
    "مساحة تخزين سحابية أكبر (5 غيغابايت)",
    "خدمات المغتربين عن بُعد والتصديق القنصلي",
    "نسخ احتياطية مشفّرة وتاريخ أطول للسجل",
    "دعم ذو أولوية داخل التطبيق",
  ],
};

/** تصنيف المؤسسة إلى قطاع ربحية حسب النوع */
export function segmentFor(kind: "private" | "public", type: string): Segment {
  if (kind === "public") return "public";
  if (["موثق", "محامي"].includes(type)) return "freelance";
  if (["عيادة خاصة", "صيدلية", "مخبر طبي"].includes(type)) return "clinic";
  return "company";
}

/** الباقة المخزّنة في جدول المؤسسات: free للقطاع العام، وإلا اسم القطاع */
export function planFor(kind: "private" | "public", type: string): "free" | Exclude<Segment, "public"> {
  const seg = segmentFor(kind, type);
  return seg === "public" ? "free" : seg;
}

export function feeForPlan(plan: string): number {
  if (plan === "company") return SEGMENTS.company.monthlyFee;
  if (plan === "clinic") return SEGMENTS.clinic.monthlyFee;
  if (plan === "freelance") return SEGMENTS.freelance.monthlyFee;
  return 0;
}

export function planLabel(plan: string): string {
  if (plan === "free") return "مجاني — قطاع عام";
  if (plan === "company") return "باقة الشركات والتأمينات";
  if (plan === "clinic") return "باقة العيادات والمخابر والصيدليات";
  if (plan === "freelance") return "باقة المهن الحرة";
  return "باقة غير محددة";
}

/** تقدير فاتورة مؤسسة في الشهر حسب عمليات التحقق المنجزة */
export function estimateInvoice(plan: string, verifications: number): number {
  const fee = feeForPlan(plan);
  if (plan === "company") {
    const extra = Math.max(0, verifications - SEGMENTS.company.includedVerifications);
    return fee + extra * SEGMENTS.company.perExtraVerification;
  }
  if (plan === "clinic") {
    const extra = Math.max(0, verifications - SEGMENTS.clinic.includedVerifications);
    return fee + extra * SEGMENTS.clinic.perExtraVerification;
  }
  if (plan === "freelance") {
    const extra = Math.max(0, verifications - SEGMENTS.freelance.includedVerifications);
    return fee + extra * SEGMENTS.freelance.perExtraVerification;
  }
  return fee;
}

export const CURRENCY = "د.ج";
export const formatMoney = (n: number) => `${n.toLocaleString("en-US").replace(/,/g, " ")} ${CURRENCY}`;
