import { and, asc, eq, gte, sql } from "drizzle-orm";
import { db } from "@/db";
import { appointments, institutions, slots, users } from "@/db/schema";
import { ApiError, handle, ok, readJson, requireApprovedInstitution, requireUser } from "@/lib/api";

export const dynamic = "force-dynamic";

const today = () => new Date().toISOString().slice(0, 10);

/** الجدول العام: مؤسسات معتمدة + أوقات قادمة متاحة */
async function publicList() {
  const insts = await db
    .select()
    .from(institutions)
    .where(and(eq(institutions.status, "approved"), eq(institutions.frozen, false)))
    .orderBy(asc(institutions.name));

  const upcoming = await db
    .select()
    .from(slots)
    .where(
      and(
        eq(slots.closed, false),
        gte(slots.day, today()),
      ),
    )
    .orderBy(asc(slots.day), asc(slots.time));

  const result = await Promise.all(
    insts.map(async (i) => {
      const mine = upcoming.filter((s) => s.institutionId === i.id);
      const withRemaining = await Promise.all(
        mine.map(async (s) => {
          const [booked] = await db
            .select({ n: sql<number>`count(*)::int` })
            .from(appointments)
            .where(and(eq(appointments.slotId, s.id), eq(appointments.status, "booked")));
          const remaining = Math.max(0, s.capacity - (booked?.n ?? 0));
          return {
            id: s.id,
            service: s.service,
            day: s.day,
            time: s.time,
            capacity: s.capacity,
            remaining,
          };
        }),
      );
      return {
        id: i.id,
        name: i.name,
        type: i.type,
        kind: i.kind,
        wilaya: i.wilaya,
        address: i.address,
        slots: withRemaining.filter((s) => s.remaining > 0),
      };
    }),
  );

  return result.filter((i) => i.slots.length > 0);
}

/** جدول المؤسسة: مواعيدها وحجوزاتها */
async function mine(institutionId: number) {
  const list = await db
    .select()
    .from(slots)
    .where(eq(slots.institutionId, institutionId))
    .orderBy(asc(slots.day), asc(slots.time));

  const result = await Promise.all(
    list.map(async (s) => {
      const rows = await db
        .select({
          id: appointments.id,
          ticket: appointments.ticket,
          status: appointments.status,
          citizenName: users.fullName,
        })
        .from(appointments)
        .innerJoin(users, eq(appointments.citizenId, users.id))
        .where(eq(appointments.slotId, s.id))
        .orderBy(appointments.ticket);

      const active = rows.filter((b) => b.status === "booked").length;
      const remaining = Math.max(0, s.capacity - active);
      return {
        id: s.id,
        service: s.service,
        day: s.day,
        time: s.time,
        capacity: s.capacity,
        closed: s.closed || remaining === 0,
        remaining,
        bookings: rows.map((b) => ({
          id: b.id,
          ticket: b.ticket,
          citizenName: b.citizenName,
          status: b.status,
        })),
      };
    }),
  );
  return result;
}

export async function GET(req: Request) {
  return handle(async () => {
    const url = new URL(req.url);
    if (url.searchParams.get("scope") === "mine") {
      const session = await requireUser(["institution"]);
      return ok({ items: await mine(session.institution!.id) });
    }
    return ok({ items: await publicList() });
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    const session = await requireUser(["institution"]);
    const inst = requireApprovedInstitution(session);
    const p = await readJson<{ service?: string; day?: string; time?: string; capacity?: number }>(req);

    const service = (p.service ?? "").trim();
    if (service.length < 2) throw new ApiError(400, "أدخل اسم الخدمة");
    if (!p.day || p.day < today()) throw new ApiError(400, "اختر يوماً من اليوم فما بعد");
    if (!p.time || !/^\d{2}:\d{2}$/.test(p.time)) throw new ApiError(400, "أدخل ساعة صحيحة");
    const capacity = Number(p.capacity);
    if (!Number.isFinite(capacity) || capacity < 1 || capacity > 200) {
      throw new ApiError(400, "عدد الأماكن بين 1 و200");
    }

    const inserted = await db
      .insert(slots)
      .values({
        institutionId: inst.id,
        service,
        day: p.day,
        time: p.time,
        capacity: Math.round(capacity),
      })
      .returning();

    return ok({ item: inserted[0] });
  });
}

export async function PATCH(req: Request) {
  return handle(async () => {
    const session = await requireUser(["institution"]);
    const inst = requireApprovedInstitution(session);
    const p = await readJson<{ id?: number; closed?: boolean }>(req);
    if (!p.id) throw new ApiError(400, "معرّف الموعد مطلوب");

    const rows = await db
      .select({ id: slots.id })
      .from(slots)
      .where(and(eq(slots.id, p.id), eq(slots.institutionId, inst.id)))
      .limit(1);
    if (!rows[0]) throw new ApiError(404, "الموعد غير موجود");

    await db.update(slots).set({ closed: !!p.closed }).where(eq(slots.id, p.id));
    return ok({ ok: true });
  });
}
