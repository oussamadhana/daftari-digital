import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { createSession, verifyPassword } from "@/lib/auth";
import { handle, ok, ApiError, readJson } from "@/lib/api";

const normalize = (v: string) => v.replace(/[\s\-()]/g, "");

export async function POST(req: Request) {
  return handle(async () => {
    const body = await readJson<{ phone?: string; password?: string }>(req);
    const phone = normalize(body.phone ?? "");
    const password = body.password ?? "";
    if (!phone || !password) throw new ApiError(400, "أدخل رقم الهاتف وكلمة المرور");

    const rows = await db.select().from(users).where(eq(users.phone, phone)).limit(1);
    const user = rows[0];
    if (!user || !verifyPassword(password, user.passwordHash)) {
      throw new ApiError(401, "رقم الهاتف أو كلمة المرور غير صحيحة");
    }
    if (user.frozen) throw new ApiError(403, "هذا الحساب مجمّد، راجع إدارة المنصة");

    await createSession(user.id, user.role);
    return ok({ ok: true, role: user.role });
  });
}
