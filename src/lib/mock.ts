/**
 * طبقة تجريبية محلية (Mock) تعمل بالكامل داخل المتصفح عبر localStorage.
 * تُستخدم عندما لا يكون الخادم متاحاً أو عند الضغط على «دخول تجريبي سريع»،
 * وتوفر نفس شكل استجابة الـAPI الحقيقي حتى تعمل كل الواجهات والأزرار دون تغيير.
 */
import { CHANNEL_LABEL, type DocCategory } from "@/lib/constants";
import { feeForPlan, segmentFor } from "@/lib/billing";
import { buildRevenue } from "@/lib/revenue";
import { seedData } from "@/lib/mock-seed";
import type {
  Role as RoleSeed,
  MockDB,
  MockUser,
  MockInstitution,
  MockDocument,
  MockRequest,
  MockSlot,
  MockAppointment,
  MockNotification,
  MockLog,
} from "@/lib/mock-seed";

const DB_KEY = "daftari_mock_db";
const SESSION_KEY = "daftari_mock_session";

const iso = (ms: number) => new Date(Date.now() + ms).toISOString();
const day = (n: number) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const minutes = (n: number) => n * 60000;

export type Role = RoleSeed;

export const ROLE_HOME: Record<Role, string> = {
  citizen: "/citizen",
  institution: "/institution",
  admin: "/admin",
};

export type {
  MockDB,
  MockUser,
  MockInstitution,
  MockDocument,
  MockRequest,
  MockSlot,
  MockAppointment,
  MockNotification,
  MockLog,
} from "@/lib/mock-seed";

export type { Segment } from "@/lib/billing";

/* ─────────────────────────── التخزين والجلسة ─────────────────────────── */

function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* ignore */
  }
}

export function loadDB(): MockDB {
  const raw = safeGet(DB_KEY);
  if (raw) {
    try {
      return JSON.parse(raw) as MockDB;
    } catch {
      /* ignore */
    }
  }
  const fresh = seedData();
  saveDB(fresh);
  return fresh;
}

function saveDB(db: MockDB) {
  safeSet(DB_KEY, JSON.stringify(db));
}

function nextId(db: MockDB, key: string) {
  db.seq[key] = (db.seq[key] ?? 0) + 1;
  return db.seq[key];
}

export function getMockSession(): { userId: number; role: Role } | null {
  const raw = safeGet(SESSION_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { userId: number; role: Role };
    if (!parsed || typeof parsed.userId !== "number") return null;
    return parsed;
  } catch {
    return null;
  }
}

export function isMockActive(): boolean {
  return getMockSession() !== null;
}

export function startMock(role: Role, userId: number) {
  safeSet(SESSION_KEY, JSON.stringify({ userId, role }));
}

export function stopMock() {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    /* ignore */
  }
}

export function resetMockData() {
  saveDB(seedData());
}

/** ربط رقم هاتف بحساب تجريبي (للدخول العادي حين يتعذّر الوصول إلى الخادم) */
export function demoAccountForPhone(phone: string): { role: Role; userId: number } | null {
  const p = phone.replace(/[\s\-()]/g, "");
  const map: Record<string, { role: Role; userId: number }> = {
    "0555123456": { role: "citizen", userId: 1 },
    "0661234567": { role: "citizen", userId: 2 },
    "0770112233": { role: "citizen", userId: 3 },
    "0411234567": { role: "institution", userId: 1001 },
    "0330000001": { role: "institution", userId: 1001 },
    "0330000002": { role: "institution", userId: 1002 },
    "0330000003": { role: "institution", userId: 1003 },
    "0500000000": { role: "admin", userId: 9001 },
  };
  return map[p] ?? null;
}

/** حسابات الدخول التجريبي السريع */
export const QUICK_ACCOUNTS: { role: Role; userId: number; title: string; subtitle: string; phone: string }[] = [
  { role: "citizen", userId: 1, title: "دخول كمواطن", subtitle: "دهانة أسامة · بطاقة DFT-2026-3391", phone: "0555123456" },
  { role: "institution", userId: 1001, title: "دخول كمؤسسة معتمدة", subtitle: "جامعة باتنة 1 / المستشفى الجامعي باتنة", phone: "0330000001" },
  { role: "admin", userId: 9001, title: "دخول كمدير المنصة", subtitle: "لوحة الاعتماد والإحصائيات", phone: "0500000000" },
];

/* ─────────────────────────── أدوات مشتركة ─────────────────────────── */

function sweep(db: MockDB) {
  const now = Date.now();
  let changed = false;
  for (const r of db.requests) {
    if (r.status === "approved" && r.expiresAt && new Date(r.expiresAt).getTime() <= now) {
      r.status = "expired";
      changed = true;
    }
  }
  if (changed) saveDB(db);
}

function instOf(db: MockDB, id: number) {
  return db.institutions.find((i) => i.id === id) ?? null;
}

function userOf(db: MockDB, id: number) {
  return db.users.find((u) => u.id === id) ?? null;
}

function bookedCount(db: MockDB, slotId: number) {
  return db.appointments.filter((a) => a.slotId === slotId && a.status === "booked").length;
}

function remaining(db: MockDB, slot: MockSlot) {
  return Math.max(0, slot.capacity - bookedCount(db, slot.id));
}

function pushNote(db: MockDB, userId: number, kind: string, title: string, body: string) {
  db.notifications.unshift({
    id: nextId(db, "note"), userId, kind, title, body, read: false, createdAt: iso(0),
  });
}

