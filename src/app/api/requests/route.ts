import { and, desc, eq, gte, lte, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  documents,
  institutions,
  notifications,
  users,
  verifyRequests,
  verificationLogs,
} from "@/db/schema";
import { ApiError, handle, ok, readJson, requireApprovedInstitution, requireUser } from "@/lib/api";
import { CATEGORIES, CHANNEL_LABEL, type DocCategory } from "@/lib/constants";

export const dynamic = "force-dynamic";

const CATEGORY_VALUES = CATEGORIES.map((c) => c.value) as string[];
const ACCESS_MINUTES = 15;

async function closeExpired() {
  await db
    .update(verifyRequests)
    .set({ status: "expired" })
    .where(and(eq(verifyRequests.status, "approved"), lte(verifyRequests.expiresAt, new Date())));
}

export async function GET(req: Request) {
  return handle(async () => {
    await closeExpired();
    const url = new URL(req.url);
    const session = await requireUser();

    if (session.role === "institution") {
      const inst = session.institution!;
      const sent = await db
        .select({
          id: verifyRequests.id,
          citizenName: users.fullName,
          category: verifyRequests.category,
          status: verifyRequests.status,
          channel: verifyRequests.channel,
          reason: verifyRequests.reason,
          createdAt: verifyRequests.createdAt,
          expiresAt: verifyRequests.expiresAt,
        })
        .from(verifyRequests)
        .innerJoin(users, eq(verifyRequests.citizenId, users.id))
        .where(eq(verifyRequests.institutionId, inst.id))
        .orderBy(desc(verifyRequests.createdAt))
        .limit(30);

      const grantRows = await db
        .select()
        .from(verifyRequests)
        .innerJoin(users, eq(verifyRequests.citizenId, users.id))
        .where(
          and(
            eq(verifyRequests.institutionId, inst.id),
            eq(verifyRequests.status, "approved"),
            gte(verifyRequests.expiresAt, new Date()),
          ),
        )
        .orderBy(desc(verifyRequests.createdAt));

      const grants = await Promise.all(
        grantRows.map(async (row) => {
          const r = row.verify_requests;
          const doc = r.documentId
            ? (await db.select().from(documents).where(eq(documents.id, r.documentId)).limit(1))[0]
            : null;
          return {
            id: r.id,
            citizenName: row.users.fullName,
            category: r.category,
            reason: r.reason,
            channel: r.channel,
            expiresAt: r.expiresAt!.toISOString(),
            stampedAt: r.stampedAt,
            document: doc
              ? {
                  id: doc.id,
                  title: doc.title,
                  number: doc.number,
                  issuedAt: doc.issuedAt,
                  expiresAt: doc.expiresAt,
                  authority: doc.authority,
                  paperPlace: doc.paperPlace,
                  notes: doc.notes,
                  fileData: doc.fileData,
                  fileName: doc.fileName,
                  verifiedBy: doc.verifiedBy,
                }
              : null,
          };
        }),
      );

      const logs = await db
        .select()
        .from(verificationLogs)
        .where(eq(verificationLogs.institutionId, inst.id))
        .orderBy(desc(verificationLogs.createdAt))
        .limit(25);

      void url;
      return ok({
        grants,
        sent,
        logs,
        approved: inst.status === "approved",
        institution: {
          name: inst.name,
          type: inst.type,
          kind: inst.kind,
          plan: inst.plan,
          monthlyFee: inst.monthlyFee,
          creditBalance: inst.creditBalance,
        },
      });
    }

    const rows = await db
      .select({
        id: verifyRequests.id,
        institutionName: institutions.name,
        institutionType: institutions.type,
        category: verifyRequests.category,
        reason: verifyRequests.reason,
        channel: verifyRequests.channel,
        status: verifyRequests.status,
        createdAt: verifyRequests.createdAt,
        expiresAt: verifyRequests.expiresAt,
        decidedAt: verifyRequests.decidedAt,
        stampedAt: verifyRequests.stampedAt,
        documentTitle: documents.title,
      })
      .from(verifyRequests)
      .innerJoin(institutions, eq(verifyRequests.institutionId, institutions.id))
      .leftJoin(documents, eq(verifyRequests.documentId, documents.id))
      .where(eq(verifyRequests.citizenId, session.id))
      .orderBy(desc(verifyRequests.createdAt));

    const items = rows.map((r) => ({
      ...r,
      expiresAt: r.expiresAt?.toISOString() ?? null,
      decidedAt: r.decidedAt?.toISOString() ?? null,
      stampedAt: r.stampedAt?.toISOString() ?? null,
      createdAt: r.createdAt.toISOString(),
    }));

    return ok({ items });
  });
}

/**
 * التحقق الفوري بالبطاقة: الموظف يمسح رمز QR / يمرّر البطاقة (NFC) والنتيجة فورية.
 * يُظهر النظام الوثيقة المطلوبة فقط، ويرفض تلقائياً إن كانت البطاقة مجمّدة.
 */
