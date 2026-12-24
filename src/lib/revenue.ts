/**
 * نموذج الإيرادات المتكامل: 9 مصادر دخل من القطاع الخاص والخدمات الإضافية،
 * مع قاعدة ثابتة: القطاع العام للدولة مجاني 100% ولا يُدرّ أي إيراد.
 *
 * الأرقام أدناه تقديرية للعرض التجريبي (Demo) وتُحسب الإجماليات منها تلقائياً
 * حتى تبقى المجاميع متطابقة دائماً.
 */

export type RevenueComponent = {
  label: string;
  count: number;
  unitPrice: number;
};

export type RevenueCadence = "monthly" | "annual" | "usage";

export type RevenueSourceDef = {
  key: string;
  rank: number;
  title: string;
  audience: string;
  model: string;
  pricing: string;
  detail: string;
  cadence: RevenueCadence;
  components: RevenueComponent[];
};

export const PUBLIC_FREE_NOTE =
  "البلديات، الدوائر، المحاكم، الجامعات، المستشفيات العمومية، ومراكز التكوين المهني: صفر دينار — لا اشتراك ولا رسم على أي عملية.";

export const REVENUE_SOURCES: RevenueSourceDef[] = [
  {
    key: "verify_packs",
    rank: 1,
    title: "باقات شحن الرصيد والتحقق الفوري",
    audience: "الشركات، البنوك، شركات التأمين",
    model: "Pay-per-Verification — باقات 100 / 500 / 1000 تحقق",
    pricing: "20 د.ج لكل عملية تحقق",
    detail:
      "كل عملية مسح بطاقة أو رمز QR تُخصم من رصيد المؤسسة. الباقات: 100 تحقق (2 000 د.ج)، 500 تحقق (9 000 د.ج)، 1000 تحقق (16 000 د.ج).",
    cadence: "usage",
    components: [{ label: "عملية تحقق فوري", count: 1240, unitPrice: 20 }],
  },
  {
    key: "contract_notary",
    rank: 2,
    title: "عمولة إخراج وتوثيق العقود",
    audience: "مكاتب الموثقين والمحامين",
    model: "رسم ثابت أو عمولة بسيطة على كل عقد رقمي",
    pricing: "1 500 د.ج لكل عقد (أو 1.5%)",
    detail:
      "يشمل إعداد العقد، أخذ موافقة الطرفين، التوقيع الإلكتروني، الختم الرقمي والأرشفة لدى المكتب.",
    cadence: "usage",
    components: [{ label: "عقد رقمي موثّق", count: 26, unitPrice: 1500 }],
  },
  {
    key: "queue_subs",
    rank: 3,
    title: "اشتراكات تسيير الطوابير والمواعيد",
    audience: "العيادات الخاصة، المخابر، مكاتب المهن الحرة",
    model: "اشتراك شهري رمزي",
    pricing: "2 900 د.ج / شهر للمؤسسة",
    detail:
      "نشر الأوقات المتاحة، الطوابير الذكية، تنبيه اقتراب الدور، وتأكيد الحضور — لإلغاء الاكتظاظ وتنظيم الأدوار عن بُعد.",
    cadence: "monthly",
    components: [{ label: "مؤسسة مشتركة", count: 11, unitPrice: 2900 }],
  },
  {
    key: "pharmacy_dispense",
    rank: 4,
    title: "رسوم الصرف والربط للصيدليات والمخابر",
    audience: "الصيدليات الخاصة والمخابر الطبية",
    model: "رسم بسيط عن كل وصفة تُصرف أو نتيجة تحليل تُرسل",
    pricing: "25 د.ج لكل عملية صرف/إرسال",
    detail:
      "يشمل التحقق الفوري من هوية المريض، صرف الوصفة الإلكترونية، وإرسال نتيجة التحليل إلى محفظة المريض مباشرة.",
    cadence: "usage",
    components: [{ label: "وصفة أو نتيجة مُصرفة", count: 1480, unitPrice: 25 }],
  },
  {
    key: "citizen_premium",
    rank: 5,
    title: "الباقة المميزة للمواطن (Freemium)",
    audience: "المواطنون — اختيارية",
    model: "الباقة الأساسية مجانية، والمميزة باشتراك",
    pricing: "990 د.ج / شهر",
    detail:
      "مساحة سحابية أكبر (5 غيغابايت)، نسخ احتياطية مشفّرة، تاريخ أطول للسجل، ودعم ذو أولوية. الأساسي مجاني دائماً.",
    cadence: "monthly",
    components: [{ label: "مشترك مميز", count: 86, unitPrice: 990 }],
  },
  {
    key: "expat_remote",
    rank: 6,
    title: "خدمات المغتربين وإنجاز الملفات عن بُعد",
    audience: "أفراد الجالية الوطنية والمقيمون بالخارج",
    model: "رسم خدمة لكل ملف يُتابع عن بُعد",
    pricing: "2 200 د.ج لكل ملف",
    detail:
      "متابعة الملفات الإدارية بالوكالة، استلام التوثيقات عن بُعد، وتصديق الوثائق وإرسالها الرقمي دون حضور.",
    cadence: "usage",
    components: [{ label: "ملف مغترب/عن بُعد", count: 24, unitPrice: 2200 }],
  },
  {
    key: "enterprise_api",
    rank: 7,
    title: "ربط API للتحقق التجاري والتوظيف",
    audience: "الشركات الكبرى والمؤسسات الاقتصادية",
    model: "اشتراك سنوي Enterprise (عقد)",
    pricing: "360 000 د.ج / سنة لكل عقد",
    detail:
      "واجهة برمجية للتحقق الآلي من السيرة الموثقة للمتقدمين للتوظيف بضغطة زر، مع اتفاقية مستوى خدمة وسجل تدقيق.",
    cadence: "annual",
    components: [{ label: "عقد Enterprise سنوي", count: 3, unitPrice: 360000 }],
  },
  {
    key: "featured",
    rank: 8,
    title: "الظهور المميز للمؤسسات الخاصة",
    audience: "العيادات والصيدليات ومكاتب الخدمات",
    model: "رسوم إعلانية بسيطة شهرياً",
    pricing: "2 000 د.ج / شهر لكل مؤسسة",
    detail:
      "ظهور في أعلى نتائج البحث داخل التطبيق وشارة «مؤسسة مميزة»، مع خانات ترتيب أولى في صفحة المواعيد.",
    cadence: "monthly",
    components: [{ label: "مؤسسة مميزة", count: 18, unitPrice: 2000 }],
  },
  {
    key: "reports",
    rank: 9,
    title: "تقارير الأداء والإحصائيات للشركات",
    audience: "الشركات والمؤسسات الخاصة",
    model: "باقة إضافية للتقارير",
    pricing: "4 900 د.ج / شهر",
    detail:
      "تقارير أوقات الذروة، عدد عمليات التحقق، مؤشرات الأداء لكل خدمة، ومقارنة الفروع مع تصدير CSV.",
    cadence: "monthly",
    components: [{ label: "باقة تقارير", count: 9, unitPrice: 4900 }],
  },
];

