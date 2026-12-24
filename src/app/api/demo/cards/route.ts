import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { handle, ok, requireUser } from "@/lib/api";

export const dynamic = "force-dynamic";

/**
 * بطاقات تجريبية لمحاكاة مسح/تمرير البطاقة في شاشة المؤسسة.
 * تُستخدم فقط لأغراض العرض التوضيحي (Demo) ولا تعرض أي وثائق.
 */
export async function GET() {
  return handle(async () => {
    await requireUser(["institution"]);
    const rows = await db
      .select({
        cardNumber: users.cardNumber,
        fullName: users.fullName,
        cardFrozen: users.cardFrozen,
        frozen: users.frozen,
      })
      .from(users)
      .where(eq(users.role, "citizen"));

    return ok({
      items: rows
        .filter((r) => r.cardNumber)
        .map((r) => ({
          cardNumber: r.cardNumber,
          fullName: r.fullName,
          frozen: r.cardFrozen || r.frozen,
        })),
    });
  });
}
