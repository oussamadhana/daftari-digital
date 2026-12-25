"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";

type AuthMode = "login" | "register" | "org_request";

export default function RealAuthForm() {
  const [mode, setMode] = useState<AuthMode>("register");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // حقول المواطن
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // حقول طلب المؤسسة / العيادة
  const [orgName, setOrgName] = useState("");
  const [orgType, setOrgType] = useState("clinic");

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
          phone,
          role: "citizen",
        },
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    });

    setLoading(false);
    if (error) {
      setMessage({ type: "error", text: error.message });
    } else {
      setMessage({
        type: "success",
        text: "تم إرسال رسالة تأكيد إلى بريدك الإلكتروني! افتح الإيميل واضغط على رابط التفعيل باش تدخل لحسابك.",
      });
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    setLoading(false);
    if (error) {
      setMessage({ type: "error", text: "تأكد من الإيميل وكلمة المرور، أو تأكد أنك فعّلت حسابك من الإيميل." });
    } else {
      window.location.href = "/";
    }
  }

  async function handleOrgRequest(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    const { error } = await supabase.from("org_requests").insert({
      org_name: orgName,
      org_type: orgType,
      email,
      phone,
      status: "pending",
    });

    setLoading(false);
    if (error) {
      setMessage({ type: "error", text: "تم تسجيل طلبك مبدئياً، أو تأكد من إنشاء جدول org_requests في Supabase." });
    } else {
      setMessage({ type: "success", text: "تم إرسال طلب تسجيل الجهة بنجاح! سنتواصل معكم بعد المراجعة." });
    }
  }

  return (
    <div dir="rtl" className="mx-auto w-full max-w-md rounded-2xl border border-cyan-500/30 bg-[#0c1d36] p-6 text-white shadow-xl">
      <h2 className="mb-4 text-center text-2xl font-bold text-[#20f0c8]">
        {mode === "register" && "إنشاء حساب مواطن حقيقي"}
        {mode === "login" && "تسجيل الدخول — دفتري الرقمي"}
        {mode === "org_request" && "طلب تسجيل عيادة / مؤسسة"}
      </h2>

      <div className="mb-5 flex gap-2 rounded-xl bg-[#060f1e] p-1 text-sm">
        <button
          type="button"
          onClick={() => { setMode("register"); setMessage(null); }}
          className={`flex-1 rounded-lg py-2 font-medium transition ${mode === "register" ? "bg-[#20f0c8] text-[#060f1e]" : "text-slate-300"}`}
        >
          حساب جديد
        </button>
        <button
          type="button"
          onClick={() => { setMode("login"); setMessage(null); }}
          className={`flex-1 rounded-lg py-2 font-medium transition ${mode === "login" ? "bg-[#20f0c8] text-[#060f1e]" : "text-slate-300"}`}
        >
          دخول
        </button>
        <button
          type="button"
          onClick={() => { setMode("org_request"); setMessage(null); }}
          className={`flex-1 rounded-lg py-2 font-medium transition ${mode === "org_request" ? "bg-[#20f0c8] text-[#060f1e]" : "text-slate-300"}`}
        >
          مؤسسة
        </button>
      </div>

      {message && (
        <div className={`mb-4 rounded-xl p-3 text-sm ${message.type === "success" ? "bg-emerald-500/20 text-emerald-300" : "bg-red-500/20 text-red-300"}`}>
          {message.text}
        </div>
      )}

      {mode === "register" && (
        <form onSubmit={handleRegister} className="space-y-3">
          <input required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="الاسم واللقب الكامل" className="w-full rounded-xl bg-[#060f1e] px-4 py-3 text-sm outline-none ring-1 ring-slate-700 focus:ring-[#20f0c8]" />
          <input required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="رقم الهاتف (مثال: 0550...)" className="w-full rounded-xl bg-[#060f1e] px-4 py-3 text-sm outline-none ring-1 ring-slate-700 focus:ring-[#20f0c8]" />
          <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="البريد الإلكتروني" className="w-full rounded-xl bg-[#060f1e] px-4 py-3 text-sm outline-none ring-1 ring-slate-700 focus:ring-[#20f0c8]" />
          <input required minLength={6} type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="كلمة المرور (6 أحرف على الأقل)" className="w-full rounded-xl bg-[#060f1e] px-4 py-3 text-sm outline-none ring-1 ring-slate-700 focus:ring-[#20f0c8]" />
          <button disabled={loading} type="submit" className="w-full rounded-xl bg-[#20f0c8] py-3 font-bold text-[#060f1e] transition hover:opacity-90 disabled:opacity-50">
            {loading ? "جاري إرسال رابط التأكيد..." : "إنشاء الحساب وإرسال التأكيد"}
          </button>
        </form>
      )}

      {mode === "login" && (
        <form onSubmit={handleLogin} className="space-y-3">
          <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="البريد الإلكتروني" className="w-full rounded-xl bg-[#060f1e] px-4 py-3 text-sm outline-none ring-1 ring-slate-700 focus:ring-[#20f0c8]" />
          <input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="كلمة المرور" className="w-full rounded-xl bg-[#060f1e] px-4 py-3 text-sm outline-none ring-1 ring-slate-700 focus:ring-[#20f0c8]" />
          <button disabled={loading} type="submit" className="w-full rounded-xl bg-[#20f0c8] py-3 font-bold text-[#060f1e] transition hover:opacity-90 disabled:opacity-50">
            {loading ? "جاري الدخول..." : "دخول"}
          </button>
        </form>
      )}

      {mode === "org_request" && (
        <form onSubmit={handleOrgRequest} className="space-y-3">
          <input required value={orgName} onChange={(e) => setOrgName(e.target.value)} placeholder="اسم العيادة / المؤسسة / الشركة" className="w-full rounded-xl bg-[#060f1e] px-4 py-3 text-sm outline-none ring-1 ring-slate-700 focus:ring-[#20f0c8]" />
          <select value={orgType} onChange={(e) => setOrgType(e.target.value)} className="w-full rounded-xl bg-[#060f1e] px-4 py-3 text-sm outline-none ring-1 ring-slate-700 focus:ring-[#20f0c8]">
            <option value="clinic">عيادة طبية</option>
            <option value="notary">مكتب موثق</option>
            <option value="company">شركة / مؤسسة خاصة</option>
          </select>
          <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="البريد الإلكتروني الرسمي" className="w-full rounded-xl bg-[#060f1e] px-4 py-3 text-sm outline-none ring-1 ring-slate-700 focus:ring-[#20f0c8]" />
          <input required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="رقم الهاتف" className="w-full rounded-xl bg-[#060f1e] px-4 py-3 text-sm outline-none ring-1 ring-slate-700 focus:ring-[#20f0c8]" />
          <button disabled={loading} type="submit" className="w-full rounded-xl bg-blue-600 py-3 font-bold text-white transition hover:bg-blue-500 disabled:opacity-50">
            {loading ? "جاري الإرسال..." : "إرسال طلب الانضمام"}
          </button>
        </form>
      )}
    </div>
  );
}