function daysLeft(value: string | null): number | null {
  if (!value) return null;
  const target = new Date(value);
  target.setHours(0, 0, 0, 0);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

/** ملخّص الإيرادات والباقات للوحة المدير */
function billingSummary(db: MockDB) {
  const thisMonth = new Date().toISOString().slice(0, 7);
  const active = db.institutions.filter((i) => i.status === "approved");
  const verificationsThisMonth = (institutionId: number) =>
    db.requests.filter(
      (r) => r.institutionId === institutionId && r.createdAt.slice(0, 7) === thisMonth && r.status !== "pending",
    ).length;

  const rows = db.institutions.map((i) => {
    const used = verificationsThisMonth(i.id);
    const seg = i.kind === "public" ? "public" : segmentFor("private", i.type);
    const included = i.plan === "company" ? 500 : i.plan === "clinic" ? 250 : i.plan === "freelance" ? 100 : 0;
    const extra = Math.max(0, used - included);
    const perExtra = i.plan === "company" ? 20 : i.plan === "clinic" ? 10 : i.plan === "freelance" ? 15 : 0;
    const total = i.kind === "public" ? 0 : i.monthlyFee + extra * perExtra;
    return {
      id: i.id, name: i.name, type: i.type, kind: i.kind, status: i.status,
      plan: i.plan, monthlyFee: i.monthlyFee, creditBalance: i.creditBalance,
      segment: seg, verifications: used, included, extra, total,
    };
  });

  const privateRows = rows.filter((r) => r.kind === "private" && r.status === "approved");
  const subscriptions = privateRows.reduce((sum, r) => sum + r.monthlyFee, 0);
  const overage = privateRows.reduce((sum, r) => sum + r.extra * (r.plan === "company" ? 20 : r.plan === "clinic" ? 10 : 15), 0);
  const citizens = db.users.filter((u) => u.role === "citizen");
  const premium = citizens.filter((u) => u.premium).length;

  const segments = [
    { key: "public", label: "القطاع العام", count: active.filter((i) => i.kind === "public").length, revenue: 0 },
    { key: "company", label: "الشركات والتأمينات", count: privateRows.filter((r) => r.plan === "company").length, revenue: privateRows.filter((r) => r.plan === "company").reduce((a, r) => a + r.monthlyFee, 0) },
    { key: "clinic", label: "العيادات والمخابر والصيدليات", count: privateRows.filter((r) => r.plan === "clinic").length, revenue: privateRows.filter((r) => r.plan === "clinic").reduce((a, r) => a + r.monthlyFee, 0) },
    { key: "freelance", label: "الموثقون والمحامون", count: privateRows.filter((r) => r.plan === "freelance").length, revenue: privateRows.filter((r) => r.plan === "freelance").reduce((a, r) => a + r.monthlyFee, 0) },
    { key: "citizen", label: "الباقة المميزة للمواطن", count: premium, revenue: premium * 990 },
  ];

  return {
    rows,
    segments,
    revenue: buildRevenue(),
    mrr: subscriptions + overage + premium * 990,
    subscriptions,
    overage,
    premiumRevenue: premium * 990,
    premiumCitizens: premium,
    freeInstitutions: active.filter((i) => i.kind === "public").length,
    verificationsThisMonth: db.requests.filter((r) => r.createdAt.slice(0, 7) === thisMonth && r.status !== "pending").length,
  };
}

/** ترتيب المواطن في الطابور الذكي لموعده */
function queueInfo(db: MockDB, appt: MockAppointment) {
  const booked = db.appointments
    .filter((a) => a.slotId === appt.slotId && a.status === "booked")
    .sort((a, b) => a.ticket.localeCompare(b.ticket));
  const index = booked.findIndex((a) => a.id === appt.id);
  const position = index >= 0 ? index + 1 : 0;
  return {
    position,
    peopleAhead: Math.max(0, position - 1),
    etaMinutes: Math.max(0, position - 1) * 12,
  };
}

/* ─────────────────────────── موجّه الـAPI التجريبي ─────────────────────────── */

function fail(message: string): never {
  throw new Error(message);
}

function parseBody<T>(options: { body?: unknown }): T {
  if (options.body === undefined) return {} as T;
  if (typeof options.body === "string") {
    try {
      return JSON.parse(options.body) as T;
    } catch {
      return {} as T;
    }
  }
  return options.body as T;
}

export function mockApi<T>(path: string, options: { method?: string; body?: unknown } = {}): T {
  const [pathname, search = ""] = path.split("?");
  const method = (options.method ?? "GET").toUpperCase();
  const params = new URLSearchParams(search);
  const db = loadDB();
  sweep(db);

  const session = getMockSession();
  const current = session ? userOf(db, session.userId) : null;

  const requireUser = (roles?: Role[]) => {
    if (!current) fail("يجب تسجيل الدخول أولاً");
    if (current!.frozen) fail("هذا الحساب مجمّد، يرجى مراجعة الإدارة");
    if (roles && !roles.includes(current!.role)) {
      fail("ليست لديك صلاحية للوصول إلى هذه الخدمة");
    }
    return current!;
  };

  const currentInstitution = (): MockInstitution => {
    const inst = db.institutions.find((i) => i.userId === current!.id);
    if (!inst) fail("حساب المؤسسة غير مرتبط");
    if (inst.frozen) fail("حساب المؤسسة مجمّد");
    return inst;
  };

  const approvedInstitution = (): MockInstitution => {
    const inst = currentInstitution();
    if (inst.status !== "approved") fail("حساب المؤسسة قيد المراجعة ولم يُعتمد بعد");
    return inst;
  };

  /* — بطاقات تجريبية لمحاكاة المسح — */
  if (pathname === "/api/demo/cards") {
    requireUser(["institution"]);
    return {
      items: db.users
        .filter((u) => u.role === "citizen")
        .map((u) => ({
          cardNumber: u.cardNumber,
          fullName: u.fullName,
          frozen: u.cardFrozen || u.frozen,
        })),
    } as T;
  }

  /* — الجلسة — */
  if (pathname === "/api/auth/me") {
    if (!current) return { user: null } as T;
    const inst =
      current.role === "institution" ? db.institutions.find((i) => i.userId === current.id) ?? null : null;
    return {
      user: {
        id: current.id, role: current.role, fullName: current.fullName, phone: current.phone,
        cardNumber: current.cardNumber, frozen: current.frozen,
        institution: inst
          ? {
              id: inst.id, name: inst.name, type: inst.type, kind: inst.kind,
              status: inst.status, wilaya: inst.wilaya, rejectReason: inst.rejectReason,
              frozen: inst.frozen,
            }
          : null,
      },
    } as T;
  }

  if (pathname === "/api/auth/logout") {
    stopMock();
    return { ok: true } as T;
  }

  /* — تسجيل الدخول المحلي — */
  if (pathname === "/api/auth/login" && method === "POST") {
    const p = parseBody<{ phone?: string; password?: string }>(options);
    const phone = (p.phone ?? "").replace(/[\s\-()]/g, "");
    const password = p.password ?? "";
    const user = db.users.find((u) => u.phone === phone);
    if (!user || user.password !== password) fail("رقم الهاتف أو كلمة المرور غير صحيحة");
    if (user.frozen) fail("هذا الحساب مجمّد، راجع إدارة المنصة");
    startMock(user.role, user.id);
    return { ok: true, role: user.role } as T;
  }

  /* — إنشاء حساب محلي — */
  if (pathname === "/api/auth/register" && method === "POST") {
    const p = parseBody<{
      kind?: "citizen" | "institution";
      phone?: string; password?: string; fullName?: string; dob?: string; idNumber?: string;
      name?: string; type?: string; wilaya?: string; address?: string; proPhone?: string;
      manager?: string; rc?: string; nif?: string; chamberNo?: string;
      attachmentName?: string; attachmentData?: string;
    }>(options);
    const phone = (p.phone ?? "").replace(/[\s\-()]/g, "");
    const password = p.password ?? "";
    if (phone.length < 9) fail("رقم الهاتف غير صالح");
    if (password.length < 6) fail("كلمة المرور يجب أن تكون 6 أحرف على الأقل");
    if (db.users.some((u) => u.phone === phone)) fail("رقم الهاتف مسجّل مسبقاً، سجّل الدخول بدلاً من ذلك");

    if (p.kind === "citizen") {
      const fullName = (p.fullName ?? "").trim();
      if (fullName.length < 3) fail("أدخل الاسم واللقب الكاملين");
      if (!p.dob) fail("أدخل تاريخ الميلاد");
      if (!p.idNumber || p.idNumber.replace(/\D/g, "").length < 6) fail("رقم بطاقة التعريف الوطنية غير صالح");
      const userId = nextId(db, "user");
      const cardNumber = `DFT-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`;
      db.users.push({
        id: userId, role: "citizen", fullName, phone, password, cardNumber,
        dob: p.dob, idNumber: p.idNumber.replace(/\D/g, ""),
        frozen: false, cardFrozen: false, premium: false, createdAt: iso(0),
      });
      pushNote(db, userId, "info", "تم تفعيل بطاقتك الرقمية",
        "حسابك فعّل مباشرة. ارفع وثائقك الأولى وستظهر هنا في محفظتك.");
      saveDB(db);
      startMock("citizen", userId);
      return { ok: true, role: "citizen" } as T;
    }

    if (p.kind === "institution") {
      const name = (p.name ?? "").trim();
      if (name.length < 3) fail("أدخل اسم المؤسسة أو المكتب");
      if (!p.type) fail("اختر نوع المؤسسة من القائمة");
      if (!p.wilaya) fail("اختر الولاية");
      if ((p.proPhone ?? "").replace(/[\s\-()]/g, "").length < 9) fail("رقم الهاتف المهني غير صالح");
      if ((p.manager ?? "").trim().length < 3) fail("أدخل اسم المسؤول المباشر");
      const isFree = ["موثق", "محامي"].includes(p.type!);
      if (isFree) {
        if (!(p.chamberNo ?? "").trim()) fail("أدخل رقم القيد في الغرفة/النقابة أو قرار التعيين");
      } else {
        if (!(p.rc ?? "").trim()) fail("أدخل رقم السجل التجاري (RC)");
        if (!(p.nif ?? "").trim()) fail("أدخل رقم التعريف الجبائي (NIF)");
      }
      if (!p.attachmentData || !p.attachmentName) fail("أرفق صورة أو PDF للسجل التجاري أو بطاقة المهنة");

      const userId = nextId(db, "user");
      db.users.push({
        id: userId, role: "institution", fullName: name, phone, password,
        cardNumber: null, dob: null, idNumber: null, frozen: false, cardFrozen: false,
        premium: false, createdAt: iso(0),
      });
      const newPlan = segmentFor("private", p.type!);
      db.institutions.push({
        id: nextId(db, "inst"), userId, kind: "private", name, type: p.type!, wilaya: p.wilaya!,
        address: p.address?.trim() || null, proPhone: p.proPhone!.replace(/[\s\-()]/g, ""),
        managerName: p.manager!.trim(), rc: p.rc?.trim() || null, nif: p.nif?.trim() || null,
        chamberNo: p.chamberNo?.trim() || null, attachmentName: p.attachmentName,
        attachmentData: p.attachmentData, status: "pending",
        plan: newPlan === "public" ? "free" : newPlan, monthlyFee: feeForPlan(newPlan),
        creditBalance: 0, rejectReason: null, frozen: false, createdAt: iso(0),
      });
      const admins = db.users.filter((u) => u.role === "admin");
      admins.forEach((a) =>
        pushNote(db, a.id, "warn", "طلب اعتماد مؤسسة جديد",
          `${name} (${p.type}) — ${p.wilaya}. بانتظار مراجعة المرفقات.`),
      );
      pushNote(db, userId, "info", "حسابك قيد المراجعة",
        "ستظهر بياناتك (السجل التجاري، NIF، المرفق) لمدير المنصة. تُفعّل ميزات الحساب فور الاعتماد.");
      saveDB(db);
      startMock("institution", userId);
      return { ok: true, role: "institution" } as T;
    }

    fail("اختر نوع الحساب أولاً");
  }

  requireUser();

  /* — لوحة المواطن/المؤسسة/الإدارة — */
  if (pathname === "/api/overview") {
    if (current!.role === "citizen") {
      const docs = db.documents.filter((d) => d.citizenId === current!.id);
      const alerts = docs
        .map((d) => ({ id: d.id, title: d.title, category: d.category, expiresAt: d.expiresAt, days: daysLeft(d.expiresAt) }))
        .filter((d) => d.expiresAt && (d.days ?? 999) <= 30)
        .sort((a, b) => (a.days ?? 0) - (b.days ?? 0));

      const checks = db.requests
        .filter((r) => r.citizenId === current!.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 5)
        .map((r) => ({
          id: r.id,
          institutionName: instOf(db, r.institutionId)?.name ?? "مؤسسة",
          institutionType: instOf(db, r.institutionId)?.type ?? "",
          category: r.category,
          channel: r.channel,
          reason: r.reason,
          status: r.status,
          createdAt: r.createdAt,
          expiresAt: r.expiresAt,
          stampedAt: r.stampedAt,
          documentTitle: r.documentId ? db.documents.find((d) => d.id === r.documentId)?.title ?? null : null,
        }));

      const appts = db.appointments
        .filter((a) => a.citizenId === current!.id && a.status === "booked")
        .map((a) => ({ a, s: db.slots.find((s) => s.id === a.slotId)! }))
        .filter((x) => x.s)
        .sort((x, y) => (x.s.day + x.s.time).localeCompare(y.s.day + y.s.time))
        .slice(0, 4)
        .map(({ a, s }) => ({
          id: a.id, ticket: a.ticket, status: a.status, day: s.day, time: s.time,
          service: s.service, institutionName: instOf(db, s.institutionId)?.name ?? "",
          ...queueInfo(db, a),
        }));

      const recentDocs = [...docs]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 6)
        .map((d) => ({ id: d.id, title: d.title, category: d.category, verifiedBy: d.verifiedBy, expiresAt: d.expiresAt }));

      return {
        user: {
          fullName: current!.fullName, cardNumber: current!.cardNumber ?? "—",
          frozen: current!.cardFrozen, dob: current!.dob, idNumber: current!.idNumber,
          phone: current!.phone,
        },
        stats: { documents: docs.length, expiring: alerts.length, checks: db.requests.filter((r) => r.citizenId === current!.id).length, appointments: appts.length },
        alerts, checks, appointments: appts, recentDocs, premium: current!.premium,
      } as T;
    }

    if (current!.role === "institution") {
      const inst = currentInstitution();
      const sent = db.requests.filter((r) => r.institutionId === inst.id);
      const grants = sent.filter((r) => r.status === "approved" && r.expiresAt && new Date(r.expiresAt).getTime() > Date.now());
      return {
        user: { fullName: current!.fullName, cardNumber: "", frozen: current!.frozen, dob: null, idNumber: null, phone: current!.phone },
        institution: {
          name: inst.name, type: inst.type, kind: inst.kind, wilaya: inst.wilaya, status: inst.status,
          plan: inst.plan, monthlyFee: inst.monthlyFee, creditBalance: inst.creditBalance,
        },
        stats: {
          documents: db.logs.filter((l) => l.institutionId === inst.id).length,
          expiring: db.slots.filter((s) => s.institutionId === inst.id).length,
          pending: sent.filter((r) => r.status === "pending").length,
          appointments: grants.length,
        },
        alerts: [], pending: [], appointments: [], recentDocs: [],
      } as T;
    }

    const citizens = db.users.filter((u) => u.role === "citizen").length;
    return {
      user: { fullName: current!.fullName, cardNumber: "", frozen: false, dob: null, idNumber: null, phone: current!.phone },
      stats: {
        documents: citizens, expiring: 0, pending: db.institutions.filter((i) => i.status === "pending").length,
        appointments: db.requests.length,
      },
      alerts: [], pending: [], appointments: [], recentDocs: [],
      extra: { citizens, requests: db.requests.length, appointments: db.appointments.filter((a) => a.status === "booked").length },
    } as T;
  }

  /* — الوثائق — */
  if (pathname === "/api/documents") {
    requireUser(["citizen"]);
    if (method === "GET") {
      return { items: db.documents.filter((d) => d.citizenId === current!.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)) } as T;
    }
    if (method === "POST") {
      const p = parseBody<{ category?: DocCategory; title?: string; number?: string; issuedAt?: string; expiresAt?: string; authority?: string; paperPlace?: string; notes?: string; fileData?: string | null; fileName?: string | null }>(options);
      if (!p.title || p.title.trim().length < 2) fail("أدخل عنوان الوثيقة");
      if (!p.category) fail("اختر تصنيف الوثيقة");
      const doc: MockDocument = {
        id: nextId(db, "doc"), citizenId: current!.id, category: p.category, title: p.title.trim(),
        number: p.number?.trim() || null, issuedAt: p.issuedAt || null, expiresAt: p.expiresAt || null,
        authority: p.authority?.trim() || null, paperPlace: p.paperPlace?.trim() || null,
        notes: p.notes?.trim() || null, fileData: p.fileData ?? null, fileName: p.fileName ?? null,
        verifiedBy: null, verifiedAt: null, createdAt: iso(0),
      };
      db.documents.unshift(doc);
      saveDB(db);
      return { item: doc } as T;
    }
  }

  const docMatch = pathname.match(/^\/api\/documents\/(\d+)$/);
  if (docMatch) {
    requireUser(["citizen"]);
    const id = Number(docMatch[1]);
    const doc = db.documents.find((d) => d.id === id && d.citizenId === current!.id);
    if (!doc) fail("الوثيقة غير موجودة");
    if (method === "DELETE") {
      db.documents = db.documents.filter((d) => d.id !== id);
      db.requests = db.requests.filter((r) => r.documentId !== id);
      saveDB(db);
      return { ok: true } as T;
    }
    if (method === "PATCH") {
      const p = parseBody<{ category?: DocCategory; title?: string; number?: string; issuedAt?: string; expiresAt?: string; authority?: string; paperPlace?: string; notes?: string; fileData?: string | null; fileName?: string | null }>(options);
      if (!p.title || p.title.trim().length < 2) fail("أدخل عنوان الوثيقة");
      Object.assign(doc, {
        title: p.title.trim(), category: p.category ?? doc.category, number: p.number?.trim() || null,
        issuedAt: p.issuedAt || null, expiresAt: p.expiresAt || null,
        authority: p.authority?.trim() || null, paperPlace: p.paperPlace?.trim() || null,
        notes: p.notes?.trim() || null, fileData: p.fileData ?? null, fileName: p.fileName ?? null,
      });
      saveDB(db);
      return { item: doc } as T;
    }
  }

  /* — التحقق الفوري بالبطاقة — */
  if (pathname === "/api/requests") {
    if (method === "POST") {
      requireUser(["institution"]);
      const inst = approvedInstitution();
      const p = parseBody<{ cardNumber?: string; category?: DocCategory; reason?: string; channel?: string }>(options);
      const card = (p.cardNumber ?? "").trim().toUpperCase();
      const channel = ["qr", "nfc", "manual"].includes(p.channel ?? "") ? (p.channel as string) : "qr";
      const channelLabel = CHANNEL_LABEL[channel] ?? CHANNEL_LABEL.qr;
      if (!card) fail("أدخل رمز بطاقة المواطن أو امسح رمز QR");
      if (!p.category) fail("اختر نوع الوثيقة المطلوبة");

      const citizen = db.users.find((u) => u.cardNumber === card && u.role === "citizen");
      if (!citizen) fail("لا يوجد مواطن بهذا الرمز — تحقّق من البطاقة");

      // بطاقة مجمّدة: رفض تلقائي فوري
      if (citizen.cardFrozen || citizen.frozen) {
        const rejected: MockRequest = {
          id: nextId(db, "req"), institutionId: inst.id, citizenId: citizen.id, category: p.category,
          reason: "بطاقة المواطن مجمّدة — رفض تلقائي", channel, status: "rejected",
          documentId: null, expiresAt: null, decidedAt: iso(0), stampedAt: null, createdAt: iso(0),
        };
        db.requests.unshift(rejected);
        db.logs.unshift({
          id: nextId(db, "log"), institutionId: inst.id, citizenName: citizen.fullName,
          category: p.category, action: "رفض تلقائي: البطاقة مجمّدة", createdAt: iso(0),
        });
        pushNote(db, citizen.id, "warn", "رُفض طلب تحقق: البطاقة مجمّدة",
          `حاولت ${inst.name} فحص بطاقتك، فرفض النظام الطلب تلقائياً لأنك جمّدتها.`);
        saveDB(db);
        return {
          ok: false, rejected: true, citizenName: citizen.fullName,
          reason: "بطاقة المواطن مجمّدة — رفض تلقائي",
        } as T;
      }

      // الوثيقة المطلوبة فقط، من التصنيف المطلوب
      const candidates = db.documents
        .filter((d) => d.citizenId === citizen.id && d.category === p.category)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      const doc = candidates.find((d) => !d.expiresAt || new Date(d.expiresAt).getTime() >= Date.now()) ?? candidates[0];

      if (!doc) {
        const missing: MockRequest = {
          id: nextId(db, "req"), institutionId: inst.id, citizenId: citizen.id, category: p.category,
          reason: "لا توجد وثيقة من هذا التصنيف لدى المواطن", channel, status: "rejected",
          documentId: null, expiresAt: null, decidedAt: iso(0), stampedAt: null, createdAt: iso(0),
        };
        db.requests.unshift(missing);
        db.logs.unshift({
          id: nextId(db, "log"), institutionId: inst.id, citizenName: citizen.fullName,
          category: p.category, action: "رفض: لا توجد وثيقة من هذا التصنيف", createdAt: iso(0),
        });
        saveDB(db);
        return {
          ok: false, missing: true, citizenName: citizen.fullName,
          reason: "لا توجد وثيقة من هذا التصنيف لدى المواطن",
        } as T;
      }

      const session: MockRequest = {
        id: nextId(db, "req"), institutionId: inst.id, citizenId: citizen.id, category: doc.category,
        reason: p.reason?.trim() || `فحص فوري: ${doc.title}`, channel, status: "approved",
        documentId: doc.id, expiresAt: iso(minutes(15)), decidedAt: iso(0), stampedAt: null, createdAt: iso(0),
      };
      db.requests.unshift(session);
      if (inst.plan === "company") inst.creditBalance = Math.max(0, inst.creditBalance - 1);
      db.logs.unshift({
        id: nextId(db, "log"), institutionId: inst.id, citizenName: citizen.fullName,
        category: doc.category, action: `فحص فوري: ${channelLabel} — جلسة 15 دقيقة`, createdAt: iso(0),
      });
      pushNote(db, citizen.id, "scan", `فُحصت وثيقتك: ${doc.title}`,
        `${inst.name} — ${channelLabel}. الوثيقة المطلوبة فقط هي التي ظهرت للموظف.`);
      saveDB(db);

      return {
        ok: true,
        session: {
          id: session.id, citizenName: citizen.fullName, category: session.category,
          reason: session.reason, channel, expiresAt: session.expiresAt, stampedAt: null,
          document: {
            id: doc.id, title: doc.title, number: doc.number, issuedAt: doc.issuedAt,
            expiresAt: doc.expiresAt, authority: doc.authority, paperPlace: doc.paperPlace,
            notes: doc.notes, fileData: doc.fileData, fileName: doc.fileName, verifiedBy: doc.verifiedBy,
          },
        },
      } as T;
    }

    if (current!.role === "institution" && method === "GET") {
      const inst = currentInstitution();
      const sent = db.requests
        .filter((r) => r.institutionId === inst.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 30)
        .map((r) => ({
          id: r.id, citizenName: userOf(db, r.citizenId)?.fullName ?? "مواطن",
          category: r.category, status: r.status, channel: r.channel, reason: r.reason,
          createdAt: r.createdAt, expiresAt: r.expiresAt,
        }));

      const grants = db.requests
        .filter((r) => r.institutionId === inst.id && r.status === "approved" && r.expiresAt && new Date(r.expiresAt).getTime() > Date.now())
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((r) => {
          const doc = r.documentId ? db.documents.find((d) => d.id === r.documentId) ?? null : null;
          return {
            id: r.id, citizenName: userOf(db, r.citizenId)?.fullName ?? "مواطن",
            category: r.category, reason: r.reason, channel: r.channel,
            expiresAt: r.expiresAt!, stampedAt: r.stampedAt,
            document: doc
              ? {
                  id: doc.id, title: doc.title, number: doc.number, issuedAt: doc.issuedAt,
                  expiresAt: doc.expiresAt, authority: doc.authority, paperPlace: doc.paperPlace,
                  notes: doc.notes, fileData: doc.fileData, fileName: doc.fileName,
                  verifiedBy: doc.verifiedBy,
                }
              : null,
          };
        });

      const logs = db.logs
        .filter((l) => l.institutionId === inst.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 25);

      return {
        grants, sent, logs, approved: inst.status === "approved",
        institution: {
          name: inst.name, type: inst.type, kind: inst.kind, plan: inst.plan,
          monthlyFee: inst.monthlyFee, creditBalance: inst.creditBalance,
        },
      } as T;
    }

    requireUser(["citizen"]);
    {
      const items = db.requests
        .filter((r) => r.citizenId === current!.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((r) => ({
          id: r.id,
          institutionName: instOf(db, r.institutionId)?.name ?? "مؤسسة",
          institutionType: instOf(db, r.institutionId)?.type ?? "",
          category: r.category, reason: r.reason, status: r.status, channel: r.channel,
          createdAt: r.createdAt,
          expiresAt: r.expiresAt, decidedAt: r.decidedAt, stampedAt: r.stampedAt,
          documentTitle: r.documentId ? db.documents.find((d) => d.id === r.documentId)?.title ?? null : null,
        }));
      return { items } as T;
    }

  }

  const reqMatch = pathname.match(/^\/api\/requests\/(\d+)$/);
  if (reqMatch && method === "POST") {
    const id = Number(reqMatch[1]);
    const request = db.requests.find((r) => r.id === id);
    if (!request) fail("الطلب غير موجود");
    const p = parseBody<{ action?: string; documentId?: number }>(options);
    const action = p.action ?? "";
    const instName = instOf(db, request.institutionId)?.name ?? "مؤسسة";

    if (action === "approve" || action === "reject") {
      requireUser(["citizen"]);
      if (request.citizenId !== current!.id) fail("هذا الطلب ليس لك");
      if (request.status !== "pending") fail("تم الرد على هذا الطلب مسبقاً");

      if (action === "reject") {
        request.status = "rejected";
        request.decidedAt = iso(0);
        db.logs.unshift({
          id: nextId(db, "log"), institutionId: request.institutionId,
          citizenName: current!.fullName, category: request.category,
          action: "رفض الطلب من المواطن", createdAt: iso(0),
        });
        const inst = instOf(db, request.institutionId);
        if (inst?.userId) pushNote(db, inst.userId, "info", "رفض المواطن طلب التحقق",
          `${current!.fullName} رفض منح الاطلاع على وثيقة من تصنيف «${request.category}».`);
        saveDB(db);
        return { item: request } as T;
      }

      if (!p.documentId) fail("اختر الوثيقة المطلوبة أولاً");
      const doc = db.documents.find((d) => d.id === p.documentId && d.citizenId === current!.id);
      if (!doc) fail("الوثيقة غير موجودة في محفظتك");
      if (doc.category !== request.category) fail("الوثيقة المختارة لا تطابق التصنيف المطلوب");

      request.status = "approved";
      request.documentId = doc.id;
      request.expiresAt = iso(15 * 60 * 1000);
      request.decidedAt = iso(0);
      const inst = instOf(db, request.institutionId);
      if (inst?.userId) pushNote(db, inst.userId, "access", "المواطن وافق على الاطلاع",
        "صلاحية سارية لمدة 15 دقيقة على وثيقة واحدة فقط، ثم تُغلق تلقائياً.");
      saveDB(db);
      return { item: request, expiresAt: request.expiresAt } as T;
    }

    if (action === "stamp" || action === "revoke") {
      requireUser(["institution"]);
      const inst = approvedInstitution();
      if (request.institutionId !== inst.id) fail("هذا الطلب لا يخص مؤسستك");

      if (action === "revoke") {
        request.status = "expired";
        request.expiresAt = iso(0);
        db.logs.unshift({
          id: nextId(db, "log"), institutionId: inst.id, citizenName: current!.fullName,
          category: request.category, action: "إغلاق الوصول قبل موعده", createdAt: iso(0),
        });
        saveDB(db);
        return { ok: true } as T;
      }

      if (request.status !== "approved") fail("لا توجد موافقة سارية");
      if (!request.expiresAt || new Date(request.expiresAt).getTime() < Date.now()) {
        request.status = "expired";
        saveDB(db);
        fail("انتهت صلاحية الاطلاع (15 دقيقة) — أعد إرسال الطلب");
      }
      if (!request.documentId) fail("لا توجد وثيقة مرتبطة بالطلب");
      if (request.stampedAt) fail("خُتمت هذه الوثيقة مسبقاً");

      const doc = db.documents.find((d) => d.id === request.documentId);
      const citizen = userOf(db, request.citizenId);
      if (doc) {
        doc.verifiedBy = inst.name;
        doc.verifiedAt = iso(0);
      }
      request.stampedAt = iso(0);
      db.logs.unshift({
        id: nextId(db, "log"), institutionId: inst.id,
        citizenName: citizen?.fullName ?? "مواطن", category: request.category,
        action: "ختم: مصادق عليها", createdAt: iso(0),
      });
      if (citizen) pushNote(db, citizen.id, "stamp", "ختم توثيق جديد على وثيقتك",
        `ختمت ${inst.name} وثيقتك: أصبحت «مصادق عليها» في محفظتك.`);
      saveDB(db);
      return { ok: true } as T;
    }

    fail("إجراء غير معروف");
  }

  /* — الإشعارات — */
  if (pathname === "/api/notifications") {
    if (method === "PATCH") {
      db.notifications.forEach((n) => {
        if (n.userId === current!.id) n.read = true;
      });
      saveDB(db);
      return { ok: true } as T;
    }
    return {
      items: db.notifications
        .filter((n) => n.userId === current!.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 25),
    } as T;
  }

  /* — تجميد/إلغاء تجميد البطاقة — */
  if (pathname === "/api/profile" && method === "PATCH") {
    requireUser(["citizen"]);
    const p = parseBody<{ frozen?: boolean; premium?: boolean }>(options);
    if (typeof p.frozen === "boolean") current!.cardFrozen = p.frozen;
    if (typeof p.premium === "boolean") {
      current!.premium = p.premium;
      pushNote(db, current!.id, "info", p.premium ? "تم تفعيل الباقة المميزة" : "أُلغيت الباقة المميزة",
        p.premium
          ? "مساحة تخزين أكبر وخدمات المغتربين عن بُعد صارت متاحة (990 د.ج/شهر)."
          : "عدت إلى الباقة الأساسية المجانية.");
    }
    saveDB(db);
    return { ok: true, frozen: current!.cardFrozen, premium: current!.premium } as T;
  }

  /* — المواعيد — */
  if (pathname === "/api/appointments") {
    if (method === "GET") {
      requireUser(["citizen"]);
      return {
        items: db.appointments
          .filter((a) => a.citizenId === current!.id)
          .map((a) => {
            const s = db.slots.find((x) => x.id === a.slotId)!;
            return {
              id: a.id, ticket: a.ticket, status: a.status, day: s?.day ?? "",
              time: s?.time ?? "", service: s?.service ?? "",
              institutionName: s ? instOf(db, s.institutionId)?.name ?? "" : "",
              ...queueInfo(db, a),
            };
          })
          .filter((x) => x.day)
          .sort((a, b) => (a.day + a.time).localeCompare(b.day + b.time)),
      } as T;
    }
    if (method === "POST") {
      requireUser(["citizen"]);
      if (current!.cardFrozen || current!.frozen) fail("حسابك مجمّد — لا يمكن الحجز");
      const p = parseBody<{ slotId?: number }>(options);
      const slot = db.slots.find((s) => s.id === p.slotId);
      if (!slot) fail("الموعد غير موجود");
      if (slot.closed) fail("هذا الموعد مغلق");
      if (slot.day < day(0)) fail("هذا الموعد انقضى");
      if (remaining(db, slot) <= 0) fail("اكتملت أماكن هذا الموعد، اختر وقتاً آخر");
      const dup = db.appointments.find(
        (a) => a.slotId === slot.id && a.citizenId === current!.id && a.status === "booked",
      );
      if (dup) fail("لديك حجز ساري على هذا الموعد مسبقاً");

      const letter = String.fromCharCode(65 + (slot.institutionId % 26));
      const instSlotIds = db.slots.filter((s) => s.institutionId === slot.institutionId).map((s) => s.id);
      const used = db.appointments.filter((a) => instSlotIds.includes(a.slotId)).length;
      const ticket = `${letter}-${String(used + 1).padStart(3, "0")}`;
      const created: MockAppointment = {
        id: nextId(db, "appt"), slotId: slot.id, citizenId: current!.id, ticket,
        status: "booked", createdAt: iso(0),
      };
      db.appointments.push(created);
      if (remaining(db, slot) <= 0) slot.closed = true;
      saveDB(db);
      return { ticket, id: created.id } as T;
    }
  }

  const apptMatch = pathname.match(/^\/api\/appointments\/(\d+)$/);
  if (apptMatch) {
    const id = Number(apptMatch[1]);
    const appt = db.appointments.find((a) => a.id === id);
    if (!appt) fail("الموعد غير موجود");
    const slot = db.slots.find((s) => s.id === appt.slotId);
    if (method === "DELETE") {
      requireUser(["citizen"]);
      if (appt.citizenId !== current!.id) fail("هذا الحجز ليس لك");
      if (appt.status !== "booked") fail("هذا الحجز غير ساري");
      appt.status = "cancelled";
      if (slot) slot.closed = false;
      saveDB(db);
      return { ok: true } as T;
    }
    if (method === "PATCH") {
      requireUser(["institution"]);
      const inst = approvedInstitution();
      if (!slot || slot.institutionId !== inst.id) fail("هذا الحجز لا يخص مؤسستك");
      const p = parseBody<{ status?: string }>(options);
      if (p.status !== "attended") fail("إجراء غير معروف");
      if (appt.status !== "booked") fail("حالة الحجز لا تسمح بتسجيل الحضور");
      appt.status = "attended";
      saveDB(db);
      return { ok: true } as T;
    }
  }

  /* — الأوقات والطوابير — */
  if (pathname === "/api/slots") {
    if (method === "POST") {
      const inst = approvedInstitution();
      const p = parseBody<{ service?: string; day?: string; time?: string; capacity?: number }>(options);
      const service = (p.service ?? "").trim();
      if (service.length < 2) fail("أدخل اسم الخدمة");
      if (!p.day || p.day < day(0)) fail("اختر يوماً من اليوم فما بعد");
      if (!p.time || !/^\d{2}:\d{2}$/.test(p.time)) fail("أدخل ساعة صحيحة");
      const capacity = Number(p.capacity);
      if (!Number.isFinite(capacity) || capacity < 1 || capacity > 200) fail("عدد الأماكن بين 1 و200");
      const slot: MockSlot = {
        id: nextId(db, "slot"), institutionId: inst.id, service, day: p.day, time: p.time,
        capacity: Math.round(capacity), closed: false, createdAt: iso(0),
      };
      db.slots.push(slot);
      saveDB(db);
      return { item: slot } as T;
    }
    if (method === "PATCH") {
      const inst = approvedInstitution();
      const p = parseBody<{ id?: number; closed?: boolean }>(options);
      const slot = db.slots.find((s) => s.id === p.id && s.institutionId === inst.id);
      if (!slot) fail("الموعد غير موجود");
      slot.closed = !!p.closed;
      saveDB(db);
      return { ok: true } as T;
    }

    if (params.get("scope") === "mine") {
      const inst = currentInstitution();
      return {
        items: db.slots
          .filter((s) => s.institutionId === inst.id)
          .sort((a, b) => (a.day + a.time).localeCompare(b.day + b.time))
          .map((s) => {
            const rem = remaining(db, s);
            return {
              id: s.id, service: s.service, day: s.day, time: s.time, capacity: s.capacity,
              closed: s.closed || rem === 0, remaining: rem,
              bookings: db.appointments
                .filter((a) => a.slotId === s.id)
                .map((a) => ({
                  id: a.id, ticket: a.ticket,
                  citizenName: userOf(db, a.citizenId)?.fullName ?? "مواطن",
                  status: a.status,
                })),
            };
          }),
      } as T;
    }

    // القائمة العامة: مؤسسات معتمدة بأوقات قادمة متاحة
    const items = db.institutions
      .filter((i) => i.status === "approved" && !i.frozen)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((i) => ({
        id: i.id, name: i.name, type: i.type, kind: i.kind, wilaya: i.wilaya, address: i.address,
        slots: db.slots
          .filter((s) => s.institutionId === i.id && !s.closed && s.day >= day(0) && remaining(db, s) > 0)
          .sort((a, b) => (a.day + a.time).localeCompare(b.day + b.time))
          .map((s) => ({
            id: s.id, service: s.service, day: s.day, time: s.time,
            capacity: s.capacity, remaining: remaining(db, s),
          })),
      }))
      .filter((i) => i.slots.length > 0);

    return { items } as T;
  }

  /* — لوحة الإدارة — */
  if (pathname === "/api/admin/users" && method === "GET") {
    requireUser(["admin"]);
    return {
      items: db.users.map((u) => ({
        id: u.id, role: u.role, fullName: u.fullName, phone: u.phone,
        frozen: u.frozen, createdAt: u.createdAt,
      })),
    } as T;
  }

  if (pathname === "/api/admin") {
    requireUser(["admin"]);
    const shape = (i: MockInstitution) => ({
      id: i.id, userId: i.userId, kind: i.kind, name: i.name, type: i.type, wilaya: i.wilaya,
      address: i.address, proPhone: i.proPhone, managerName: i.managerName, rc: i.rc,
      nif: i.nif, chamberNo: i.chamberNo, attachmentName: i.attachmentName,
      attachmentData: i.attachmentData, status: i.status, plan: i.plan,
      monthlyFee: i.monthlyFee, creditBalance: i.creditBalance,
      rejectReason: i.rejectReason, frozen: i.frozen, createdAt: i.createdAt,
    });

    if (method === "GET") {
      return {
        stats: {
          citizens: db.users.filter((u) => u.role === "citizen").length,
          institutions: db.institutions.length,
          pending: db.institutions.filter((i) => i.status === "pending").length,
          requests: db.requests.length,
          liveGrants: db.requests.filter((r) => r.status === "approved" && r.expiresAt && new Date(r.expiresAt).getTime() > Date.now()).length,
          appointments: db.appointments.filter((a) => a.status === "booked").length,
          documents: db.documents.length,
        },
        pending: db.institutions.filter((i) => i.status === "pending").map(shape),
        institutions: [...db.institutions].sort((a, b) => a.name.localeCompare(b.name)).map(shape),
        billing: billingSummary(db),
      } as T;
    }

    if (method === "POST") {
      const p = parseBody<{
        action?: string; institutionId?: number; reason?: string; userId?: number; frozen?: boolean;
        name?: string; type?: string; wilaya?: string; address?: string; proPhone?: string;
        managerName?: string; phone?: string; password?: string;
        plan?: string; monthlyFee?: number; creditBalance?: number;
      }>(options);

      if (p.action === "approve" || p.action === "reject") {
        const inst = db.institutions.find((i) => i.id === p.institutionId);
        if (!inst) fail("المؤسسة غير موجودة");
        if (p.action === "approve") {
          inst.status = "approved";
          inst.rejectReason = null;
          if (inst.userId) pushNote(db, inst.userId, "info", "اعتُمد حساب المؤسسة",
            "تم اعتماد الملف وتفعيل الميزات: طلب التحقق ونشر المواعيد متاحان الآن.");
          saveDB(db);
          return { ok: true } as T;
        }
        const reason = (p.reason ?? "").trim();
        if (reason.length < 5) fail("أدخل سبب الرفض (5 أحرف على الأقل)");
        inst.status = "rejected";
        inst.rejectReason = reason;
        if (inst.userId) pushNote(db, inst.userId, "warn", "رُفض طلب اعتماد المؤسسة", `السبب: ${reason}`);
        saveDB(db);
        return { ok: true } as T;
      }

      if (p.action === "addPublic") {
        const name = (p.name ?? "").trim();
        const phone = (p.phone ?? "").replace(/[\s\-()]/g, "");
        const password = p.password ?? "daftari123";
        if (name.length < 3) fail("أدخل اسم المؤسسة");
        if (!p.type) fail("اختر نوعاً صحيحاً");
        if (!p.wilaya) fail("اختر الولاية");
        if ((p.proPhone ?? "").replace(/[\s\-()]/g, "").length < 9) fail("الهاتف المهني غير صالح");
        if ((p.managerName ?? "").trim().length < 3) fail("أدخل اسم المسؤول");
        if (phone.length < 9) fail("رقم الدخول غير صالح");
        if (password.length < 6) fail("كلمة المرور 6 أحرف على الأقل");
        if (db.users.some((u) => u.phone === phone)) fail("رقم الدخول مستخدم مسبقاً");

        const userId = nextId(db, "user");
        db.users.push({
          id: userId, role: "institution", fullName: name, phone, password,
          cardNumber: null, dob: null, idNumber: null, frozen: false, cardFrozen: false,
          premium: false, createdAt: iso(0),
        });
        db.institutions.push({
          id: nextId(db, "inst"), userId, kind: "public", name, type: p.type, wilaya: p.wilaya,
          address: p.address?.trim() || null, proPhone: p.proPhone!.replace(/[\s\-()]/g, ""),
          managerName: p.managerName!.trim(), rc: null, nif: null, chamberNo: null,
          attachmentName: null, attachmentData: null, status: "approved",
          plan: "free", monthlyFee: 0, creditBalance: 0, rejectReason: null,
          frozen: false, createdAt: iso(0),
        });
        pushNote(db, userId, "info", "حساب مؤسسة عمومية مفعّل",
          "يمكنكم الآن إرسال طلبات التحقق ونشر المواعيد.");
        saveDB(db);
        return { ok: true } as T;
      }

      if (p.action === "freeze") {
        const target = db.users.find((u) => u.id === p.userId);
        if (!target) fail("الحساب غير موجود");
        if (target.role === "admin") fail("لا يمكن تجميد حساب مدير");
        const frozen = !!p.frozen;
        target.frozen = frozen;
        if (target.role === "institution") {
          db.institutions.forEach((i) => {
            if (i.userId === target.id) i.frozen = frozen;
          });
        }
        pushNote(db, target.id, frozen ? "warn" : "info", frozen ? "جُمّد حسابك" : "أُلغي تجميد حسابك",
          frozen ? "لا يمكن استخدام الميزات حتى إعادة التفعيل من إدارة المنصة." : "استُعيدت الميزات إلى حسابك.");
        saveDB(db);
        return { ok: true, frozen } as T;
      }

      if (p.action === "setPlan") {
        const inst = db.institutions.find((i) => i.id === p.institutionId);
        if (!inst) fail("المؤسسة غير موجودة");
        if (inst.kind === "public") fail("القطاع العام مجاني دائماً ولا تُطبَّق عليه الباقات");
        const plan = p.plan ?? "";
        if (!["company", "clinic", "freelance"].includes(plan)) fail("باقة غير صالحة");
        inst.plan = plan as MockInstitution["plan"];
        inst.monthlyFee = p.monthlyFee ?? feeForPlan(plan);
        if (typeof p.creditBalance === "number") inst.creditBalance = Math.max(0, p.creditBalance);
        if (inst.userId) {
          pushNote(db, inst.userId, "info", "تحديث الباقة",
            `أُسندت إليكم باقة جديدة بقيمة ${inst.monthlyFee} د.ج شهرياً.`);
        }
        saveDB(db);
        return { ok: true } as T;
      }

      fail("إجراء غير معروف");
    }
  }

  fail(`مسار غير معروف في الوضع التجريبي: ${method} ${pathname}`);
}
