import { eq } from "drizzle-orm";
import { db } from "@/db";
import { notifications, users } from "@/db/schema";
import { ApiError, handle, ok, readJson, requireUser } from "@/lib/api";

export const dynamic = "force-dynamic";

/** تجميد/إلغاء تجميد بطاقة المواطن، أو تفعيل الباقة المميزة */
export async function PATCH(req: Request) {
  return handle(async () => {
    const session = await requireUser(["citizen"]);
    const body = await readJson<{ frozen?: boolean; premium?: boolean }>(req);
    if (typeof body.frozen !== "boolean" && typeof body.premium !== "boolean") {
      throw new ApiError(400, "قيمة غير صالحة");
    }
    if (typeof body.frozen === "boolean") {
      await db.update(users).set({ cardFrozen: body.frozen }).where(eq(users.id, session.id));
    }
    if (typeof body.premium === "boolean") {
      await db.update(users).set({ premium: body.premium }).where(eq(users.id, session.id));
      await db.insert(notifications).values({
        userId: session.id,
        kind: "info",
        title: body.premium ? "تم تفعيل الباقة المميزة" : "أُلغيت الباقة المميزة",
        body: body.premium
          ? "مساحة تخزين أكبر وخدمات المغتربين عن بُعد صارت متاحة (990 د.ج/شهر)."
          : "عدت إلى الباقة الأساسية المجانية.",
      });
    }
    return ok({ ok: true, frozen: !!(body.frozen), premium: !!body.premium });
  });
}
