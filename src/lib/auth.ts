import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { institutions, users } from "@/db/schema";

const SECRET = process.env.SESSION_SECRET || "daftari-session-dev-secret";
export const SESSION_COOKIE = "daftari_session";
const MAX_AGE = 60 * 60 * 24 * 7;

export type Role = "citizen" | "institution" | "admin";

export type Session = {
  id: number;
  role: Role;
  phone: string;
  fullName: string;
  frozen: boolean;
  cardFrozen: boolean;
  premium: boolean;
  cardNumber: string | null;
  dob: string | null;
  idNumber: string | null;
  institution: typeof institutions.$inferSelect | null;
};

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const calc = scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return expected.length === calc.length && timingSafeEqual(expected, calc);
}

function sign(value: string): string {
  return createHmac("sha256", SECRET).update(value).digest("base64url");
}

export async function createSession(userId: number, role: Role): Promise<void> {
  const payload = `${userId}.${role}.${Date.now() + MAX_AGE * 1000}`;
  const value = `${payload}.${sign(payload)}`;
  const jar = await cookies();
  jar.set(SESSION_COOKIE, value, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}

export function makeCardNumber(): string {
  const n = Math.floor(1000 + Math.random() * 9000);
  return `DFT-${new Date().getFullYear()}-${n}`;
}

export async function getSession(): Promise<Session | null> {
  const jar = await cookies();
  const raw = jar.get(SESSION_COOKIE)?.value;
  if (!raw) return null;
  const parts = raw.split(".");
  if (parts.length !== 4) return null;
  const [idStr, role, expStr, sig] = parts;
  const payload = `${idStr}.${role}.${expStr}`;
  if (sign(payload) !== sig) return null;
  if (Number(expStr) < Date.now()) return null;
  const id = Number(idStr);
  if (!Number.isFinite(id)) return null;
  if (role !== "citizen" && role !== "institution" && role !== "admin") return null;

  const rows = await db.select().from(users).where(eq(users.id, id)).limit(1);
  const user = rows[0];
  if (!user) return null;

  let institution: Session["institution"] = null;
  if (user.role === "institution") {
    const inst = await db
      .select()
      .from(institutions)
      .where(eq(institutions.userId, user.id))
      .limit(1);
    institution = inst[0] ?? null;
  }

  return {
    id: user.id,
    role: user.role,
    phone: user.phone,
    fullName: user.fullName,
    frozen: user.frozen,
    cardFrozen: user.cardFrozen,
    premium: user.premium,
    cardNumber: user.cardNumber,
    dob: user.dob,
    idNumber: user.idNumber,
    institution,
  };
}
