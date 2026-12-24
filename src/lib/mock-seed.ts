/**
 * البيانات التجريبية للطبقة المحلية (localStorage).
 * نفس بنية البيانات الحقيقية: تحقق فوري بالبطاقة، باقات، وطوابير ذكية.
 */
import type { DocCategory } from "@/lib/constants";

export type Role = "citizen" | "institution" | "admin";

export type MockUser = {
  id: number;
  role: Role;
  fullName: string;
  phone: string;
  password: string;
  cardNumber: string | null;
  dob: string | null;
  idNumber: string | null;
  frozen: boolean;
  cardFrozen: boolean;
  premium: boolean;
  createdAt: string;
};

export type MockInstitution = {
  id: number;
  userId: number | null;
  kind: "private" | "public";
  name: string;
  type: string;
  wilaya: string;
  address: string | null;
  proPhone: string;
  managerName: string;
  rc: string | null;
  nif: string | null;
  chamberNo: string | null;
  attachmentName: string | null;
  attachmentData: string | null;
  status: "pending" | "approved" | "rejected";
  plan: "free" | "company" | "clinic" | "freelance";
  monthlyFee: number;
  creditBalance: number;
  rejectReason: string | null;
  frozen: boolean;
  createdAt: string;
};

export type MockDocument = {
  id: number;
  citizenId: number;
  category: DocCategory;
  title: string;
  number: string | null;
  issuedAt: string | null;
  expiresAt: string | null;
  authority: string | null;
  paperPlace: string | null;
  notes: string | null;
  fileData: string | null;
  fileName: string | null;
  verifiedBy: string | null;
  verifiedAt: string | null;
  createdAt: string;
};

export type MockRequest = {
  id: number;
  institutionId: number;
  citizenId: number;
  category: DocCategory;
  reason: string | null;
  channel: string;
  status: "pending" | "approved" | "rejected" | "expired";
  documentId: number | null;
  expiresAt: string | null;
  decidedAt: string | null;
  stampedAt: string | null;
  createdAt: string;
};

export type MockSlot = {
  id: number;
  institutionId: number;
  service: string;
  day: string;
  time: string;
  capacity: number;
  closed: boolean;
  createdAt: string;
};

export type MockAppointment = {
  id: number;
  slotId: number;
  citizenId: number;
  ticket: string;
  status: "booked" | "cancelled" | "attended";
  createdAt: string;
};

export type MockNotification = {
  id: number;
  userId: number;
  kind: string;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
};

export type MockLog = {
  id: number;
  institutionId: number;
  citizenName: string;
  category: DocCategory;
  action: string;
  createdAt: string;
};

export type MockDB = {
  seq: Record<string, number>;
  users: MockUser[];
  institutions: MockInstitution[];
  documents: MockDocument[];
  requests: MockRequest[];
  slots: MockSlot[];
  appointments: MockAppointment[];
  notifications: MockNotification[];
  logs: MockLog[];
};

const iso = (ms: number) => new Date(Date.now() + ms).toISOString();
const day = (n: number) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const min = (n: number) => n * 60000;

