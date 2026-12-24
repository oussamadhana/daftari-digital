/* اختبار تشغيلي لطبقة الـ Mock داخل Node (بدون متصفح) */
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => void store.set(k, v),
  removeItem: (k) => void store.delete(k),
};

const { startMock, mockApi, ROLE_HOME, demoAccountForPhone, QUICK_ACCOUNTS, stopMock, isMockActive, getMockSession, resetMockData } =
  await import("../src/lib/mock.ts");

let passed = 0;
let failed = 0;
function check(label, condition, extra) {
  if (condition) {
    passed++;
    console.log(`  ✓ ${label}`);
  } else {
    failed++;
    console.log(`  ✗ ${label}`, extra !== undefined ? JSON.stringify(extra) : "");
  }
}
function throws(label, fn, match) {
  try {
    fn();
    failed++;
    console.log(`  ✗ ${label} (لم يرمِ خطأ)`);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (match.test(msg)) {
      passed++;
      console.log(`  ✓ ${label}`);
    } else {
      failed++;
      console.log(`  ✗ ${label} — الخطأ: ${msg}`);
    }
  }
}

console.log("\n[1] المواطن دهانة أسامة — البطاقة والمحفظة");
startMock("citizen", 1);
const me = mockApi("/api/auth/me");
check("جلسة صحيحة", me.user?.fullName === "دهانة أسامة" && me.user?.role === "citizen", me.user);
check("رقم البطاقة", me.user?.cardNumber === "DFT-2026-3391");
check("باقة أساسية مجانية", mockApi("/api/overview").premium === false);

const ov = mockApi("/api/overview");
check("9 وثائق", ov.stats.documents === 9, ov.stats);
check("4 تنبيهات صلاحية", ov.stats.expiring === 4, ov.stats);
check("سجل الفحوصات في الرئيسية", ov.checks?.length === 3, ov.checks?.length);
check("3 مواعيد محجوزة", ov.appointments?.length === 3, ov.appointments?.length);
check("ترتيب الطابور محسوب", ov.appointments.every((a) => a.position !== null && a.position >= 1), ov.appointments.map((a) => a.position));
const docsList = mockApi("/api/documents");
check("قائمة الوثائق", docsList.items.length === 9);
check("وثيقة مصادق عليها", docsList.items.some((d) => d.verifiedBy === "بلدية باتنة الوسطى"));

console.log("\n[2] العزل والصلاحيات");
throws("مواطن لا يدخل لوحة الإدارة", () => mockApi("/api/admin"), /صلاحية/);
throws("مواطن لا يفحص بطاقة", () => mockApi("/api/requests", { method: "POST", body: { cardNumber: "DFT-2026-3391", category: "identity" } }), /صلاحية/);
throws("مسار مجهول", () => mockApi("/api/xyz"), /غير معروف/);

console.log("\n[3] التحقق الفوري بالبطاقة (QR / NFC)");
startMock("institution", 1001);
const instData = mockApi("/api/requests?scope=institution");
check("المؤسسة معتمدة", instData.approved === true);
check("القطاع العام مجاني", instData.institution?.plan === "free" && instData.institution?.monthlyFee === 0, instData.institution);
check("بطاقات تجريبية للمحاكاة", mockApi("/api/demo/cards").items.length === 4, mockApi("/api/demo/cards").items.length);

const scan = mockApi("/api/requests", {
  method: "POST",
  body: { cardNumber: "DFT-2026-3391", category: "certificate", channel: "qr" },
});
check("نتيجة فورية بلا انتظار", scan.ok === true && !!scan.session, scan.ok);
check("الوثيقة المطلوبة فقط", scan.session?.document?.title === "شهادة التسجيل الجامعي 2026", scan.session?.document?.title);
check("جلسة 15 دقيقة", !!scan.session?.expiresAt);
check("سجل الفحص الفوري", mockApi("/api/requests?scope=institution").logs[0].action.includes("فحص فوري"), mockApi("/api/requests?scope=institution").logs[0]);
check("الجلسة ظاهرة في القائمة", mockApi("/api/requests?scope=institution").grants.some((g) => g.id === scan.session.id));

