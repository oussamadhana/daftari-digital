import { and, count, eq, gte, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  appointments,
  documents,
  institutions,
  notifications,
  users,
  verifyRequests,
} from "@/db/schema";
import { ApiError, handle, ok, readJson, requireUser } from "@/lib/api";
import { hashPassword } from "@/lib/auth";
import { CITIZEN_PREMIUM, estimateInvoice, feeForPlan, SEGMENTS, segmentFor } from "@/lib/billing";
import { buildRevenue } from "@/lib/revenue";
import { PUBLIC_TYPES, WILAYAS } from "@/lib/constants";

export const dynamic = "force-dynamic";

export async function GET() {
  return handle(async () => {
    await requireUser(["admin"]);

    const [citizens] = await db
      .select({ n: count() })
      .from(users)
      .where(eq(users.role, "citizen"));
    const [instCount] = await db.select({ n: count() }).from(institutions);
    const [pendingInst] = await db
      .select({ n: count() })
      .from(institutions)
      .where(eq(institutions.status, "pending"));
    const [reqCount] = await db.select({ n: count() }).from(verifyRequests);
    const [apptCount] = await db
      .select({ n: count() })
      .from(appointments)
      .where(eq(appointments.status, "booked"));
    const [docCount] = await db.select({ n: count() }).from(documents);
    const [liveGrants] = await db
      .select({ n: count() })
      .from(verifyRequests)
      .where(sql`${verifyRequests.status} = 'approved' AND ${verifyRequests.expiresAt} > now()`);

    const pending = await db
      .select()
      .from(institutions)
      .where(eq(institutions.status, "pending"))
      .orderBy(institutions.createdAt);

    const allInsts = await db.select().from(institutions).orderBy(institutions.name);

    const shape = (i: typeof pending[number]) => ({
      id: i.id,
      userId: i.userId,
      kind: i.kind,
      name: i.name,
      type: i.type,
      wilaya: i.wilaya,
      address: i.address,
      proPhone: i.proPhone,
      managerName: i.managerName,
      rc: i.rc,
      nif: i.nif,
      chamberNo: i.chamberNo,
      attachmentName: i.attachmentName,
      attachmentData: i.attachmentData,
      status: i.status,
      plan: i.plan,
      monthlyFee: i.monthlyFee,
      creditBalance: i.creditBalance,
      rejectReason: i.rejectReason,
      frozen: i.frozen,
      createdAt: i.createdAt.toISOString(),
    });

    return ok({
      stats: {
        citizens: citizens.n,
        institutions: instCount.n,
        pending: pendingInst.n,
        requests: reqCount.n,
        liveGrants: liveGrants.n,
        appointments: apptCount.n,
        documents: docCount.n,
      },
      pending: pending.map(shape),
      institutions: allInsts.map(shape),
      billing: await billingSummary(allInsts),
    });
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    const admin = await requireUser(["admin"]);
    const p = await readJson<{
      action?: string;
      institutionId?: number;
      reason?: string;
      userId?: number;
      frozen?: boolean;
      name?: string;
      type?: string;
      wilaya?: string;
      address?: string;
      proPhone?: string;
      managerName?: string;
      phone?: string;
      password?: string;
      plan?: string;
      monthlyFee?: number;
      creditBalance?: number;
    }>(req);

    if (p.action === "approve" || p.action === "reject") {
      if (!p.institutionId) throw new ApiError(400, "معرّف المؤسسة مطلوب");
      const rows = await db
        .select()
        .from(institutions)
        .where(eq(institutions.id, p.institutionId))
        .limit(1);
      const inst = rows[0];
      if (!inst) throw new ApiError(404, "المؤسسة غير موجودة");

      if (p.action === "approve") {
        await db
          .update(institutions)
          .set({ status: "approved", rejectReason: null })
          .where(eq(institutions.id, inst.id));
        if (inst.userId) {
          await db.insert(notifications).values({
            userId: inst.userId,
            kind: "info",
            title: "اعتُمد حساب المؤسسة",
            body: "تم اعتماد الملف وتفعيل الميزات: طلب التحقق ونشر المواعيد متاحان الآن.",
          });
        }
        return ok({ ok: true });
      }

      const reason = (p.reason ?? "").trim();
      if (reason.length < 5) throw new ApiError(400, "أدخل سبب الرفض (5 أحرف على الأقل)");
      await db
        .update(institutions)
        .set({ status: "rejected", rejectReason: reason })
        .where(eq(institutions.id, inst.id));
      if (inst.userId) {
        await db.insert(notifications).values({
          userId: inst.userId,
          kind: "warn",
          title: "رُفض طلب اعتماد المؤسسة",
          body: `السبب: ${reason}`,
        });
      }
      return ok({ ok: true });
    }

    if (p.action === "addPublic") {
      const name = (p.name ?? "").trim();
      const type = (p.type ?? "").trim();
      const wilaya = (p.wilaya ?? "").trim();
      const proPhone = (p.proPhone ?? "").replace(/[\s\-()]/g, "");
      const managerName = (p.managerName ?? "").trim();
      const phone = (p.phone ?? "").replace(/[\s\-()]/g, "");
      const password = p.password ?? "daftari123";

      if (name.length < 3) throw new ApiError(400, "أدخل اسم المؤسسة");
      if (!PUBLIC_TYPES.includes(type)) throw new ApiError(400, "اختر نوعاً صحيحاً");
      if (!WILAYAS.some(([code, label]) => wilaya === `${code} - ${label}`)) {
        throw new ApiError(400, "اختر الولاية");
      }
      if (proPhone.length < 9) throw new ApiError(400, "الهاتف المهني غير صالح");
      if (managerName.length < 3) throw new ApiError(400, "أدخل اسم المسؤول");
      if (phone.length < 9) throw new ApiError(400, "رقم الدخول غير صالح");
      if (password.length < 6) throw new ApiError(400, "كلمة المرور 6 أحرف على الأقل");

      const exists = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.phone, phone))
        .limit(1);
      if (exists.length) throw new ApiError(409, "رقم الدخول مستخدم مسبقاً");

      const created = await db
        .insert(users)
        .values({
          role: "institution",
          phone,
          passwordHash: hashPassword(password),
          fullName: name,
          cardNumber: null,
        })
        .returning({ id: users.id });

      await db.insert(institutions).values({
        userId: created[0].id,
        kind: "public",
        name,
        type,
        wilaya,
        address: p.address?.trim() || null,
        proPhone,
        managerName,
        status: "approved",
        plan: "free",
        monthlyFee: 0,
      });

      await db.insert(notifications).values({
        userId: created[0].id,
        kind: "info",
        title: "حساب مؤسسة عمومية مفعّل",
        body: "يمكنكم الآن إرسال طلبات التحقق ونشر المواعيد.",
      });

      return ok({ ok: true });
    }

    if (p.action === "setPlan") {
      if (!p.institutionId) throw new ApiError(400, "معرّف المؤسسة مطلوب");
      const rows = await db
        .select()
        .from(institutions)
        .where(eq(institutions.id, p.institutionId))
        .limit(1);
      const inst = rows[0];
      if (!inst) throw new ApiError(404, "المؤسسة غير موجودة");
      if (inst.kind === "public") {
        throw new ApiError(400, "القطاع العام مجاني دائماً ولا تُطبَّق عليه الباقات");
      }
      const plan = p.plan ?? "";
      if (!["company", "clinic", "freelance"].includes(plan)) {
        throw new ApiError(400, "باقة غير صالحة");
      }
      await db
        .update(institutions)
        .set({
          plan,
          monthlyFee: p.monthlyFee ?? feeForPlan(plan),
          ...(typeof p.creditBalance === "number"
            ? { creditBalance: Math.max(0, Math.round(p.creditBalance)) }
            : {}),
        })
        .where(eq(institutions.id, inst.id));
      if (inst.userId) {
        await db.insert(notifications).values({
          userId: inst.userId,
          kind: "info",
          title: "تحديث الباقة",
          body: `أُسندت إليكم باقة جديدة بقيمة ${p.monthlyFee ?? feeForPlan(plan)} د.ج شهرياً.`,
        });
      }
      return ok({ ok: true });
    }

    if (p.action === "freeze") {
      if (!p.userId) throw new ApiError(400, "معرّف الحساب مطلوب");
      const rows = await db.select().from(users).where(eq(users.id, p.userId)).limit(1);
      const target = rows[0];
      if (!target) throw new ApiError(404, "الحساب غير موجود");
      if (target.role === "admin") throw new ApiError(403, "لا يمكن تجميد حساب مدير");

      const frozen = !!p.frozen;
      await db.update(users).set({ frozen }).where(eq(users.id, target.id));
      if (target.role === "institution") {
        await db.update(institutions).set({ frozen }).where(eq(institutions.userId, target.id));
      }
      await db.insert(notifications).values({
        userId: target.id,
        kind: frozen ? "warn" : "info",
        title: frozen ? "جُمّد حسابك" : "أُلغي تجميد حسابك",
        body: frozen
          ? "لا يمكن استخدام الميزات حتى إعادة التفعيل من إدارة المنصة."
          : "استُعيدت الميزات إلى حسابك.",
      });

      return ok({ ok: true, frozen });
    }

    void admin;
    void sql;
    throw new ApiError(400, "إجراء غير معروف");
  });
}

