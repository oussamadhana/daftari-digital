import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { appointments, slots } from "@/db/schema";
import { ApiError, handle, ok, readJson, requireUser } from "@/lib/api";

export const dynamic = "force-dynamic";

async function loadWithSlot(id: number) {
  const rows = await db
    .select({ appointment: appointments, slot: slots })
    .from(appointments)
    .innerJoin(slots, eq(appointments.slotId, slots.id))
    .where(eq(appointments.id, id))
    .limit(1);
  if (!rows[0]) throw new ApiError(404, "الموعد غير موجود");
  return rows[0];
}

/** إلغاء الحجز (المواطن) */
export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const session = await requireUser(["citizen"]);
    const { id } = await ctx.params;
    const appointmentId = Number(id);
    if (!Number.isFinite(appointmentId)) throw new ApiError(400, "معرّف غير صالح");

    const row = await loadWithSlot(appointmentId);
    if (row.appointment.citizenId !== session.id) throw new ApiError(403, "هذا الحجز ليس لك");
    if (row.appointment.status !== "booked") throw new ApiError(409, "هذا الحجز غير ساري");

    await db
      .update(appointments)
      .set({ status: "cancelled" })
      .where(eq(appointments.id, appointmentId));
    return ok({ ok: true });
  });
}

/** تأكيد الحضور (المؤسسة) */
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const session = await requireUser(["institution"]);
    const inst = session.institution!;
    const { id } = await ctx.params;
    const appointmentId = Number(id);
    if (!Number.isFinite(appointmentId)) throw new ApiError(400, "معرّف غير صالح");

    const body = await readJson<{ status?: string }>(req);
    if (body.status !== "attended") throw new ApiError(400, "إجراء غير معروف");

    const row = await loadWithSlot(appointmentId);
    if (row.slot.institutionId !== inst.id) throw new ApiError(403, "هذا الحجز لا يخص مؤسستك");

    const updated = await db
      .update(appointments)
      .set({ status: "attended" })
      .where(and(eq(appointments.id, appointmentId), eq(appointments.status, "booked")))
      .returning();
    if (!updated.length) throw new ApiError(409, "حالة الحجز لا تسمح بتسجيل الحضور");

    return ok({ ok: true });
  });
}