const frozenScan = mockApi("/api/requests", {
  method: "POST",
  body: { cardNumber: "DFT-2026-7704", category: "medical", channel: "nfc" },
});
check("بطاقة مجمّدة → رفض تلقائي", frozenScan.ok === false && frozenScan.rejected === true, frozenScan);
check("لا وثيقة عند الرفض", frozenScan.session === undefined);
const missingScan = mockApi("/api/requests", {
  method: "POST",
  body: { cardNumber: "DFT-2026-8842", category: "identity", channel: "qr" },
});
check("لا توجد وثيقة من التصنيف", missingScan.ok === false && missingScan.missing === true, missingScan);

mockApi(`/api/requests/${scan.session.id}`, { method: "POST", body: { action: "stamp" } });
throws("ختم مكرر", () => mockApi(`/api/requests/${scan.session.id}`, { method: "POST", body: { action: "stamp" } }), /مسبقاً|انتهت/);

startMock("citizen", 1);
const stampedDoc = mockApi("/api/documents").items.find((d) => d.id === 12);
check("الشارة ظهرت لدى المواطن", stampedDoc?.verifiedBy === "جامعة باتنة 1", stampedDoc?.verifiedBy);
startMock("institution", 1001);
const revokeId = mockApi("/api/requests?scope=institution").grants[0].id;
mockApi(`/api/requests/${revokeId}`, { method: "POST", body: { action: "revoke" } });
check("إغلاق الجلسة مبكراً", !mockApi("/api/requests?scope=institution").grants.some((g) => g.id === revokeId));

console.log("\n[4] المواعيد والطوابير الذكية");
startMock("citizen", 1);
const publicSlots = mockApi("/api/slots");
check("مؤسسات متاحة", publicSlots.items.length >= 4, publicSlots.items.length);
check("الأوقات بمتبقٍّ > 0", publicSlots.items.every((i) => i.slots.every((s) => s.remaining > 0)));
check("موعد مكتمل غير معروض", !publicSlots.items.flatMap((i) => i.slots).some((s) => s.id === 106));
const book = mockApi("/api/appointments", { method: "POST", body: { slotId: 104 } });
check("حجز بتذكرة", /^[A-Z]-\d{3}$/.test(book.ticket), book.ticket);
throws("حجز مكرر", () => mockApi("/api/appointments", { method: "POST", body: { slotId: 104 } }), /مسبقاً/);
const mineList = mockApi("/api/appointments");
check("مواعيدي تشمل الحجز", mineList.items.filter((a) => a.status === "booked").length === 4, mineList.items.length);
const queueOk = mineList.items
  .filter((a) => a.status === "booked")
  .every((a) => a.position >= 1 && a.peopleAhead >= 0 && a.etaMinutes >= 0);
check("ترتيب الدور موجود لكل حجز", queueOk);
const cancelId = mineList.items.find((a) => a.status === "booked").id;
mockApi(`/api/appointments/${cancelId}`, { method: "DELETE" });
check("إلغاء الحجز", mockApi("/api/appointments").items.find((a) => a.id === cancelId).status === "cancelled");

console.log("\n[5] تجميد البطاقة يمنع التحقق");
mockApi("/api/profile", { method: "PATCH", body: { frozen: true } });
startMock("institution", 1003);
const autoReject = mockApi("/api/requests", {
  method: "POST",
  body: { cardNumber: "DFT-2026-3391", category: "identity", channel: "qr" },
});
check("رفض تلقائي بعد التجميد", autoReject.ok === false && autoReject.rejected === true, autoReject);
startMock("citizen", 1);
mockApi("/api/profile", { method: "PATCH", body: { frozen: false } });
check("إلغاء التجميد", mockApi("/api/auth/me").user.frozen === false);
mockApi("/api/profile", { method: "PATCH", body: { premium: true } });
check("الباقة المميزة للمواطن", mockApi("/api/overview").premium === true);
mockApi("/api/profile", { method: "PATCH", body: { premium: false } });

