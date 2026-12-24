import { count, eq } from "drizzle-orm";
import { db } from "@/db";
import { institutions, notifications, users } from "@/db/schema";
import { createSession, hashPassword, makeCardNumber } from "@/lib/auth";
import { handle, ok, ApiError, readJson } from "@/lib/api";
import { FREE_PROFESSIONS, PRIVATE_TYPES } from "@/lib/constants";
import { feeForPlan, planFor } from "@/lib/billing";

const normalize = (v?: string) => (v ?? "").replace(/[\s\-()]/g, "");

type Payload = {
  kind?: "citizen" | "institution";
  phone?: string;
  password?: string;
  fullName?: string;
  dob?: string;
  idNumber?: string;
  name?: string;
  type?: string;
  wilaya?: string;
  address?: string;
  proPhone?: string;
  manager?: string;
  rc?: string;
  nif?: string;
  chamberNo?: string;
  attachmentName?: string;
  attachmentData?: string;
};

export async function POST(req: Request) {
  return handle(async () => {
    const p = await readJson<Payload>(req);
    const phone = normalize(p.phone);
    const password = p.password ?? "";

    if (phone.length < 9) throw new ApiError(400, "رقم الهاتف غير صالح");
    if (password.length < 6) throw new ApiError(400, "كلمة المرور يجب أن تكون 6 أحرف على الأقل");

    const existing = await db.select({ id: users.id }).from(users).where(eq(users.phone, phone)).limit(1);
    if (existing.length) throw new ApiError(409, "رقم الهاتف مسجّل مسبقاً، سجّل الدخول بدلاً من ذلك");

    const [{ value: total }] = await db.select({ value: count() }).from(users);
    // أول حساب في النظام يصبح مدير المنصة، ثم يُقفل هذا الخيار نهائياً.
    const becomesAdmin = total === 0;

    if (p.kind === "institution" && becomesAdmin) {
      throw new ApiError(400, "أنشئ حساب مدير المنصة أولاً قبل تسجيل المؤسسات");
    }

    if (p.kind === "citizen" || becomesAdmin) {
      const fullName = (p.fullName ?? "").trim();
      if (fullName.length < 3) throw new ApiError(400, "أدخل الاسم واللقب الكاملين");
      if (!p.dob) throw new ApiError(400, "أدخل تاريخ الميلاد");
      if (!p.idNumber || p.idNumber.replace(/\D/g, "").length < 6) {
        throw new ApiError(400, "رقم بطاقة التعريف الوطنية غير صالح");
      }

      const role = becomesAdmin ? "admin" : "citizen";
      const inserted = await db
        .insert(users)
        .values({
          role,
          phone,
          passwordHash: hashPassword(password),
          fullName,
          dob: p.dob,
          idNumber: p.idNumber.replace(/\D/g, ""),
          cardNumber: role === "citizen" ? makeCardNumber() : null,
        })
        .returning({ id: users.id });

      const userId = inserted[0].id;
      await db.insert(notifications).values({
        userId,
        kind: "info",
        title: becomesAdmin ? "مرحباً بك كمدير للمنصة" : "تم تفعيل بطاقتك الرقمية",
        body: becomesAdmin
          ? "أنت أول حساب في النظام. أضف المؤسسات العمومية وراجع طلبات المؤسسات الخاصة من لوحة الإدارة."
          : "حسابك فعّل مباشرة. ارفع وثائقك الأولى وستظهر هنا في محفظتك.",
      });

      await createSession(userId, role);
      return ok({ ok: true, role });
    }

    if (p.kind !== "institution") throw new ApiError(400, "اختر نوع الحساب أولاً");

    const name = (p.name ?? "").trim();
    const type = (p.type ?? "").trim();
    const wilaya = (p.wilaya ?? "").trim();
    const proPhone = normalize(p.proPhone);
    const manager = (p.manager ?? "").trim();
    const isFreeProfession = FREE_PROFESSIONS.includes(type);

    if (name.length < 3) throw new ApiError(400, "أدخل اسم المؤسسة أو المكتب");
    if (!PRIVATE_TYPES.includes(type)) throw new ApiError(400, "اختر نوع المؤسسة من القائمة");
    if (!wilaya) throw new ApiError(400, "اختر الولاية");
    if (proPhone.length < 9) throw new ApiError(400, "رقم الهاتف المهني غير صالح");
    if (manager.length < 3) throw new ApiError(400, "أدخل اسم المسؤول المباشر");

    if (isFreeProfession) {
      if (!(p.chamberNo ?? "").trim()) throw new ApiError(400, "أدخل رقم القيد في الغرفة/النقابة أو قرار التعيين");
    } else {
      if (!(p.rc ?? "").trim()) throw new ApiError(400, "أدخل رقم السجل التجاري (RC)");
      if (!(p.nif ?? "").trim()) throw new ApiError(400, "أدخل رقم التعريف الجبائي (NIF)");
    }
    if (!p.attachmentData || !p.attachmentName) {
      throw new ApiError(400, "أرفق صورة أو PDF للسجل التجاري أو رخصة الفتح / بطاقة المهنة");
    }
    if (p.attachmentData.length > 6_000_000) {
      throw new ApiError(400, "حجم المرفق كبير جداً (الحد الأقصى 6 ميغابايت)");
    }

    const userInsert = await db
      .insert(users)
      .values({
        role: "institution",
        phone,
        passwordHash: hashPassword(password),
        fullName: name,
      })
      .returning({ id: users.id });

    const userId = userInsert[0].id;

    const instInsert = await db
      .insert(institutions)
      .values({
        userId,
        kind: "private",
        name,
        type,
        wilaya,
        address: p.address ?? null,
        proPhone,
        managerName: manager,
        rc: p.rc ?? null,
        nif: p.nif ?? null,
        chamberNo: p.chamberNo ?? null,
        attachmentName: p.attachmentName,
        attachmentData: p.attachmentData,
        status: "pending",
        plan: planFor("private", type),
        monthlyFee: feeForPlan(planFor("private", type)),
      })
      .returning({ id: institutions.id });

    const admins = await db.select({ id: users.id }).from(users).where(eq(users.role, "admin"));
    if (admins.length) {
      await db.insert(notifications).values(
        admins.map((a) => ({
          userId: a.id,
          kind: "warn",
          title: "طلب اعتماد مؤسسة جديد",
          body: `${name} (${type}) — ${wilaya}. بانتظار مراجعة المرفقات.`,
        })),
      );
    }

    await db.insert(notifications).values({
      userId,
      kind: "info",
      title: "حسابك قيد المراجعة",
      body: "ستظهر بياناتك (السجل التجاري، NIF، المرفق) لمدير المنصة. تُفعّل ميزات الحساب فور الاعتماد.",
    });

    await createSession(userId, "institution");
    return ok({ ok: true, role: "institution" });
  });
}
