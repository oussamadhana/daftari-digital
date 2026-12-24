import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { documents } from "@/db/schema";
import { ApiError, handle, ok, readJson, requireUser } from "@/lib/api";

export const dynamic = "force-dynamic";

type NewDoc = {
  category?: string;
  title?: string;
  number?: string;
  issuedAt?: string;
  expiresAt?: string;
  authority?: string;
  paperPlace?: string;
  notes?: string;
  fileData?: string | null;
  fileName?: string | null;
};

const CATEGORIES = [
  "identity",
  "certificate",
  "medical",
  "contract",
  "vehicle",
  "invoice",
  "administrative",
  "other",
];

function validate(p: NewDoc) {
  if (!p.title || p.title.trim().length < 2) throw new ApiError(400, "أدخل عنوان الوثيقة");
  if (!p.category || !CATEGORIES.includes(p.category)) {
    throw new ApiError(400, "اختر تصنيف الوثيقة");
  }
  if (p.fileData && p.fileData.length > 6_000_000) {
    throw new ApiError(400, "حجم المرفق كبير جداً (الحد الأقصى 6 ميغابايت)");
  }
}

export async function GET() {
  return handle(async () => {
    const session = await requireUser(["citizen"]);
    const items = await db
      .select()
      .from(documents)
      .where(eq(documents.citizenId, session.id))
      .orderBy(desc(documents.createdAt));
    return ok({ items });
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    const session = await requireUser(["citizen"]);
    const p = await readJson<NewDoc>(req);
    validate(p);

    const inserted = await db
      .insert(documents)
      .values({
        citizenId: session.id,
        category: p.category as never,
        title: p.title!.trim(),
        number: p.number?.trim() || null,
        issuedAt: p.issuedAt || null,
        expiresAt: p.expiresAt || null,
        authority: p.authority?.trim() || null,
        paperPlace: p.paperPlace?.trim() || null,
        notes: p.notes?.trim() || null,
        fileData: p.fileData ?? null,
        fileName: p.fileName ?? null,
      })
      .returning();
    return ok({ item: inserted[0] });
  });
}