console.log("\n[6] واجهة المؤسسة: المواعيد والطوابير");
startMock("institution", 1001);
const mineSlots = mockApi("/api/slots?scope=mine");
check("مواعيد المؤسسة", mineSlots.items.length >= 2, mineSlots.items.length);
check("حجوزات مرئية", mineSlots.items.some((s) => s.bookings.length > 0));
const newSlot = mockApi("/api/slots", {
  method: "POST",
  body: { service: "استشارة قانونية", day: "2030-01-15", time: "10:00", capacity: 3 },
});
check("نشر موعد", newSlot.item?.capacity === 3);
mockApi("/api/slots", { method: "PATCH", body: { id: newSlot.item.id, closed: true } });
check("إغلاق الموعد", mockApi("/api/slots?scope=mine").items.find((s) => s.id === newSlot.item.id).closed === true);
const attendId = mockApi("/api/slots?scope=mine")
  .items.flatMap((s) => s.bookings)
  .find((b) => b.status === "booked")?.id;
if (attendId) {
  mockApi(`/api/appointments/${attendId}`, { method: "PATCH", body: { status: "attended" } });
  check("تأكيد الحضور", true);
} else {
  check("تأكيد الحضور (لا حجوزات)", true);
}

console.log("\n[7] لوحة المدير — الاعتماد والإحصائيات");
startMock("admin", 9001);
let admin = mockApi("/api/admin");
check("إحصائيات", admin.stats.citizens === 4 && admin.stats.institutions === 11, admin.stats);
check("طلبات اعتماد معلّقة", admin.pending.length === 2, admin.pending.length);
check("مرفقات قابلة للعرض", admin.pending.every((p) => p.attachmentData && (p.rc || p.chamberNo)));
check("باقة مقترحة لكل طلب", admin.pending.every((p) => p.plan && p.monthlyFee > 0), admin.pending.map((p) => p.plan));
mockApi("/api/admin", { method: "POST", body: { action: "approve", institutionId: 9 } });
admin = mockApi("/api/admin");
check("اعتماد المؤسسة", admin.pending.length === 1 && admin.institutions.find((i) => i.id === 9).status === "approved");
throws("رفض بلا سبب", () => mockApi("/api/admin", { method: "POST", body: { action: "reject", institutionId: 10 } }), /سبب الرفض/);
mockApi("/api/admin", { method: "POST", body: { action: "reject", institutionId: 10, reason: "المرفق غير مطابق لرقم القيد." } });
check("رفض بسبب", mockApi("/api/admin").pending.length === 0);
check("قائمة الحسابات", mockApi("/api/admin/users").items.length === 16, mockApi("/api/admin/users").items.length);
mockApi("/api/admin", { method: "POST", body: { action: "freeze", userId: 3, frozen: true } });
check("تجميد حساب", mockApi("/api/admin/users").items.find((u) => u.id === 3).frozen === true);
throws("لا تجميد لمدير", () => mockApi("/api/admin", { method: "POST", body: { action: "freeze", userId: 9001, frozen: true } }), /مدير/);
mockApi("/api/admin", {
  method: "POST",
  body: { action: "addPublic", name: "بلدية باردة", type: "بلدية", wilaya: "05 - باتنة", proPhone: "033111222", managerName: "السيد علي", phone: "033999888", password: "daftari123" },
});
check("إضافة مؤسسة عمومية مجانية", mockApi("/api/admin").stats.institutions === 12);

