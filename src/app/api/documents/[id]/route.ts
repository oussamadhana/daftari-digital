import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { documents } from "@/db/schema";
import { ApiError, handle, ok, readJson, requireUser } from "@/lib/api";

export const dynamic = "force-dynamic";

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

async function own(id: number, citizenId: number) {
  const rows = await db
    .select()
    .from(documents)
    .where(and(eq(documents.id, id), eq(documents.citizenId, citizenId)))
    .limit(1);
  if (!rows[0]) throw new ApiError(404, "الوثيقة غير موجودة");
  return rows[0];
}

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const session = await requireUser(["citizen"]);
    const { id } = await ctx.params;
    const docId = Number(id);
    if (!Number.isFinite(docId)) throw new ApiError(400, "معرّف غير صالح");
    await own(docId, session.id);

    const p = await readJson<{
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
    }>(req);

    if (!p.title || p.title.trim().length < 2) throw new ApiError(400, "أدخل عنوان الوثيقة");
    if (p.category && !CATEGORIES.includes(p.category)) {
      throw new ApiError(400, "تصنيف غير صالح");
    }

    const updated = await db
      .update(documents)
      .set({
        title: p.title.trim(),
        category: (p.category ?? undefined) as never,
        number: p.number?.trim() || null,
        issuedAt: p.issuedAt || null,
        expiresAt: p.expiresAt || null,
        authority: p.authority?.trim() || null,
        paperPlace: p.paperPlace?.trim() || null,
        notes: p.notes?.trim() || null,
        fileData: p.fileData ?? null,
        fileName: p.fileName ?? null,
      })
      .where(and(eq(documents.id, docId), eq(documents.citizenId, session.id)))
      .returning();

    return ok({ item: updated[0] });
  });
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const session = await requireUser(["citizen"]);
    const { id } = await ctx.params;
    const docId = Number(id);
    if (!Number.isFinite(docId)) throw new ApiError(400, "معرّف غير صالح");
    await own(docId, session.id);
    await db
      .delete(documents)
      .where(and(eq(documents.id, docId), eq(documents.citizenId, session.id)));
    return ok({ ok: true });
  });
}
