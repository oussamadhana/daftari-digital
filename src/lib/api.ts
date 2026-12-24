import { NextResponse } from "next/server";
import { getSession, type Role, type Session } from "@/lib/auth";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function ok(data: unknown, init?: ResponseInit): NextResponse {
  return NextResponse.json(data, init);
}

export async function readJson<T>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new ApiError(400, "البيانات المرسلة غير صالحة");
  }
}

export async function requireUser(roles?: Role[]): Promise<Session> {
  const session = await getSession();
  if (!session) throw new ApiError(401, "يجب تسجيل الدخول أولاً");
  if (session.frozen) throw new ApiError(403, "هذا الحساب مجمّد، يرجى مراجعة الإدارة");
  if (roles && !roles.includes(session.role)) {
    throw new ApiError(403, "ليست لديك صلاحية للوصول إلى هذه الخدمة");
  }
  if (session.role === "institution") {
    if (!session.institution) throw new ApiError(403, "حساب المؤسسة غير مرتبط");
    if (session.institution.frozen) throw new ApiError(403, "حساب المؤسسة مجمّد");
  }
  return session;
}

/** الميزات الكتابية متاحة فقط لمؤسسة معتمدة وغير مجمّدة. */
export function requireApprovedInstitution(session: Session) {
  const inst = session.institution;
  if (!inst || inst.status !== "approved") {
    throw new ApiError(403, "حساب المؤسسة قيد المراجعة ولم يُعتمد بعد");
  }
  if (inst.frozen) throw new ApiError(403, "حساب المؤسسة مجمّد");
  return inst;
}

export async function handle(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof ApiError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[api]", err);
    return NextResponse.json(
      { error: "حدث خطأ غير متوقع في الخادم، حاول مرة أخرى" },
      { status: 500 },
    );
  }
}