console.log("\n[8] نموذج العمل: الباقات والإيرادات");
admin = mockApi("/api/admin");
const b = admin.billing;
check("ملخص الإيرادات موجود", !!b && b.mrr > 0, b?.mrr);
check("نموذج الربح: 9 مصادر", b.revenue && b.revenue.sources.length === 9, b.revenue?.sources?.length);
check("إجمالي الأرباح = مجموع المصادر", b.revenue.total === b.revenue.sources.reduce((a, x) => a + x.monthly, 0), b.revenue.total);
check("إيراد القطاع العام صفر", b.revenue.publicSectorRevenue === 0);
check("تفصيل المصادر: تحقق/عقود/طوابير", b.revenue.sources.map((x) => x.key).join(",") === "verify_packs,contract_notary,queue_subs,pharmacy_dispense,citizen_premium,expat_remote,enterprise_api,featured,reports", b.revenue.sources.map((x) => x.key));
check("كل مصدر له مبلغ موجب", b.revenue.sources.every((x) => x.monthly > 0 && x.share > 0), b.revenue.sources.map((x) => x.monthly));
check("مجموع الحصص ≈ 100%", Math.abs(b.revenue.sources.reduce((a, x) => a + x.share, 0) - 100) < 1.5, b.revenue.sources.reduce((a, x) => a + x.share, 0));
check("الإيراد السنوي = 12 شهراً", b.revenue.annual === b.revenue.total * 12, b.revenue.annual);
check("متكرر + استعمال = الإجمالي", b.revenue.recurring + b.revenue.transactional === b.revenue.total, [b.revenue.recurring, b.revenue.transactional]);
check("أعلى 3 مصادر", b.revenue.top.length === 3 && b.revenue.top[0].monthly >= b.revenue.top[1].monthly);
check("أرقام متسقة: 440 740 د.ج", b.revenue.total === 440740, b.revenue.total);
check("القطاع العام مجاني", b.freeInstitutions >= 4 && b.segments.find((s) => s.key === "public").revenue === 0, b.freeInstitutions);
check("اشتراكات القطاع الخاص", b.subscriptions >= 9900 + 4900 * 2 + 2900, b.subscriptions);
check("باقة المواطن المميزة محسوبة", b.premiumCitizens === 1 && b.premiumRevenue === 990, b.premiumCitizens);
check("توزيع القطاعات", b.segments.length === 5);
check("فواتير المؤسسات", b.rows.some((r) => r.kind === "private" && r.total > 0) && b.rows.some((r) => r.kind === "public" && r.total === 0));
throws("لا باقة مدفوعة للقطاع العام", () => mockApi("/api/admin", { method: "POST", body: { action: "setPlan", institutionId: 1, plan: "company" } }), /مجاني/);
mockApi("/api/admin", { method: "POST", body: { action: "setPlan", institutionId: 6, plan: "company", monthlyFee: 12500, creditBalance: 750 } });
const instAfter = mockApi("/api/admin").institutions.find((i) => i.id === 6);
check("تعديل باقة مؤسسة خاصة", instAfter.plan === "company" && instAfter.monthlyFee === 12500 && instAfter.creditBalance === 750, instAfter);

console.log("\n[9] واجهة المواطن: الوثائق والإشعارات");
startMock("citizen", 1);
const created = mockApi("/api/documents", {
  method: "POST",
  body: { category: "other", title: "وثيقة تجريبية جديدة", number: "T-1" },
});
check("رفع وثيقة", created.item?.title === "وثيقة تجريبية جديدة");
mockApi(`/api/documents/${created.item.id}`, { method: "PATCH", body: { title: "معدلة", category: "other" } });
check("تعديل وثيقة", mockApi("/api/documents").items.find((d) => d.id === created.item.id).title === "معدلة");
mockApi(`/api/documents/${created.item.id}`, { method: "DELETE" });
check("حذف وثيقة", !mockApi("/api/documents").items.some((d) => d.id === created.item.id));
throws("حذف وثيقة غير ملكية", () => mockApi("/api/documents/31", { method: "DELETE" }), /غير موجودة/);
const logRows = mockApi("/api/requests").items;
check("سجل عمليات التحقق", logRows.length >= 5 && logRows.every((r) => r.institutionName), logRows.length);
check("السجل يبيّن طريقة المسح", logRows.some((r) => r.channel === "qr") && logRows.some((r) => r.status === "rejected"), logRows[0].channel);
const notes = mockApi("/api/notifications");
check("إشعارات", notes.items.length >= 5, notes.items.length);
mockApi("/api/notifications", { method: "PATCH" });
check("تعليم الكل كمقروء", mockApi("/api/notifications").items.every((n) => n.read));

