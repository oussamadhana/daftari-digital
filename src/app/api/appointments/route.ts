import { and, asc, eq, lte, sql } from "drizzle-orm";
import { db } from "@/db";
import { appointments, institutions, slots } from "@/db/schema";
import { ApiError, handle, ok, readJson, requireUser } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET() {
  return handle(async () => {
    const session = await requireUser(["citizen"]);
    const rows = await db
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
      .where(eq(appointments.citizenId, session.id))
      .orderBy(asc(slots.day), asc(slots.time));

    const items = await Promise.all(
      rows.map(async (r) => {
        if (r.status !== "booked") {
          return { ...r, peopleAhead: null as number | null, position: null as number | null, etaMinutes: null as number | null };
        }
        const [ahead] = await db
          .select({ n: sql<number>`count(*)::int` })
          .from(appointments)
          .where(
            and(
              eq(appointments.slotId, r.slotId),
              eq(appointments.status, "booked"),
              lte(appointments.ticket, r.ticket),
            ),
          );
        const peopleAhead = Math.max(0, (ahead?.n ?? 1) - 1);
        return {
          ...r,
          peopleAhead,
          position: peopleAhead + 1,
          etaMinutes: peopleAhead * 12,
        };
      }),
    );

    return ok({ items });
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    const session = await requireUser(["citizen"]);
    if (session.frozen) throw new ApiError(403, "حسابك مجمّد — لا يمكن الحجز");
    const p = await readJson<{ slotId?: number }>(req);
    if (!p.slotId) throw new ApiError(400, "اختر الموعد أولاً");

    const slotRows = await db.select().from(slots).where(eq(slots.id, p.slotId)).limit(1);
    const slot = slotRows[0];
    if (!slot) throw new ApiError(404, "الموعد غير موجود");
    if (slot.closed) throw new ApiError(409, "هذا الموعد مغلق");
    if (slot.day < new Date().toISOString().slice(0, 10)) {
      throw new ApiError(409, "هذا الموعد انقضى");
    }

    const [booked] = await db
      .select({ ids: appointments.id })
      .from(appointments)
      .where(
        and(eq(appointments.slotId, slot.id), eq(appointments.status, "booked")),
      );
    void booked;

    const active = await db
      .select({ id: appointments.id })
      .from(appointments)
      .where(and(eq(appointments.slotId, slot.id), eq(appointments.status, "booked")));
    if (active.length >= slot.capacity) {
      throw new ApiError(409, "اكتملت أماكن هذا الموعد، اختر وقتاً آخر");
    }

    const mine = await db
      .select({ id: appointments.id })
      .from(appointments)
      .where(
        and(
          eq(appointments.slotId, slot.id),
          eq(appointments.citizenId, session.id),
          eq(appointments.status, "booked"),
        ),
      )
      .limit(1);
    if (mine.length) throw new ApiError(409, "لديك حجز ساري على هذا الموعد مسبقاً");

    const inst = (
      await db.select().from(institutions).where(eq(institutions.id, slot.institutionId))
    )[0];
    const letter = String.fromCharCode(65 + ((inst?.id ?? 0) % 26));
    const ticket = `${letter}-${String(active.length + 1).padStart(3, "0")}`;

    const inserted = await db
      .insert(appointments)
      .values({ slotId: slot.id, citizenId: session.id, ticket })
      .returning();

    return ok({ ticket, id: inserted[0].id });
  });
}