export async function POST(req: Request) {
  return handle(async () => {
    const session = await requireUser(["institution"]);
    const inst = requireApprovedInstitution(session);
    const p = await readJson<{
      cardNumber?: string;
      category?: DocCategory;
      reason?: string;
      channel?: string;
    }>(req);

    const card = (p.cardNumber ?? "").trim().toUpperCase();
    const channel = ["qr", "nfc", "manual"].includes(p.channel ?? "") ? p.channel! : "qr";
    const channelLabel = CHANNEL_LABEL[channel] ?? CHANNEL_LABEL.qr;
    if (!card) throw new ApiError(400, "أدخل رمز بطاقة المواطن أو امسح رمز QR");
    if (!p.category || !CATEGORY_VALUES.includes(p.category)) {
      throw new ApiError(400, "اختر نوع الوثيقة المطلوبة");
    }

    const citizens = await db
      .select()
      .from(users)
      .where(and(eq(users.cardNumber, card), eq(users.role, "citizen")))
      .limit(1);
    const citizen = citizens[0];
    if (!citizen) throw new ApiError(404, "لا يوجد مواطن بهذا الرمز — تحقّق من البطاقة");

    // بطاقة مجمّدة من صاحبها: رفض تلقائي فوري
    if (citizen.cardFrozen || citizen.frozen) {
      await db.insert(verifyRequests).values({
        institutionId: inst.id,
        citizenId: citizen.id,
        category: p.category,
        channel,
        reason: "بطاقة المواطن مجمّدة — رفض تلقائي",
        status: "rejected",
        decidedAt: new Date(),
      });
      await db.insert(verificationLogs).values({
        institutionId: inst.id,
        citizenName: citizen.fullName,
        category: p.category,
        action: "رفض تلقائي: البطاقة مجمّدة",
      });
      await db.insert(notifications).values({
        userId: citizen.id,
        kind: "warn",
        title: "رُفض طلب تحقق: البطاقة مجمّدة",
        body: `حاولت ${inst.name} فحص بطاقتك، فرفض النظام الطلب تلقائياً لأنك جمّدتها.`,
      });
      return ok({
        ok: false,
        rejected: true,
        citizenName: citizen.fullName,
        reason: "بطاقة المواطن مجمّدة — رفض تلقائي",
      });
    }

    // الوثيقة المطلوبة فقط من التصنيف المطلوب (الأحدث غير المنتهية)
    const candidates = await db
      .select()
      .from(documents)
      .where(and(eq(documents.citizenId, citizen.id), eq(documents.category, p.category)))
      .orderBy(desc(documents.createdAt));
    const now = new Date();
    const doc =
      candidates.find((d) => !d.expiresAt || new Date(d.expiresAt).getTime() >= now.getTime()) ??
      candidates[0];

    if (!doc) {
      await db.insert(verifyRequests).values({
        institutionId: inst.id,
        citizenId: citizen.id,
        category: p.category,
        channel,
        reason: "لا توجد وثيقة من هذا التصنيف لدى المواطن",
        status: "rejected",
        decidedAt: new Date(),
      });
      await db.insert(verificationLogs).values({
        institutionId: inst.id,
        citizenName: citizen.fullName,
        category: p.category,
        action: "رفض: لا توجد وثيقة من هذا التصنيف",
      });
      return ok({
        ok: false,
        missing: true,
        citizenName: citizen.fullName,
        reason: "لا توجد وثيقة من هذا التصنيف لدى المواطن",
      });
    }

    const expiresAt = new Date(Date.now() + ACCESS_MINUTES * 60 * 1000);
    const inserted = await db
      .insert(verifyRequests)
      .values({
        institutionId: inst.id,
        citizenId: citizen.id,
        category: doc.category,
        channel,
        reason: p.reason?.trim() || `فحص فوري: ${doc.title}`,
        status: "approved",
        documentId: doc.id,
        expiresAt,
        decidedAt: new Date(),
      })
      .returning({ id: verifyRequests.id });

    // خصم رصيد عمليات التحقق لقطاع الشركات والتأمينات
    if (inst.plan === "company") {
      await db
        .update(institutions)
        .set({ creditBalance: sql`greatest(${institutions.creditBalance} - 1, 0)` })
        .where(eq(institutions.id, inst.id));
    }

    await db.insert(verificationLogs).values({
      institutionId: inst.id,
      citizenName: citizen.fullName,
      category: doc.category,
      action: `فحص فوري: ${channelLabel} — جلسة ${ACCESS_MINUTES} دقيقة`,
    });

    await db.insert(notifications).values({
      userId: citizen.id,
      kind: "scan",
      title: `فُحصت وثيقتك: ${doc.title}`,
      body: `${inst.name} — ${channelLabel}. الوثيقة المطلوبة فقط هي التي ظهرت للموظف.`,
    });

    return ok({
      ok: true,
      session: {
        id: inserted[0].id,
        citizenName: citizen.fullName,
        category: doc.category,
        reason: p.reason?.trim() || `فحص فوري: ${doc.title}`,
        channel,
        expiresAt: expiresAt.toISOString(),
        stampedAt: null,
        document: {
          id: doc.id,
          title: doc.title,
          number: doc.number,
          issuedAt: doc.issuedAt,
          expiresAt: doc.expiresAt,
          authority: doc.authority,
          paperPlace: doc.paperPlace,
          notes: doc.notes,
          fileData: doc.fileData,
          fileName: doc.fileName,
          verifiedBy: doc.verifiedBy,
        },
      },
    });
  });
}
