import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { handle, ok, requireUser } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET() {
  return handle(async () => {
    await requireUser(["admin"]);
    const rows = await db
      .select({
        id: users.id,
        role: users.role,
        fullName: users.fullName,
        phone: users.phone,
        frozen: users.frozen,
        createdAt: users.createdAt,
      })
      .from(users)
      .orderBy(asc(users.role), asc(users.id));

    return ok({
      items: rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })),
    });
  });
}
