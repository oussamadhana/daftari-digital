import { and, desc, eq, gte, lte, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  appointments,
  documents,
  institutions,
  slots,
  users,
  verifyRequests,
} from "@/db/schema";
import { handle, ok, requireUser } from "@/lib/api";
import { daysLeft } from "@/lib/format";

export const dynamic = "force-dynamic";

const today = () => new Date().toISOString().slice(0, 10);

export async function GET() {
  return handle(async () => {
    const session = await requireUser();

    // إغلاق تلقائي للصلاحيات المنتهية
    await db
      .update(verifyRequests)
      .set({ status: "expired" })
      .where(
        and(eq(verifyRequests.status, "approved"), lte(verifyRequests.expiresAt, new Date())),
      );

    if (session.role === "citizen") {
      const docs = await db
        .select()
        .from(documents)
        .where(eq(documents.citizenId, session.id));

      const alerts = docs
        .map((d) => ({ id: d.id, title: d.title, category: d.category, expiresAt: d.expiresAt, days: daysLeft(d.expiresAt) }))
        .filter((d) => d.expiresAt && (d.days ?? 999) <= 30)
        .sort((a, b) => (a.days ?? 0) - (b.days ?? 0));

      const checks = await db
        .select({
          id: verifyRequests.id,
          institutionName: institutions.name,
          institutionType: institutions.type,
          category: verifyRequests.category,
          channel: verifyRequests.channel,
          reason: verifyRequests.reason,
          status: verifyRequests.status,
          createdAt: verifyRequests.createdAt,
          expiresAt: verifyRequests.expiresAt,
          stampedAt: verifyRequests.stampedAt,
          documentTitle: documents.title,
        })
        .from(verifyRequests)
        .innerJoin(institutions, eq(verifyRequests.institutionId, institutions.id))
        .leftJoin(documents, eq(verifyRequests.documentId, documents.id))
        .where(eq(verifyRequests.citizenId, session.id))
        .orderBy(desc(verifyRequests.createdAt))
        .limit(5);

      const appts = await db
        .select({
          id: appointments.id,
          ticket: appointments.ticket,
          status: appointments.status,
          slotId: appointments.slotId,
          day: slots.day,
          time: slots.time,
          service: slots.service,
          institutionName: institutions.name,
        })
        .from(appointments)
        .innerJoin(slots, eq(appointments.slotId, slots.id))
        .innerJoin(institutions, eq(slots.institutionId, institutions.id))
        .where(and(eq(appointments.citizenId, session.id), eq(appointments.status, "booked")))
        .orderBy(slots.day, slots.time)
        .limit(4);

      const apptsWithQueue = await Promise.all(
        appts.map(async (a) => {
          const [ahead] = await db
            .select({ n: sql<number>`count(*)::int` })
            .from(appointments)
            .where(
              and(
                eq(appointments.slotId, a.slotId),
                eq(appointments.status, "booked"),
                lte(appointments.ticket, a.ticket),
              ),
            );
          const peopleAhead = Math.max(0, (ahead?.n ?? 1) - 1);
          return { ...a, peopleAhead, position: peopleAhead + 1, etaMinutes: peopleAhead * 12 };
        }),
      );

      const recentDocs = await db
        .select({
          id: documents.id,
          title: documents.title,
          category: documents.category,
          verifiedBy: documents.verifiedBy,
          expiresAt: documents.expiresAt,
        })
        .from(documents)
        .where(eq(documents.citizenId, session.id))
        .orderBy(desc(documents.createdAt))
        .limit(6);

      return ok({
        user: {
          fullName: session.fullName,
          cardNumber: session.cardNumber ?? "—",
          frozen: session.cardFrozen,
          dob: session.dob,
          idNumber: session.idNumber,
          phone: session.phone,
        },
        stats: {
          documents: docs.length,
          expiring: alerts.length,
          checks: checks.length,
          appointments: appts.length,
        },
        alerts,
        checks,
        appointments: apptsWithQueue,
        recentDocs,
        premium: session.premium,
      });
    }

    if (session.role === "institution") {
      const inst = session.institution!;
      const [pendingInst] = await db
        .select({ n: sql<number>`count(*)::int` })
        .from(verifyRequests)
        .where(and(eq(verifyRequests.institutionId, inst.id), eq(verifyRequests.status, "pending")));

      const grantsRows = await db
        .select()
        .from(verifyRequests)
        .where(
          and(
            eq(verifyRequests.institutionId, inst.id),
            eq(verifyRequests.status, "approved"),
            gte(verifyRequests.expiresAt, new Date()),
          ),
        );

      const [logCount] = await db
        .select({ n: sql<number>`count(*)::int` })
        .from(verifyRequests)
        .where(eq(verifyRequests.institutionId, inst.id));

      const [slotStats] = await db
        .select({ n: sql<number>`count(*)::int` })
        .from(slots)
        .where(eq(slots.institutionId, inst.id));

      return ok({
        user: {
          fullName: session.fullName,
          cardNumber: "",
          frozen: session.frozen,
          dob: null,
          idNumber: null,
          phone: session.phone,
        },
        institution: {
          name: inst.name,
          type: inst.type,
          kind: inst.kind,
          wilaya: inst.wilaya,
          status: inst.status,
          plan: inst.plan,
          monthlyFee: inst.monthlyFee,
          creditBalance: inst.creditBalance,
        },
        stats: {
          documents: logCount?.n ?? 0,
          expiring: slotStats?.n ?? 0,
          pending: pendingInst?.n ?? 0,
          appointments: grantsRows.length,
        },
        alerts: [],
        pending: [],
        appointments: [],
        recentDocs: [],
      });
    }

    const [citizens] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(users)
      .where(eq(users.role, "citizen"));
    const [reqCount] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(verifyRequests);
    const [apptCount] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(appointments)
      .where(eq(appointments.status, "booked"));
    const [instCount] = await db.select({ n: sql<number>`count(*)::int` }).from(institutions);

    return ok({
      user: {
        fullName: session.fullName,
        cardNumber: "",
        frozen: false,
        dob: null,
        idNumber: null,
        phone: session.phone,
      },
      stats: {
        documents: citizens.n,
        expiring: 0,
        pending: instCount.n,
        appointments: reqCount.n,
      },
      alerts: [],
      pending: [],
      appointments: [],
      recentDocs: [],
      extra: { citizens: citizens.n, requests: reqCount.n, appointments: apptCount.n },
    });
  });
}