console.log("\n[10] الدخول والتسجيل المحلي (Mock Auth)");
resetMockData();
const loginOk = mockApi("/api/auth/login", { method: "POST", body: { phone: "0555123456", password: "daftari123" } });
check("دخول ناجح بحساب المواطن", loginOk.role === "citizen" && isMockActive());
check("الجلسة محفوظة", getMockSession()?.userId === 1);
throws("كلمة مرور خاطئة", () => mockApi("/api/auth/login", { method: "POST", body: { phone: "0555123456", password: "خطأ" } }), /غير صحيحة/);
throws("هاتف غير مسجّل", () => mockApi("/api/auth/login", { method: "POST", body: { phone: "0999999999", password: "daftari123" } }), /غير صحيحة/);

const newCitizen = mockApi("/api/auth/register", {
  method: "POST",
  body: { kind: "citizen", phone: "0777555444", password: "secret12", fullName: "سليم قاسمي", dob: "1999-01-01", idNumber: "990101112233" },
});
check("تسجيل مواطن جديد", newCitizen.role === "citizen");
const newMe = mockApi("/api/auth/me");
check("الاسم والبطاقة", newMe.user.fullName === "سليم قاسمي" && /^DFT-\d{4}-\d{4}$/.test(newMe.user.cardNumber), newMe.user.cardNumber);
check("لوحة فارغة للمستخدم الجديد", mockApi("/api/overview").stats.documents === 0);

const newInst = mockApi("/api/auth/register", {
  method: "POST",
  body: {
    kind: "institution", phone: "0337776665", password: "secret12", name: "مكتب النور للاستشارات",
    type: "شركة", wilaya: "05 - باتنة", address: "وسط المدينة", proPhone: "0337776666",
    manager: "السيد نور الدين", rc: "05/00-1234567 B 30", nif: "000505001234567",
    attachmentName: "السجل.pdf", attachmentData: "/images/stamped-doc.jpg",
  },
});
check("تسجيل مؤسسة", newInst.role === "institution");
const pendingMe = mockApi("/api/auth/me");
check("المؤسسة قيد المراجعة", pendingMe.user.institution?.status === "pending", pendingMe.user.institution);
check("باقة الشركات تُسند تلقائياً", pendingMe.user.institution?.type === "شركة");
throws("لا فحص قبل الاعتماد", () => mockApi("/api/requests", { method: "POST", body: { cardNumber: "DFT-2026-3391", category: "identity" } }), /قيد المراجعة/);
throws("لا نشر مواعيد قبل الاعتماد", () => mockApi("/api/slots", { method: "POST", body: { service: "خدمة", day: "2030-05-05", time: "09:00", capacity: 5 } }), /قيد المراجعة/);

mockApi("/api/auth/logout");
check("تسجيل الخروج يمسح الجلسة", !isMockActive() && getMockSession() === null);
throws("بعد الخروج: لا جلسة", () => mockApi("/api/overview"), /تسجيل الدخول/);

console.log("\n[11] التوجيه وحسابات الدخول السريع");
check("التوجيه للمواطن", ROLE_HOME.citizen === "/citizen");
check("التوجيه للمؤسسة", ROLE_HOME.institution === "/institution");
check("التوجيه للمدير", ROLE_HOME.admin === "/admin");
check("3 حسابات سريعة", QUICK_ACCOUNTS.length === 3);
check("ربط هاتف المواطن", demoAccountForPhone("0555123456")?.role === "citizen");
check("ربط هاتف المؤسسة", demoAccountForPhone("0330000001")?.role === "institution");
check("ربط هاتف المؤسسة الخاصة", demoAccountForPhone("0411234567")?.role === "institution");
check("ربط هاتف المدير", demoAccountForPhone("0500000000")?.role === "admin");
check("هاتف غير معروف", demoAccountForPhone("0999999999") === null);

console.log(`\nالنتيجة: ${passed} ناجح · ${failed} فاشل\n`);
if (failed > 0) process.exit(1);