export type RevenueSource = RevenueSourceDef & {
  amount: number;
  monthly: number;
  share: number;
};

export type RevenueModel = {
  sources: RevenueSource[];
  total: number;
  annual: number;
  recurring: number;
  transactional: number;
  activeSources: number;
  publicSectorRevenue: number;
  top: RevenueSource[];
};

/** يحسب إيراد كل مصدر والإجماليات (الإيراد السنوي يُوزّع على 12 شهراً) */
export function buildRevenue(): RevenueModel {
  const base = REVENUE_SOURCES.map((def) => {
    const amount = def.components.reduce((sum, c) => sum + c.count * c.unitPrice, 0);
    const monthly = def.cadence === "annual" ? Math.round(amount / 12) : amount;
    return { ...def, amount, monthly, share: 0 };
  });

  const total = base.reduce((sum, s) => sum + s.monthly, 0);
  const sources: RevenueSource[] = base.map((s) => ({
    ...s,
    share: total > 0 ? Math.round((s.monthly / total) * 1000) / 10 : 0,
  }));

  const recurring = sources
    .filter((s) => s.cadence !== "usage")
    .reduce((sum, s) => sum + s.monthly, 0);
  const transactional = total - recurring;

  return {
    sources,
    total,
    annual: total * 12,
    recurring,
    transactional,
    activeSources: sources.length,
    publicSectorRevenue: 0,
    top: [...sources].sort((a, b) => b.monthly - a.monthly).slice(0, 3),
  };
}

export const CADENCE_LABEL: Record<RevenueCadence, string> = {
  monthly: "اشتراك شهري",
  annual: "عقد سنوي",
  usage: "حسب الاستعمال",
};
