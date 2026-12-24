import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { documents, institutions, notifications, users, verifyRequests, verificationLogs } from "@/db/schema";
import { ApiError, handle, ok, readJson, requireUser } from "@/lib/api";
import { CATEGORIES } from "@/lib/constants";

export const dynamic = "force-dynamic";

const ACCESS_MINUTES = 15;

async function load(id: number) {
  const rows = await db.select().from(verifyRequests).where(eq(verifyRequests.id, id)).limit(1);
  if (!rows[0]) throw new ApiError(404, "الطلب غير موجود");
  return rows[0];
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const { id } = await ctx.params;
    const requestId = Number(id);
    if (!Number.isFinite(requestId)) throw new ApiError(400, "معرّف غير صالح");
    const body = await readJson<{ action?: string; documentId?: number }>(req);
    const action = body.action ?? "";
    const request = await load(requestId);

    // ————— المواطن: موافقة أو رفض —————
    if (action === "approve" || action === "reject") {
      const session = await requireUser(["citizen"]);
      if (request.citizenId !== session.id) throw new ApiError(403, "هذا الطلب ليس لك");
      if (request.status !== "pending") throw new ApiError(409, "تم الرد على هذا الطلب مسبقاً");

      if (action === "reject") {
        const updated = await db
          .update(verifyRequests)
          .set({ status: "rejected", decidedAt: new Date() })
          .where(eq(verifyRequests.id, requestId))
          .returning();

        await db.insert(verificationLogs).values({
          institutionId: request.institutionId,
          citizenName: session.fullName,
          category: request.category,
          action: "رفض الطلب من المواطن",
        });

        const inst = (
          await db.select().from(institutions).where(eq(institutions.id, request.institutionId))
        )[0];
        if (inst?.userId) {
          await db.insert(notifications).values({
            userId: inst.userId,
            kind: "info",
            title: "رفض المواطن طلب التحقق",
            body: `${session.fullName} رفض منح الاطلاع على «${CATEGORIES.find((c) => c.value === request.category)?.label}».`,
          });
        }
        return ok({ item: updated[0] });
      }

      // الموافقة: وثيقة واحدة فقط
      const docId = body.documentId;
      if (!docId) throw new ApiError(400, "اختر الوثيقة المطلوبة أولاً");
      const docs = await db
        .select()
        .from(documents)
        .where(and(eq(documents.id, docId), eq(documents.citizenId, session.id)))
        .limit(1);
      if (!docs[0]) throw new ApiError(404, "الوثيقة غير موجودة في محفظتك");
      if (docs[0].category !== request.category) {
        throw new ApiError(400, "الوثيقة المختارة لا تطابق التصنيف المطلوب");
      }

      const expiresAt = new Date(Date.now() + ACCESS_MINUTES * 60 * 1000);
      const updated = await db
        .update(verifyRequests)
        .set({ status: "approved", documentId: docId, expiresAt, decidedAt: new Date() })
        .where(eq(verifyRequests.id, requestId))
        .returning();

      const inst = (
        await db.select().from(institutions).where(eq(institutions.id, request.institutionId))
      )[0];
      if (inst?.userId) {
        await db.insert(notifications).values({
          userId: inst.userId,
          kind: "access",
          title: " المواطن وافق على الاطلاع",
          body: `صلاحية سارية لمدة ${ACCESS_MINUTES} دقيقة على وثيقة واحدة فقط.`,
        });
      }

      return ok({ item: updated[0], expiresAt: expiresAt.toISOString() });
    }

    // ————— المؤسسة: ختم أو إغلاق مبكر —————
    if (action === "stamp" || action === "revoke") {
      const session = await requireUser(["institution"]);
      const inst = session.institution!;
      if (inst.status !== "approved") {
        throw new ApiError(403, "حساب المؤسسة قيد المراجعة ولم يُعتمد بعد");
      }
      if (request.institutionId !== inst.id) throw new ApiError(403, "هذا الطلب لا يخص مؤسستك");

      if (action === "revoke") {
        await db
          .update(verifyRequests)
          .set({ status: "expired", expiresAt: new Date() })
          .where(eq(verifyRequests.id, requestId));
        await db.insert(verificationLogs).values({
          institutionId: inst.id,
          citizenName: session.fullName,
          category: request.category,
          action: "إغلاق الوصول قبل موعده",
        });
        return ok({ ok: true });
      }

      if (request.status !== "approved") throw new ApiError(409, "لا توجد موافقة سارية");
      if (!request.expiresAt || request.expiresAt.getTime() < Date.now()) {
        await db
          .update(verifyRequests)
          .set({ status: "expired" })
          .where(eq(verifyRequests.id, requestId));
        throw new ApiError(410, "انتهت صلاحية الاطلاع (15 دقيقة) — أعد إرسال الطلب");
      }
      if (!request.documentId) throw new ApiError(400, "لا توجد وثيقة مرتبطة بالطلب");
      if (request.stampedAt) throw new ApiError(409, "خُتمت هذه الوثيقة مسبقاً");

      const citizen = (
        await db.select().from(users).where(eq(users.id, request.citizenId)).limit(1)
      )[0];

      await db
        .update(documents)
        .set({ verifiedBy: inst.name, verifiedAt: new Date() })
        .where(eq(documents.id, request.documentId));
      await db
        .update(verifyRequests)
        .set({ stampedAt: new Date() })
        .where(eq(verifyRequests.id, requestId));
      await db.insert(verificationLogs).values({
        institutionId: inst.id,
        citizenName: citizen?.fullName ?? "مواطن",
        category: request.category,
        action: "ختم: مصادق عليها",
      });
      if (citizen) {
        await db.insert(notifications).values({
          userId: citizen.id,
          kind: "stamp",
          title: "ختم توثيق جديد على وثيقتك",
          body: `ختمت ${inst.name} وثيقتك: أصبحت «مصادق عليها» في محفظتك.`,
        });
      }

      return ok({ ok: true });
    }

    throw new ApiError(400, "إجراء غير معروف");
  });
}
