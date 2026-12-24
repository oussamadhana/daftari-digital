import { getSession } from "@/lib/auth";
import { handle, ok } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET() {
  return handle(async () => {
    const session = await getSession();
    if (!session) return ok({ user: null });
    return ok({
      user: {
        id: session.id,
        role: session.role,
        fullName: session.fullName,
        phone: session.phone,
        cardNumber: session.cardNumber,
        frozen: session.frozen,
        institution: session.institution
          ? {
              id: session.institution.id,
              name: session.institution.name,
              type: session.institution.type,
              kind: session.institution.kind,
              status: session.institution.status,
              wilaya: session.institution.wilaya,
              rejectReason: session.institution.rejectReason,
              frozen: session.institution.frozen,
            }
          : null,
      },
    });
  });
}