export function seedData(): MockDB {
  const users: MockUser[] = [
    {
      id: 1, role: "citizen", fullName: "دهانة أسامة", phone: "0555123456", password: "daftari123",
      cardNumber: "DFT-2026-3391", dob: "1993-04-12", idNumber: "9304120789",
      frozen: false, cardFrozen: false, premium: false, createdAt: iso(-86400000 * 40),
    },
    {
      id: 2, role: "citizen", fullName: "أمينة بوعلام", phone: "0661234567", password: "daftari123",
      cardNumber: "DFT-2026-5127", dob: "1997-09-03", idNumber: "970903123456",
      frozen: false, cardFrozen: false, premium: false, createdAt: iso(-86400000 * 22),
    },
    {
      id: 3, role: "citizen", fullName: "يوسف زروقي", phone: "0770112233", password: "daftari123",
      cardNumber: "DFT-2026-8842", dob: "1988-07-21", idNumber: "880721012345",
      frozen: false, cardFrozen: false, premium: false, createdAt: iso(-86400000 * 15),
    },
    {
      id: 4, role: "citizen", fullName: "خالد بن يحيى", phone: "0660112233", password: "daftari123",
      cardNumber: "DFT-2026-7704", dob: "1985-02-19", idNumber: "850219045678",
      frozen: false, cardFrozen: true, premium: true, createdAt: iso(-86400000 * 9),
    },
    { id: 1001, role: "institution", fullName: "جامعة باتنة 1", phone: "0330000001", password: "daftari123", cardNumber: null, dob: null, idNumber: null, frozen: false, cardFrozen: false, premium: false, createdAt: iso(-86400000 * 90) },
    { id: 1002, role: "institution", fullName: "المستشفى الجامعي باتنة", phone: "0330000002", password: "daftari123", cardNumber: null, dob: null, idNumber: null, frozen: false, cardFrozen: false, premium: false, createdAt: iso(-86400000 * 90) },
    { id: 1003, role: "institution", fullName: "بلدية باتنة الوسطى", phone: "0330000003", password: "daftari123", cardNumber: null, dob: null, idNumber: null, frozen: false, cardFrozen: false, premium: false, createdAt: iso(-86400000 * 90) },
    { id: 1004, role: "institution", fullName: "صيدلية الأمل", phone: "0330000004", password: "daftari123", cardNumber: null, dob: null, idNumber: null, frozen: false, cardFrozen: false, premium: false, createdAt: iso(-86400000 * 60) },
    { id: 1005, role: "institution", fullName: "عيادة ابن سينا للطب العام", phone: "0330000005", password: "daftari123", cardNumber: null, dob: null, idNumber: null, frozen: false, cardFrozen: false, premium: false, createdAt: iso(-86400000 * 60) },
    { id: 1006, role: "institution", fullName: "شركة الأمان للتأمينات", phone: "0330000010", password: "daftari123", cardNumber: null, dob: null, idNumber: null, frozen: false, cardFrozen: false, premium: false, createdAt: iso(-86400000 * 55) },
    { id: 1007, role: "institution", fullName: "مكتب الأستاذ بلقاسم حداد للموثق", phone: "0330000009", password: "daftari123", cardNumber: null, dob: null, idNumber: null, frozen: false, cardFrozen: false, premium: false, createdAt: iso(-86400000 * 50) },
    { id: 1008, role: "institution", fullName: "مركز التكوين المهني باتنة", phone: "0330000006", password: "daftari123", cardNumber: null, dob: null, idNumber: null, frozen: false, cardFrozen: false, premium: false, createdAt: iso(-86400000 * 90) },
    { id: 1101, role: "institution", fullName: "شركة دلتا للبناء والأشغال", phone: "0235566778", password: "daftari123", cardNumber: null, dob: null, idNumber: null, frozen: false, cardFrozen: false, premium: false, createdAt: iso(-86400000 * 2) },
    { id: 1102, role: "institution", fullName: "مكتب الأستاذة سمية بن عمر للمحاماة", phone: "0550112233", password: "daftari123", cardNumber: null, dob: null, idNumber: null, frozen: false, cardFrozen: false, premium: false, createdAt: iso(-86400000 * 1) },
    { id: 1103, role: "institution", fullName: "مخبر الأمل للتحاليل", phone: "0330000011", password: "daftari123", cardNumber: null, dob: null, idNumber: null, frozen: false, cardFrozen: false, premium: false, createdAt: iso(-86400000 * 6) },
    { id: 9001, role: "admin", fullName: "إدارة دفتري الرقمي", phone: "0500000000", password: "daftari123", cardNumber: null, dob: null, idNumber: null, frozen: false, cardFrozen: false, premium: false, createdAt: iso(-86400000 * 120) },
  ];

  const base = {
    rc: null as string | null, nif: null as string | null, chamberNo: null as string | null,
    attachmentName: null as string | null, attachmentData: null as string | null,
    rejectReason: null as string | null, frozen: false,
  };

  const institutions: MockInstitution[] = [
    { ...base, id: 1, userId: 1001, kind: "public", name: "جامعة باتنة 1", type: "جامعة", wilaya: "05 - باتنة", address: "حي الجامعة، باتنة", proPhone: "033865000", managerName: "الأستاذ مراد بلعيد", status: "approved", plan: "free", monthlyFee: 0, creditBalance: 0, createdAt: iso(-86400000 * 90) },
    { ...base, id: 2, userId: 1002, kind: "public", name: "المستشفى الجامعي باتنة", type: "مستشفى عمومي", wilaya: "05 - باتنة", address: "حي 1000 مسكن، باتنة", proPhone: "033875400", managerName: "الأستاذة نادية شريفي", status: "approved", plan: "free", monthlyFee: 0, creditBalance: 0, createdAt: iso(-86400000 * 90) },
    { ...base, id: 3, userId: 1003, kind: "public", name: "بلدية باتنة الوسطى", type: "بلدية", wilaya: "05 - باتنة", address: "شارع الإخوة بوعزيز، باتنة", proPhone: "033871200", managerName: "السيد عبد القادر بن سالم", status: "approved", plan: "free", monthlyFee: 0, creditBalance: 0, createdAt: iso(-86400000 * 90) },
    { ...base, id: 4, userId: 1004, kind: "private", name: "صيدلية الأمل", type: "صيدلية", wilaya: "05 - باتنة", address: "حي الأمير عبد القادر، باتنة", proPhone: "033872211", managerName: "الصيدالة رانية مباركي", rc: "05/00-7788990 B 14", nif: "000505007788990", attachmentName: "السجل-التجاري.pdf", attachmentData: "/images/stamped-doc.jpg", status: "approved", plan: "clinic", monthlyFee: 4900, creditBalance: 0, createdAt: iso(-86400000 * 60) },
    { ...base, id: 5, userId: 1005, kind: "private", name: "عيادة ابن سينا للطب العام", type: "عيادة خاصة", wilaya: "05 - باتنة", address: "شارع الاستقلال، باتنة", proPhone: "033879900", managerName: "الدكتور كريم زيتوني", rc: "05/00-1122334 B 07", nif: "000505001122334", attachmentName: "رخصة-الفتح.pdf", attachmentData: "/images/inst-pharmacy.jpg", status: "approved", plan: "clinic", monthlyFee: 4900, creditBalance: 0, createdAt: iso(-86400000 * 60) },
    { ...base, id: 6, userId: 1006, kind: "private", name: "شركة الأمان للتأمينات", type: "شركة", wilaya: "05 - باتنة", address: "الحي الإداري، باتنة", proPhone: "033874455", managerName: "السيد رياض حمدي", rc: "05/00-4455667 B 12", nif: "000505004455667", attachmentName: "السجل-التجاري.pdf", attachmentData: "/images/registry-desk.jpg", status: "approved", plan: "company", monthlyFee: 9900, creditBalance: 320, createdAt: iso(-86400000 * 55) },
    { ...base, id: 7, userId: 1007, kind: "private", name: "مكتب الأستاذ بلقاسم حداد للموثق", type: "موثق", wilaya: "05 - باتنة", address: "شارع الاستقلال، باتنة", proPhone: "033876677", managerName: "الأستاذ بلقاسم حداد", chamberNo: "05/2019", attachmentName: "بطاقة-المهنة.jpg", attachmentData: "/images/stamped-doc.jpg", status: "approved", plan: "freelance", monthlyFee: 2900, creditBalance: 0, createdAt: iso(-86400000 * 50) },
    { ...base, id: 8, userId: 1008, kind: "public", name: "مركز التكوين المهني باتنة", type: "مركز تكوين مهني", wilaya: "05 - باتنة", address: "حي النصر، باتنة", proPhone: "033870011", managerName: "السيد عمر قندوز", status: "approved", plan: "free", monthlyFee: 0, creditBalance: 0, createdAt: iso(-86400000 * 90) },
    { ...base, id: 9, userId: 1101, kind: "private", name: "شركة دلتا للبناء والأشغال", type: "شركة", wilaya: "05 - باتنة", address: "المنطقة الصناعية، باتنة", proPhone: "033874455", managerName: "السيد رياض حمدي", rc: "05/00-4455668 B 13", nif: "000505004455668", attachmentName: "السجل-التجاري-دلتا.pdf", attachmentData: "/images/registry-desk.jpg", status: "pending", plan: "company", monthlyFee: 9900, creditBalance: 0, createdAt: iso(-86400000 * 2) },
    { ...base, id: 10, userId: 1102, kind: "private", name: "مكتب الأستاذة سمية بن عمر للمحاماة", type: "محامي", wilaya: "05 - باتنة", address: "شارع الأمير عبد القادر، باتنة", proPhone: "033876677", managerName: "الأستاذة سمية بن عمر", chamberNo: "004582026", attachmentName: "قرار-التعيين.jpg", attachmentData: "/images/stamped-doc.jpg", status: "pending", plan: "freelance", monthlyFee: 2900, creditBalance: 0, createdAt: iso(-86400000 * 1) },
    { ...base, id: 11, userId: 1103, kind: "private", name: "مخبر الأمل للتحاليل", type: "مخبر طبي", wilaya: "05 - باتنة", address: "حي النصر، باتنة", proPhone: "033873344", managerName: "الأستاذة سميرة لعمارة", rc: "05/00-9988776 B 21", nif: "000505009988776", attachmentName: "السجل-التجاري.pdf", attachmentData: "/images/inst-hospital.jpg", status: "rejected", plan: "clinic", monthlyFee: 4900, creditBalance: 0, rejectReason: "المرفق غير واضح ولا يطابق رقم السجل التجاري المُدخل.", createdAt: iso(-86400000 * 6) },
  ];

  const documents: MockDocument[] = [
    { id: 11, citizenId: 1, category: "identity", title: "بطاقة التعريف الوطنية", number: "9304120789", issuedAt: "2015-06-01", expiresAt: "2043-04-12", authority: "الحالة المدنية - بلدية باتنة الوسطى", paperPlace: "خزانة الأوراق، الدرج الأول", notes: "نسخة رقمية مصادق عليها من البلدية.", fileData: "/images/stamped-doc.jpg", fileName: "carte-nationale.jpg", verifiedBy: "بلدية باتنة الوسطى", verifiedAt: iso(-86400000 * 30), createdAt: iso(-86400000 * 40) },
    { id: 12, citizenId: 1, category: "certificate", title: "شهادة التسجيل الجامعي 2026", number: "U1-2026-4471", issuedAt: day(-20), expiresAt: day(120), authority: "جامعة باتنة 1 - نيابة المديرية للبيداغوجيا", paperPlace: "ملف التسجيل الجامعي", notes: null, fileData: null, fileName: null, verifiedBy: null, verifiedAt: null, createdAt: iso(-86400000 * 20) },
    { id: 13, citizenId: 1, category: "certificate", title: "شهادة الميلاد", number: "1993/0045671", issuedAt: day(-30), expiresAt: null, authority: "الحالة المدنية - بلدية باتنة الوسطى", paperPlace: "ملف الأوراق الرسمية", notes: null, fileData: null, fileName: null, verifiedBy: "بلدية باتنة الوسطى", verifiedAt: iso(-86400000 * 30), createdAt: iso(-86400000 * 40) },
    { id: 14, citizenId: 1, category: "medical", title: "وصفة طبية - مضاد حيوي", number: "RX-2026-0912", issuedAt: day(-2), expiresAt: day(28), authority: "عيادة ابن سينا للطب العام - د. كريم زيتوني", paperPlace: "الملف الطبي المنزلي", notes: "صالحة لمدة شهر واحد.", fileData: null, fileName: null, verifiedBy: null, verifiedAt: null, createdAt: iso(-86400000 * 2) },
    { id: 15, citizenId: 1, category: "medical", title: "تقرير طبي - فحص سنوي", number: "MED-2026-338", issuedAt: day(-25), expiresAt: null, authority: "المستشفى الجامعي باتنة", paperPlace: "الملف الطبي المنزلي", notes: null, fileData: null, fileName: null, verifiedBy: "المستشفى الجامعي باتنة", verifiedAt: iso(-86400000 * 20), createdAt: iso(-86400000 * 25) },
    { id: 16, citizenId: 1, category: "vehicle", title: "شهادة التأمين - سيارة", number: "AS-4471902", issuedAt: day(-356), expiresAt: day(9), authority: "شركة الأمان للتأمينات", paperPlace: "حافظة أوراق السيارة", notes: null, fileData: null, fileName: null, verifiedBy: null, verifiedAt: null, createdAt: iso(-86400000 * 40) },
    { id: 17, citizenId: 1, category: "vehicle", title: "رخصة السياقة - الفئة B", number: "05-458921", issuedAt: "2018-09-10", expiresAt: day(18), authority: "مديرية النقل لولاية باتنة", paperPlace: "حافظة أوراق السيارة", notes: "تنتهي الصلاحية خلال أقل من ثلاثة أسابيع.", fileData: null, fileName: null, verifiedBy: null, verifiedAt: null, createdAt: iso(-86400000 * 40) },
    { id: 18, citizenId: 1, category: "contract", title: "عقد كراء شقة", number: "2024/CR-118", issuedAt: "2024-09-01", expiresAt: day(210), authority: "مالك العين: السيد ع. بلعيد", paperPlace: "ملف العقود - المكتب رقم 2", notes: null, fileData: "/images/registry-desk.jpg", fileName: "bail.jpg", verifiedBy: null, verifiedAt: null, createdAt: iso(-86400000 * 40) },
    { id: 19, citizenId: 1, category: "invoice", title: "فاتورة كهرباء - سونلغاز", number: "SR-7781203", issuedAt: day(-40), expiresAt: day(-4), authority: "سونلغاز - قاطع باتنة", paperPlace: "لا نسخة ورقية (فوترة إلكترونية)", notes: null, fileData: null, fileName: null, verifiedBy: null, verifiedAt: null, createdAt: iso(-86400000 * 40) },
    { id: 21, citizenId: 2, category: "identity", title: "بطاقة التعريف الوطنية", number: "970903123456", issuedAt: "2017-02-20", expiresAt: "2047-02-20", authority: "الحالة المدنية - بلدية باتنة", paperPlace: "خزانة الأوراق", notes: null, fileData: null, fileName: null, verifiedBy: "صيدلية الأمل", verifiedAt: iso(-86400000 * 5), createdAt: iso(-86400000 * 22) },
    { id: 22, citizenId: 2, category: "certificate", title: "شهادة السكنى", number: "H-2026/0091", issuedAt: day(-6), expiresAt: null, authority: "بلدية باتنة الوسطى", paperPlace: "ملف البلدية", notes: null, fileData: null, fileName: null, verifiedBy: null, verifiedAt: null, createdAt: iso(-86400000 * 6) },
    { id: 23, citizenId: 2, category: "medical", title: "وصفة طبية - تحليل دم", number: "RX-2026-0455", issuedAt: day(-1), expiresAt: day(29), authority: "المستشفى الجامعي باتنة", paperPlace: "الملف الطبي", notes: null, fileData: null, fileName: null, verifiedBy: null, verifiedAt: null, createdAt: iso(-86400000) },
    { id: 31, citizenId: 3, category: "contract", title: "عقد عمل - مدة غير محددة", number: "CDI-2022-771", issuedAt: "2022-03-01", expiresAt: null, authority: "شركة دلتا للبناء والأشغال", paperPlace: "ملف الأجراء لدى صاحب العمل", notes: null, fileData: null, fileName: null, verifiedBy: null, verifiedAt: null, createdAt: iso(-86400000 * 15) },
    { id: 32, citizenId: 3, category: "vehicle", title: "شهادة التأمين - سيارة", number: "AS-5590312", issuedAt: day(-300), expiresAt: day(65), authority: "شركة الأمان للتأمينات", paperPlace: "حافظة أوراق السيارة", notes: null, fileData: null, fileName: null, verifiedBy: null, verifiedAt: null, createdAt: iso(-86400000 * 15) },
    { id: 41, citizenId: 4, category: "medical", title: "تقرير طبي - متابعة", number: "MED-2026-118", issuedAt: day(-10), expiresAt: null, authority: "المستشفى الجامعي باتنة", paperPlace: "الملف الطبي", notes: null, fileData: null, fileName: null, verifiedBy: null, verifiedAt: null, createdAt: iso(-86400000 * 10) },
  ];

  const slots: MockSlot[] = [
    { id: 101, institutionId: 3, service: "شهادة السكنى", day: day(1), time: "08:30", capacity: 6, closed: false, createdAt: iso(0) },
    { id: 102, institutionId: 3, service: "استخراج رخصة بناء", day: day(2), time: "09:00", capacity: 4, closed: false, createdAt: iso(0) },
    { id: 103, institutionId: 2, service: "استشارة عامة", day: day(1), time: "10:00", capacity: 8, closed: false, createdAt: iso(0) },
    { id: 104, institutionId: 2, service: "تحاليل مخبرية", day: day(1), time: "07:30", capacity: 10, closed: false, createdAt: iso(0) },
    { id: 105, institutionId: 1, service: "تسجيل إداري", day: day(2), time: "09:30", capacity: 12, closed: false, createdAt: iso(0) },
    { id: 106, institutionId: 1, service: "استخراج شهادة جامعية", day: day(3), time: "13:00", capacity: 3, closed: false, createdAt: iso(0) },
    { id: 107, institutionId: 4, service: "استشارة صيدلانية", day: day(1), time: "11:00", capacity: 6, closed: false, createdAt: iso(0) },
    { id: 108, institutionId: 5, service: "فحص عام", day: day(1), time: "16:00", capacity: 5, closed: false, createdAt: iso(0) },
    { id: 109, institutionId: 8, service: "تسجيل تكوين مهني", day: day(2), time: "08:00", capacity: 20, closed: false, createdAt: iso(0) },
  ];

  const appointments: MockAppointment[] = [
    { id: 501, slotId: 101, citizenId: 1, ticket: "D-001", status: "booked", createdAt: iso(-min(30)) },
    { id: 502, slotId: 103, citizenId: 1, ticket: "C-001", status: "booked", createdAt: iso(-min(120)) },
    { id: 503, slotId: 108, citizenId: 1, ticket: "F-001", status: "attended", createdAt: iso(-86400000 * 5) },
    { id: 504, slotId: 107, citizenId: 1, ticket: "E-001", status: "cancelled", createdAt: iso(-86400000 * 3) },
    { id: 505, slotId: 103, citizenId: 2, ticket: "C-002", status: "booked", createdAt: iso(-min(90)) },
    { id: 506, slotId: 103, citizenId: 3, ticket: "C-003", status: "booked", createdAt: iso(-min(45)) },
    { id: 507, slotId: 105, citizenId: 2, ticket: "B-001", status: "booked", createdAt: iso(-86400000 * 2) },
    { id: 508, slotId: 105, citizenId: 3, ticket: "B-002", status: "booked", createdAt: iso(-86400000) },
    { id: 509, slotId: 106, citizenId: 2, ticket: "B-003", status: "booked", createdAt: iso(-86400000 * 2) },
    { id: 510, slotId: 106, citizenId: 3, ticket: "B-004", status: "booked", createdAt: iso(-86400000 * 2) },
    { id: 511, slotId: 106, citizenId: 1, ticket: "B-005", status: "booked", createdAt: iso(-86400000) },
    { id: 512, slotId: 101, citizenId: 2, ticket: "D-002", status: "booked", createdAt: iso(-86400000) },
    { id: 513, slotId: 104, citizenId: 4, ticket: "C-004", status: "booked", createdAt: iso(-86400000) },
    { id: 514, slotId: 109, citizenId: 2, ticket: "I-001", status: "booked", createdAt: iso(-86400000) },
  ];

  const reqBase = {
    reason: null as string | null, documentId: null as number | null,
    expiresAt: null as string | null, decidedAt: null as string | null,
    stampedAt: null as string | null,
  };

  const requests: MockRequest[] = [
    // جلسات فحص فوري سارية الآن
    { ...reqBase, id: 701, institutionId: 1, citizenId: 1, category: "certificate", channel: "qr", status: "approved", reason: "التحقق من شهادة التسجيل الجامعي", documentId: 12, expiresAt: iso(min(9)), decidedAt: iso(-min(6)), createdAt: iso(-min(6)) },
    { ...reqBase, id: 702, institutionId: 5, citizenId: 1, category: "medical", channel: "nfc", status: "approved", reason: "الاطلاع على الوصفة الطبية فقط", documentId: 14, expiresAt: iso(min(12)), decidedAt: iso(-min(3)), createdAt: iso(-min(3)) },
    { ...reqBase, id: 703, institutionId: 6, citizenId: 3, category: "vehicle", channel: "qr", status: "approved", reason: "التحقق من شهادة التأمين", documentId: 32, expiresAt: iso(min(4)), decidedAt: iso(-min(11)), createdAt: iso(-min(11)) },
    // جلسات مختومة
    { ...reqBase, id: 704, institutionId: 3, citizenId: 1, category: "identity", channel: "qr", status: "approved", reason: "التحقق الفوري من الهوية", documentId: 11, expiresAt: iso(-min(50)), decidedAt: iso(-min(65)), stampedAt: iso(-min(60)), createdAt: iso(-min(65)) },
    { ...reqBase, id: 705, institutionId: 4, citizenId: 2, category: "identity", channel: "nfc", status: "approved", reason: "التحقق من الهوية عند صرف الوصفة", documentId: 21, expiresAt: iso(-min(20)), decidedAt: iso(-min(35)), stampedAt: iso(-min(30)), createdAt: iso(-min(35)) },
    // جلسة منتهية
    { ...reqBase, id: 706, institutionId: 8, citizenId: 2, category: "certificate", channel: "manual", status: "expired", reason: "التحقق من شهادة التسجيل", documentId: 22, expiresAt: iso(-min(2)), decidedAt: iso(-min(20)), createdAt: iso(-min(20)) },
    // رفض تلقائي: بطاقة مجمّدة
    { ...reqBase, id: 707, institutionId: 2, citizenId: 4, category: "medical", channel: "qr", status: "rejected", reason: "بطاقة المواطن مجمّدة — رفض تلقائي", documentId: null, decidedAt: iso(-min(12)), createdAt: iso(-min(12)) },
    // رفض: لا توجد وثيقة من التصنيف المطلوب
    { ...reqBase, id: 708, institutionId: 1, citizenId: 3, category: "identity", channel: "qr", status: "rejected", reason: "لا توجد وثيقة من هذا التصنيف لدى المواطن", documentId: null, decidedAt: iso(-min(35)), createdAt: iso(-min(35)) },
  ];

  const notifications: MockNotification[] = [
    { id: 901, userId: 1, kind: "scan", title: "فُحصت وثيقتك: شهادة التسجيل الجامعي 2026", body: "جامعة باتنة 1 — مسح رمز QR. الوثيقة المطلوبة فقط هي التي ظهرت للموظف.", read: false, createdAt: iso(-min(6)) },
    { id: 902, userId: 1, kind: "scan", title: "فُحصت وثيقتك: وصفة طبية - مضاد حيوي", body: "عيادة ابن سينا للطب العام — تمرير البطاقة (NFC).", read: false, createdAt: iso(-min(3)) },
    { id: 903, userId: 1, kind: "stamp", title: "ختم توثيق جديد على بطاقة التعريف", body: "ختمت بلدية باتنة الوسطى وثيقتك: مصادق عليها.", read: true, createdAt: iso(-min(60)) },
    { id: 904, userId: 1, kind: "appointment", title: "دورك يقترب — تذكرة C-001", body: "المستشفى الجامعي باتنة: موعدك غداً 10:00، ودورك الأول. احضر قبل 15 دقيقة.", read: false, createdAt: iso(-min(5)) },
    { id: 905, userId: 1, kind: "warn", title: "وثائق تنتهي قريباً", body: "راجع وثائقك: شهادة التأمين ورخصة السياقة تنتهيان خلال أقل من 30 يوماً.", read: false, createdAt: iso(-86400000 * 2) },
    { id: 906, userId: 4, kind: "warn", title: "رُفض طلب تحقق: البطاقة مجمّدة", body: "حاول المستشفى الجامعي باتنة فحص بطاقتك، فرفض النظام الطلب تلقائياً لأنك جمّدتها.", read: false, createdAt: iso(-min(12)) },
    { id: 907, userId: 1001, kind: "scan", title: "عملية فحص فوري ناجحة", body: "تم الاطلاع على «شهادة التسجيل الجامعي 2026» — الجلسة صالحة 15 دقيقة.", read: true, createdAt: iso(-min(6)) },
    { id: 908, userId: 9001, kind: "warn", title: "طلبان جديدان بانتظار المراجعة", body: "شركة دلتا للبناء والأشغال + مكتب الأستاذة سمية بن عمر للمحاماة.", read: false, createdAt: iso(-min(180)) },
    { id: 909, userId: 9001, kind: "info", title: "فاتورة الشهر جاهزة", body: "إيرادات الاشتراكات: 17 700 د.ج من 4 مؤسسات خاصة نشطة.", read: false, createdAt: iso(-min(240)) },
    { id: 910, userId: 2, kind: "stamp", title: "ختم توثيق جديد", body: "ختمت صيدلية الأمل وثيقتك: مصادق عليها.", read: true, createdAt: iso(-min(30)) },
  ];

  const logs: MockLog[] = [
    { id: 801, institutionId: 1, citizenName: "دهانة أسامة", category: "certificate", action: "فحص فوري: مسح رمز QR — جلسة 15 دقيقة", createdAt: iso(-min(6)) },
    { id: 802, institutionId: 1, citizenName: "يوسف زروقي", category: "identity", action: "رفض: لا توجد وثيقة من هذا التصنيف", createdAt: iso(-min(35)) },
    { id: 803, institutionId: 1, citizenName: "أمينة بوعلام", category: "certificate", action: "ختم: مصادق عليها", createdAt: iso(-86400000 * 3) },
    { id: 804, institutionId: 2, citizenName: "خالد بن يحيى", category: "medical", action: "رفض تلقائي: البطاقة مجمّدة", createdAt: iso(-min(12)) },
    { id: 805, institutionId: 3, citizenName: "دهانة أسامة", category: "identity", action: "فحص فوري: مسح رمز QR — جلسة 15 دقيقة", createdAt: iso(-min(65)) },
    { id: 806, institutionId: 3, citizenName: "دهانة أسامة", category: "identity", action: "ختم: مصادق عليها", createdAt: iso(-min(60)) },
    { id: 807, institutionId: 4, citizenName: "أمينة بوعلام", category: "identity", action: "ختم: مصادق عليها", createdAt: iso(-min(30)) },
    { id: 808, institutionId: 5, citizenName: "دهانة أسامة", category: "medical", action: "فحص فوري: تمرير البطاقة (NFC) — جلسة 15 دقيقة", createdAt: iso(-min(3)) },
    { id: 809, institutionId: 6, citizenName: "يوسف زروقي", category: "vehicle", action: "فحص فوري: مسح رمز QR — خصم رصيد عملية", createdAt: iso(-min(11)) },
  ];

  return {
    seq: { user: 9001, inst: 1103, doc: 50, req: 709, slot: 110, appt: 515, note: 911, log: 810 },
    users, institutions, documents, requests, slots, appointments, notifications, logs,
  };
}
