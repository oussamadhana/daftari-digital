import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { handle, ok, requireUser } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET() {
  return handle(async () => {
    const session = await requireUser();
    const items = await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, session.id))
      .orderBy(desc(notifications.createdAt))
      .limit(25);
    return ok({
      items: items.map((n) => ({ ...n, createdAt: n.createdAt.toISOString() })),
    });
  });
}

export async function PATCH() {
  return handle(async () => {
    const session = await requireUser();
    await db
      .update(notifications)
      .set({ read: true })
      .where(eq(notifications.userId, session.id));
    return ok({ ok: true });
  });
}