/** ملخّص نموذج العمل: القطاع العام مجاني، والقطاع الخاص باشتراكات وعمولات */
async function billingSummary(allInsts: (typeof institutions.$inferSelect)[]) {
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);

  const usedRows = await db
    .select({ institutionId: verifyRequests.institutionId, n: count() })
    .from(verifyRequests)
    .where(and(ne(verifyRequests.status, "pending"), gte(verifyRequests.createdAt, monthStart)))
    .groupBy(verifyRequests.institutionId);
  const used = new Map(usedRows.map((r) => [r.institutionId, Number(r.n)]));

  const [premiumRow] = await db
    .select({ n: count() })
    .from(users)
    .where(and(eq(users.role, "citizen"), eq(users.premium, true)));
  const premiumCitizens = Number(premiumRow?.n ?? 0);

  const rows = allInsts.map((i) => {
    const verifications = used.get(i.id) ?? 0;
    const segment = i.kind === "public" ? ("public" as const) : segmentFor("private", i.type);
    const info = segment === "public" ? SEGMENTS.public : SEGMENTS[segment];
    const total = i.kind === "public" ? 0 : estimateInvoice(i.plan, verifications);
    return {
      id: i.id,
      name: i.name,
      type: i.type,
      kind: i.kind,
      status: i.status,
      plan: i.plan,
      monthlyFee: i.monthlyFee,
      creditBalance: i.creditBalance,
      segment,
      verifications,
      included: info.includedVerifications,
      extra: Math.max(0, verifications - info.includedVerifications),
      total,
    };
  });

  const activePrivate = rows.filter((r) => r.kind === "private" && r.status === "approved");
  const subscriptions = activePrivate.reduce((sum, r) => sum + r.monthlyFee, 0);
  const overage = activePrivate.reduce((sum, r) => sum + (r.total - r.monthlyFee), 0);
  const premiumRevenue = premiumCitizens * CITIZEN_PREMIUM.monthlyFee;

  const segments = [
    {
      key: "public",
      label: "القطاع العام (مجاني)",
      count: allInsts.filter((i) => i.kind === "public" && i.status === "approved").length,
      revenue: 0,
    },
    {
      key: "company",
      label: "الشركات والتأمينات",
      count: activePrivate.filter((r) => r.plan === "company").length,
      revenue: activePrivate.filter((r) => r.plan === "company").reduce((a, r) => a + r.total, 0),
    },
    {
      key: "clinic",
      label: "العيادات والمخابر والصيدليات",
      count: activePrivate.filter((r) => r.plan === "clinic").length,
      revenue: activePrivate.filter((r) => r.plan === "clinic").reduce((a, r) => a + r.total, 0),
    },
    {
      key: "freelance",
      label: "الموثقون والمحامون",
      count: activePrivate.filter((r) => r.plan === "freelance").length,
      revenue: activePrivate.filter((r) => r.plan === "freelance").reduce((a, r) => a + r.total, 0),
    },
    {
      key: "citizen",
      label: "الباقة المميزة للمواطن",
      count: premiumCitizens,
      revenue: premiumRevenue,
    },
  ];

  return {
    rows,
    segments,
    revenue: buildRevenue(),
    mrr: subscriptions + overage + premiumRevenue,
    subscriptions,
    overage,
    premiumRevenue,
    premiumCitizens,
    freeInstitutions: allInsts.filter((i) => i.kind === "public").length,
    verificationsThisMonth: [...used.values()].reduce((a, b) => a + b, 0),
  };
}
