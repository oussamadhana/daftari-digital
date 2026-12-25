import RealAuthForm from "../../../../lib/src/components/RealAuthForm";
export const metadata = {
  title: "الدخول والتسجيل — دفتري الرقمي",
  description: "إنشاء حساب مواطن حقيقي أو تسجيل الدخول عبر Supabase.",
};

export default function AuthPage() {
  return (
    <main
      dir="rtl"
      className="flex min-h-screen flex-col items-center justify-center bg-[#060f1e] px-4 py-10 text-white"
    >
      <div className="mb-6 text-center">
        <p className="text-xs font-semibold tracking-wider text-[#20f0c8]">
          دفتري الرقمي • DAFTARI DIGITAL
        </p>
        <h1 className="mt-1 text-2xl font-bold text-white">
          البوابة الحقيقية للحسابات
        </h1>
      </div>

      <RealAuthForm />

      <a
        href="/"
        className="mt-6 text-sm text-slate-400 transition hover:text-[#20f0c8]"
      >
        العودة إلى الصفحة الرئيسية
      </a>
    </main>
  );
}
