import dotenv from "dotenv";
import { randomBytes, scryptSync } from "crypto";
import pg from "pg";

dotenv.config();

const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const q = (text, params) => pool.query(text, params);

const hash = (pw) => {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(pw, salt, 64).toString("hex")}`;
};

const PW = hash("daftari123");
const day = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const iso = (ms) => new Date(Date.now() + ms).toISOString();
const min = (n) => n * 60000;
const FEE = { free: 0, company: 9900, clinic: 4900, freelance: 2900 };

async function user(role, phone, fullName, extra = {}) {
  const r = await q(
    `INSERT INTO users (role, phone, password_hash, full_name, dob, id_number, card_number, frozen, card_frozen, premium)
     VALUES ($1,$2,$3,$4,$5,$6,$7,false,$8,$9) RETURNING id`,
    [
      role, phone, PW, fullName, extra.dob ?? null, extra.idNumber ?? null,
      extra.card ?? null, extra.cardFrozen ?? false, extra.premium ?? false,
    ],
  );
  return r.rows[0].id;
}

async function institution(o) {
  const userId = await user("institution", o.phone, o.name);
  const r = await q(
    `INSERT INTO institutions
      (user_id, kind, name, type, wilaya, address, pro_phone, manager_name, rc, nif, chamber_no,
       attachment_name, attachment_data, status, plan, monthly_fee, credit_balance, reject_reason, frozen)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,false)
     RETURNING id`,
    [
      userId, o.kind, o.name, o.type, o.wilaya, o.address ?? null, o.proPhone, o.manager,
      o.rc ?? null, o.nif ?? null, o.chamber ?? null, o.attachment ?? null, o.attachmentData ?? null,
      o.status ?? "approved", o.plan ?? "free", o.monthlyFee ?? FEE[o.plan ?? "free"] ?? 0,
      o.credit ?? 0, o.rejectReason ?? null,
    ],
  );
  return { id: r.rows[0].id, userId };
}

async function doc(citizenId, d) {
  const r = await q(
    `INSERT INTO documents
      (citizen_id, category, title, number, issued_at, expires_at, authority, paper_place, notes,
       file_data, file_name, verified_by, verified_at, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING id`,
    [
      citizenId, d.category, d.title, d.number ?? null, d.issued ?? null, d.expires ?? null,
      d.authority ?? null, d.paper ?? null, d.notes ?? null, d.file ?? null, d.fileName ?? null,
      d.verifiedBy ?? null, d.verifiedBy ? iso(-86400000 * 25) : null, iso(-86400000 * (d.age ?? 30)),
    ],
  );
  return r.rows[0].id;
}

async function notify(userId, kind, title, body, read = false) {
  await q(
    `INSERT INTO notifications (user_id, kind, title, body, read, created_at) VALUES ($1,$2,$3,$4,$5,$6)`,
    [userId, kind, title, body, read, iso(0)],
  );
}

async function log(institutionId, citizenName, category, action, at = iso(0)) {
  await q(
    `INSERT INTO verification_logs (institution_id, citizen_name, category, action, created_at)
     VALUES ($1,$2,$3,$4,$5)`,
    [institutionId, citizenName, category, action, at],
  );
}

async function main() {
  console.log("… تفريغ البيانات القديمة");
  await q("TRUNCATE verification_logs, notifications, appointments, slots, verify_requests, documents, institutions, users RESTART IDENTITY CASCADE");

  console.log("… الحسابات");
  await user("admin", "0500000000", "إدارة دفتري الرقمي");
  const osama = await user("citizen", "0555123456", "دهانة أسامة", {
    dob: "1993-04-12", idNumber: "9304120789", card: "DFT-2026-3391",
  });
  const amina = await user("citizen", "0661234567", "أمينة بوعلام", {
    dob: "1997-09-03", idNumber: "970903123456", card: "DFT-2026-5127",
  });
  const youssef = await user("citizen", "0770112233", "يوسف زروقي", {
    dob: "1988-07-21", idNumber: "880721012345", card: "DFT-2026-8842",
  });
  const khaled = await user("citizen", "0660112233", "خالد بن يحيى", {
    dob: "1985-02-19", idNumber: "850219045678", card: "DFT-2026-7704",
    cardFrozen: true, premium: true,
  });

  console.log("… المؤسسات والباقات");
  const univ = await institution({
    kind: "public", phone: "0330000001", name: "جامعة باتنة 1", type: "جامعة",
    wilaya: "05 - باتنة", address: "حي الجامعة، باتنة", proPhone: "033865000",
    manager: "الأستاذ مراد بلعيد", plan: "free",
  });
  const hosp = await institution({
    kind: "public", phone: "0330000002", name: "المستشفى الجامعي باتنة", type: "مستشفى عمومي",
    wilaya: "05 - باتنة", address: "حي 1000 مسكن، باتنة", proPhone: "033875400",
    manager: "الأستاذة نادية شريفي", plan: "free",
  });
  const mairie = await institution({
    kind: "public", phone: "0330000003", name: "بلدية باتنة الوسطى", type: "بلدية",
    wilaya: "05 - باتنة", address: "شارع الإخوة بوعزيز، باتنة", proPhone: "033871200",
    manager: "السيد عبد القادر بن سالم", plan: "free",
  });
  const cfpa = await institution({
    kind: "public", phone: "0330000006", name: "مركز التكوين المهني باتنة", type: "مركز تكوين مهني",
    wilaya: "05 - باتنة", address: "حي النصر، باتنة", proPhone: "033870011",
    manager: "السيد عمر قندوز", plan: "free",
  });
  const pharm = await institution({
    kind: "private", phone: "0330000004", name: "صيدلية الأمل", type: "صيدلية",
    wilaya: "05 - باتنة", address: "حي الأمير عبد القادر، باتنة", proPhone: "033872211",
    manager: "الصيدالة رانية مباركي", rc: "05/00-7788990 B 14", nif: "000505007788990",
    attachment: "السجل-التجاري.pdf", attachmentData: "/images/stamped-doc.jpg", plan: "clinic",
  });
  const clinic = await institution({
    kind: "private", phone: "0411234567", name: "عيادة ابن سينا للطب العام", type: "عيادة خاصة",
    wilaya: "05 - باتنة", address: "شارع الاستقلال، باتنة", proPhone: "033879900",
    manager: "الدكتور كريم زيتوني", rc: "05/00-1122334 B 07", nif: "000505001122334",
    attachment: "رخصة-الفتح.pdf", attachmentData: "/images/inst-pharmacy.jpg", plan: "clinic",
  });
  const insurance = await institution({
    kind: "private", phone: "0330000010", name: "شركة الأمان للتأمينات", type: "شركة",
    wilaya: "05 - باتنة", address: "الحي الإداري، باتنة", proPhone: "033874455",
    manager: "السيد رياض حمدي", rc: "05/00-4455667 B 12", nif: "000505004455667",
    attachment: "السجل-التجاري.pdf", attachmentData: "/images/registry-desk.jpg",
    plan: "company", credit: 320,
  });
  const notary = await institution({
    kind: "private", phone: "0330000009", name: "مكتب الأستاذ بلقاسم حداد للموثق", type: "موثق",
    wilaya: "05 - باتنة", address: "شارع الاستقلال، باتنة", proPhone: "033876677",
    manager: "الأستاذ بلقاسم حداد", chamber: "05/2019", attachment: "بطاقة-المهنة.jpg",
    attachmentData: "/images/stamped-doc.jpg", plan: "freelance",
  });
  const delta = await institution({
    kind: "private", phone: "0235566778", name: "شركة دلتا للبناء والأشغال", type: "شركة",
    wilaya: "05 - باتنة", address: "المنطقة الصناعية، باتنة", proPhone: "033874455",
    manager: "السيد رياض حمدي", rc: "05/00-4455668 B 13", nif: "000505004455668",
    attachment: "السجل-التجاري-دلتا.pdf", attachmentData: "/images/registry-desk.jpg",
    status: "pending", plan: "company",
  });
  const lawyer = await institution({
    kind: "private", phone: "0550112233", name: "مكتب الأستاذة سمية بن عمر للمحاماة", type: "محامي",
    wilaya: "05 - باتنة", address: "شارع الأمير عبد القادر، باتنة", proPhone: "033876677",
    manager: "الأستاذة سمية بن عمر", chamber: "004582026", attachment: "قرار-التعيين.jpg",
    attachmentData: "/images/stamped-doc.jpg", status: "pending", plan: "freelance",
  });
  const lab = await institution({
    kind: "private", phone: "0330000011", name: "مخبر الأمل للتحاليل", type: "مخبر طبي",
    wilaya: "05 - باتنة", address: "حي النصر، باتنة", proPhone: "033873344",
    manager: "الأستاذة سميرة لعمارة", rc: "05/00-9988776 B 21", nif: "000505009988776",
    attachment: "السجل-التجاري.pdf", attachmentData: "/images/inst-hospital.jpg",
    status: "rejected", plan: "clinic",
    rejectReason: "المرفق غير واضح ولا يطابق رقم السجل التجاري المُدخل.",
  });
  await notify(delta.userId, "info", "طلب التسجيل قيد المراجعة",
    "تم استلام ملف تسجيل مؤسستكم. سيراجعه مدير المنصة. الباقة المقترحة: الشركات والتأمينات (9 900 د.ج/شهر).");
  await notify(lawyer.userId, "info", "طلب التسجيل قيد المراجعة",
    "تم استلام طلب انضمامكم. الباقة المقترحة: المهن الحرة (2 900 د.ج/شهر + 1.5% عمولة).");
  await notify(lab.userId, "warn", "رُفض طلب الاعتماد",
    "السبب: المرفق غير واضح ولا يطابق رقم السجل التجاري المُدخل.");

  console.log("… وثائق المواطنين");
  const idCard = await doc(osama, {
    category: "identity", title: "بطاقة التعريف الوطنية", number: "9304120789",
    issued: "2015-06-01", expires: "2043-04-12",
    authority: "الحالة المدنية - بلدية باتنة الوسطى", paper: "خزانة الأوراق، الدرج الأول",
    notes: "نسخة رقمية مصادق عليها من البلدية.", file: "/images/stamped-doc.jpg",
    fileName: "carte-nationale.jpg", verifiedBy: "بلدية باتنة الوسطى", age: 40,
  });
  const registration = await doc(osama, {
    category: "certificate", title: "شهادة التسجيل الجامعي 2026", number: "U1-2026-4471",
    issued: day(-20), expires: day(120), authority: "جامعة باتنة 1 - نيابة المديرية للبيداغوجيا",
    paper: "ملف التسجيل الجامعي", age: 20,
  });
  await doc(osama, {
    category: "certificate", title: "شهادة الميلاد", number: "1993/0045671",
    issued: day(-30), authority: "الحالة المدنية - بلدية باتنة الوسطى",
    paper: "ملف الأوراق الرسمية", verifiedBy: "بلدية باتنة الوسطى", age: 40,
  });
  const prescription = await doc(osama, {
    category: "medical", title: "وصفة طبية - مضاد حيوي", number: "RX-2026-0912",
    issued: day(-2), expires: day(28),
    authority: "عيادة ابن سينا للطب العام - د. كريم زيتوني", paper: "الملف الطبي المنزلي",
    notes: "صالحة لمدة شهر واحد.", age: 2,
  });
  await doc(osama, {
    category: "medical", title: "تقرير طبي - فحص سنوي", number: "MED-2026-338",
    issued: day(-25), authority: "المستشفى الجامعي باتنة", paper: "الملف الطبي المنزلي",
    verifiedBy: "المستشفى الجامعي باتنة", age: 25,
  });
  await doc(osama, {
    category: "vehicle", title: "شهادة التأمين - سيارة", number: "AS-4471902",
    issued: day(-356), expires: day(9), authority: "شركة الأمان للتأمينات",
    paper: "حافظة أوراق السيارة", age: 40,
  });
  await doc(osama, {
    category: "vehicle", title: "رخصة السياقة - الفئة B", number: "05-458921",
    issued: "2018-09-10", expires: day(18), authority: "مديرية النقل لولاية باتنة",
    paper: "حافظة أوراق السيارة", notes: "تنتهي الصلاحية خلال أقل من ثلاثة أسابيع.", age: 40,
  });
  await doc(osama, {
    category: "contract", title: "عقد كراء شقة", number: "2024/CR-118",
    issued: "2024-09-01", expires: day(210), authority: "مالك العين: السيد ع. بلعيد",
    paper: "ملف العقود - المكتب رقم 2", file: "/images/registry-desk.jpg", fileName: "bail.jpg",
    age: 40,
  });
  await doc(osama, {
    category: "invoice", title: "فاتورة كهرباء - سونلغاز", number: "SR-7781203",
    issued: day(-40), expires: day(-4), authority: "سونلغاز - قاطع باتنة",
    paper: "لا نسخة ورقية (فوترة إلكترونية)", age: 40,
  });

  const aminaId = await doc(amina, {
    category: "identity", title: "بطاقة التعريف الوطنية", number: "970903123456",
    issued: "2017-02-20", expires: "2047-02-20", authority: "الحالة المدنية - بلدية باتنة",
    paper: "خزانة الأوراق", verifiedBy: "صيدلية الأمل", age: 22,
  });
  const aminaCert = await doc(amina, {
    category: "certificate", title: "شهادة السكنى", number: "H-2026/0091",
    issued: day(-6), authority: "بلدية باتنة الوسطى", paper: "ملف البلدية", age: 6,
  });
  await doc(amina, {
    category: "medical", title: "وصفة طبية - تحليل دم", number: "RX-2026-0455",
    issued: day(-1), expires: day(29), authority: "المستشفى الجامعي باتنة",
    paper: "الملف الطبي", age: 1,
  });
  await doc(youssef, {
    category: "contract", title: "عقد عمل - مدة غير محددة", number: "CDI-2022-771",
    issued: "2022-03-01", authority: "شركة دلتا للبناء والأشغال",
    paper: "ملف الأجراء لدى صاحب العمل", age: 15,
  });
  const youssefInsurance = await doc(youssef, {
    category: "vehicle", title: "شهادة التأمين - سيارة", number: "AS-5590312",
    issued: day(-300), expires: day(65), authority: "شركة الأمان للتأمينات",
    paper: "حافظة أوراق السيارة", age: 15,
  });
  await doc(khaled, {
    category: "medical", title: "تقرير طبي - متابعة", number: "MED-2026-118",
    issued: day(-10), authority: "المستشفى الجامعي باتنة", paper: "الملف الطبي", age: 10,
  });

  console.log("… جلسات التحقق الفوري");
  const verify = async (o) => {
    await q(
      `INSERT INTO verify_requests
        (institution_id, citizen_id, category, reason, channel, status, document_id, expires_at, decided_at, stamped_at, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [
        o.instId, o.citizenId, o.category, o.reason ?? null, o.channel ?? "qr", o.status,
        o.documentId ?? null, o.expiresAt ?? null, o.decidedAt ?? null, o.stampedAt ?? null,
        o.createdAt ?? iso(0),
      ],
    );
  };

  await verify({ instId: univ.id, citizenId: osama, category: "certificate", channel: "qr",
    status: "approved", reason: "التحقق من شهادة التسجيل الجامعي", documentId: registration,
    expiresAt: iso(min(9)), decidedAt: iso(-min(6)), createdAt: iso(-min(6)) });
  await verify({ instId: clinic.id, citizenId: osama, category: "medical", channel: "nfc",
    status: "approved", reason: "الاطلاع على الوصفة الطبية فقط", documentId: prescription,
    expiresAt: iso(min(12)), decidedAt: iso(-min(3)), createdAt: iso(-min(3)) });
  await verify({ instId: insurance.id, citizenId: youssef, category: "vehicle", channel: "qr",
    status: "approved", reason: "التحقق من شهادة التأمين", documentId: youssefInsurance,
    expiresAt: iso(min(4)), decidedAt: iso(-min(11)), createdAt: iso(-min(11)) });
  await verify({ instId: mairie.id, citizenId: osama, category: "identity", channel: "qr",
    status: "approved", reason: "التحقق الفوري من الهوية", documentId: idCard,
    expiresAt: iso(-min(50)), decidedAt: iso(-min(65)), stampedAt: iso(-min(60)),
    createdAt: iso(-min(65)) });
  await verify({ instId: pharm.id, citizenId: amina, category: "identity", channel: "nfc",
    status: "approved", reason: "التحقق من الهوية عند صرف الوصفة", documentId: aminaId,
    expiresAt: iso(-min(20)), decidedAt: iso(-min(35)), stampedAt: iso(-min(30)),
    createdAt: iso(-min(35)) });
  await verify({ instId: cfpa.id, citizenId: amina, category: "certificate", channel: "manual",
    status: "expired", reason: "التحقق من شهادة التسجيل", documentId: aminaCert,
    expiresAt: iso(-min(2)), decidedAt: iso(-min(20)), createdAt: iso(-min(20)) });
  await verify({ instId: hosp.id, citizenId: khaled, category: "medical", channel: "qr",
    status: "rejected", reason: "بطاقة المواطن مجمّدة — رفض تلقائي",
    decidedAt: iso(-min(12)), createdAt: iso(-min(12)) });
  await verify({ instId: univ.id, citizenId: youssef, category: "identity", channel: "qr",
    status: "rejected", reason: "لا توجد وثيقة من هذا التصنيف لدى المواطن",
    decidedAt: iso(-min(35)), createdAt: iso(-min(35)) });

  console.log("… سجلات التحقق");
  await log(univ.id, "دهانة أسامة", "certificate", "فحص فوري: مسح رمز QR — جلسة 15 دقيقة", iso(-min(6)));
  await log(univ.id, "يوسف زروقي", "identity", "رفض: لا توجد وثيقة من هذا التصنيف", iso(-min(35)));
  await log(univ.id, "أمينة بوعلام", "certificate", "ختم: مصادق عليها", iso(-86400000 * 3));
  await log(hosp.id, "خالد بن يحيى", "medical", "رفض تلقائي: البطاقة مجمّدة", iso(-min(12)));
  await log(mairie.id, "دهانة أسامة", "identity", "فحص فوري: مسح رمز QR — جلسة 15 دقيقة", iso(-min(65)));
  await log(mairie.id, "دهانة أسامة", "identity", "ختم: مصادق عليها", iso(-min(60)));
  await log(pharm.id, "أمينة بوعلام", "identity", "ختم: مصادق عليها", iso(-min(30)));
  await log(clinic.id, "دهانة أسامة", "medical", "فحص فوري: تمرير البطاقة (NFC) — جلسة 15 دقيقة", iso(-min(3)));
  await log(insurance.id, "يوسف زروقي", "vehicle", "فحص فوري: مسح رمز QR — خصم رصيد عملية", iso(-min(11)));

  console.log("… المواعيد والطوابير الذكية");
  const slot = async (institutionId, service, d, time, capacity) => {
    const r = await q(
      `INSERT INTO slots (institution_id, service, day, time, capacity) VALUES ($1,$2,$3,$4,$5) RETURNING id`,
      [institutionId, service, d, time, capacity],
    );
    return r.rows[0].id;
  };
  const s1 = await slot(mairie.id, "شهادة السكنى", day(1), "08:30", 6);
  const s2 = await slot(mairie.id, "استخراج رخصة بناء", day(2), "09:00", 4);
  const s3 = await slot(hosp.id, "استشارة عامة", day(1), "10:00", 8);
  const s4 = await slot(hosp.id, "تحاليل مخبرية", day(1), "07:30", 10);
  const s5 = await slot(univ.id, "تسجيل إداري", day(2), "09:30", 12);
  const s6 = await slot(univ.id, "استخراج شهادة جامعية", day(3), "13:00", 3);
  const s7 = await slot(pharm.id, "استشارة صيدلانية", day(1), "11:00", 6);
  const s8 = await slot(clinic.id, "فحص عام", day(1), "16:00", 5);
  const s9 = await slot(cfpa.id, "تسجيل تكوين مهني", day(2), "08:00", 20);

  const book = async (slotId, citizenId, ticket, status = "booked") => {
    await q(
      `INSERT INTO appointments (slot_id, citizen_id, ticket, status) VALUES ($1,$2,$3,$4)`,
      [slotId, citizenId, ticket, status],
    );
  };
  await book(s1, osama, "D-001");
  await book(s3, osama, "C-001");
  await book(s8, osama, "F-001", "attended");
  await book(s7, osama, "E-001", "cancelled");
  await book(s3, amina, "C-002");
  await book(s3, youssef, "C-003");
  await book(s5, amina, "B-001");
  await book(s5, youssef, "B-002");
  await book(s6, amina, "B-003");
  await book(s6, youssef, "B-004");
  await book(s6, osama, "B-005");
  await book(s1, amina, "D-002");
  await book(s4, khaled, "C-004");
  await book(s9, amina, "I-001");
  await book(s2, youssef, "A-001");

  console.log("… الإشعارات");
  await notify(osama, "scan", "فُحصت وثيقتك: شهادة التسجيل الجامعي 2026",
    "جامعة باتنة 1 — مسح رمز QR. الوثيقة المطلوبة فقط هي التي ظهرت للموظف.");
  await notify(osama, "scan", "فُحصت وثيقتك: وصفة طبية - مضاد حيوي",
    "عيادة ابن سينا للطب العام — تمرير البطاقة (NFC).");
  await notify(osama, "stamp", "ختم توثيق جديد على بطاقة التعريف",
    "ختمت بلدية باتنة الوسطى وثيقتك: مصادق عليها.", true);
  await notify(osama, "appointment", "دورك يقترب — تذكرة C-001",
    "المستشفى الجامعي باتنة: موعدك غداً 10:00 ودورك الأول. احضر قبل 15 دقيقة.");
  await notify(osama, "warn", "وثائق تنتهي قريباً",
    "راجع وثائقك: شهادة التأمين ورخصة السياقة تنتهيان خلال أقل من 30 يوماً.");
  await notify(khaled, "warn", "رُفض طلب تحقق: البطاقة مجمّدة",
    "حاول المستشفى الجامعي باتنة فحص بطاقتك، فرفض النظام الطلب تلقائياً لأنك جمّدتها.");
  await notify(clinic.userId, "access", "عملية فحص فوري ناجحة",
    "تم الاطلاع على «وصفة طبية - مضاد حيوي» — الجلسة صالحة 15 دقيقة.", true);
  await notify(univ.userId, "scan", "عملية فحص فوري ناجحة",
    "تم الاطلاع على «شهادة التسجيل الجامعي 2026» — الجلسة صالحة 15 دقيقة.", true);
  await notify(pharm.userId, "info", "فاتورة الشهر",
    "باقة العيادات والمخابر والصيدليات: 4 900 د.ج. شكراً لاستعمالكم المنصة.");
  const admin = await q("SELECT id FROM users WHERE role='admin' LIMIT 1");
  await notify(admin.rows[0].id, "warn", "طلبان جديدان بانتظار المراجعة",
    "شركة دلتا للبناء والأشغال + مكتب الأستاذة سمية بن عمر للمحاماة.");
  await notify(admin.rows[0].id, "info", "إيرادات الشهر",
    "الاشتراكات: 27 600 د.ج من 4 مؤسسات خاصة نشطة + باقة مميزة لمشترك واحد.");

  console.log("✓ تمت تهيئة البيانات (كلمة المرور للجميع: daftari123)");
  console.log("  مواطن: 0555123456 | مؤسسة عمومية: 0330000001 | مؤسسة خاصة: 0411234567 | مدير: 0500000000");
  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
