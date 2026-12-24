"use client";

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CalendarDays, MapPin, Search, Ticket, XCircle } from "lucide-react";
import { api } from "@/lib/client";
import { DISCLAIMER } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import { Badge, Empty, ErrorNote, PageHeader, Spinner } from "@/components/ui";
import { useToast } from "@/components/toast";

type Slot = {
  id: number;
  service: string;
  day: string;
  time: string;
  capacity: number;
  remaining: number;
};

type Institution = {
  id: number;
  name: string;
  type: string;
  kind: "private" | "public";
  wilaya: string;
  address: string | null;
  cover: string;
  slots: Slot[];
};

type Booking = {
  id: number;
  ticket: string;
  status: "booked" | "cancelled" | "attended";
  day: string;
  time: string;
  service: string;
  institutionName: string;
  position: number | null;
  peopleAhead: number | null;
  etaMinutes: number | null;
};

const coverFor = (type: string) => {
  if (type.includes("مستشفى") || type.includes("جامعة")) return "/images/inst-hospital.jpg";
  if (type.includes("بلدية") || type.includes("محكمة") || type.includes("مديرية"))
    return "/images/inst-municipality.jpg";
  if (type.includes("صيدلية") || type.includes("عيادة") || type.includes("مخبر"))
    return "/images/inst-pharmacy.jpg";
  return "/images/stamped-doc.jpg";
};

export default function AppointmentsPage() {
  const toast = useToast();
  const [institutions, setInstitutions] = useState<Institution[] | null>(null);
  const [bookings, setBookings] = useState<Booking[] | null>(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<number | null>(null);
  const [busySlot, setBusySlot] = useState<number | null>(null);

  const load = useCallback(() => {
    api<{ items: Institution[] }>("/api/slots")
      .then((d) => setInstitutions(d.items.map((i) => ({ ...i, cover: coverFor(i.type) }))))
      .catch((e) => setError(e.message));
    api<{ items: Booking[] }>("/api/appointments")
      .then((d) => setBookings(d.items))
      .catch(() => {});
  }, []);

  useEffect(load, [load]);

  async function book(slot: Slot, instName: string) {
    setBusySlot(slot.id);
    try {
      const res = await api<{ ticket: string }>("/api/appointments", {
        method: "POST",
        body: { slotId: slot.id },
      });
      toast.push(
        "success",
        `تم الحجز: تذكرة ${res.ticket} — ${instName}، ${formatDate(slot.day)} على ${slot.time}.`,
      );
      load();
    } catch (e) {
      toast.push("error", e instanceof Error ? e.message : "تعذّر الحجز");
    } finally {
      setBusySlot(null);
    }
  }

  async function cancel(id: number) {
    try {
      await api(`/api/appointments/${id}`, { method: "DELETE" });
      toast.push("info", "أُلغي الحجز، وعادت التذكرة إلى رصيد الموعد.");
      load();
    } catch (e) {
      toast.push("error", e instanceof Error ? e.message : "تعذّر الإلغاء");
    }
  }

  if (error) return <ErrorNote onRetry={load}>{error}</ErrorNote>;
  if (!institutions || !bookings) return <Spinner label="جارٍ تحميل المؤسسات والمواعيد…" />;

  const q = query.trim();
  const visible = institutions.filter(
    (i) =>
      (!q || i.name.includes(q) || i.type.includes(q) || i.wilaya.includes(q)) &&
      i.slots.length > 0,
  );
  const active = bookings.filter((b) => b.status !== "cancelled");

  return (
    <div>
      <PageHeader
        eyebrow="المواعيد والطوابير عن بُعد"
        title="احجز بلا انتظار"
        description="اختر المؤسسة والوقت المتاح، واحصل على رقم تذكرة وساعة حضور دقيقة. يُغلق الموعد تلقائياً عند اكتمال عدد الأماكن."
      />

      {/* المواعيد المحجوزة */}
      <section className="mb-8">
        <div className="mb-3 flex items-center justify-between border-b border-line pb-3">
          <p className="label-xs">مواعيدي ({active.length})</p>
          <span className="text-xs text-muted">أرقام التذاكر تُسلَّم عند الحضور</span>
        </div>

        {bookings.length === 0 ? (
          <div className="panel">
            <Empty
              icon={<CalendarDays size={32} />}
              title="لا مواعيد محجوزة بعد"
              hint="اختر مؤسسة معتمدة من القائمة أدناه واحجز وقتاً متاحاً."
            />
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <AnimatePresence initial={false}>
              {bookings.map((b) => (
                <motion.article
                  key={b.id}
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -24 }}
                  className="panel relative overflow-hidden p-4"
                  style={{ opacity: b.status === "cancelled" ? 0.62 : 1 }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="flex items-center gap-2">
                      <span
                        className="tnum rounded-sm px-2 py-1 text-sm font-bold text-white"
                        style={{ background: "var(--navy)" }}
                        dir="ltr"
                      >
                        {b.ticket}
                      </span>
                      <Badge
                        tone={b.status === "booked" ? "seal" : b.status === "attended" ? "neutral" : "danger"}
                      >
                        {b.status === "booked" ? "محجوز" : b.status === "attended" ? "حضر" : "ملغى"}
                      </Badge>
                    </span>
                    {b.status === "booked" && (
                      <button
                        className="btn btn-ghost btn-sm"
                        onClick={() => cancel(b.id)}
                        aria-label="إلغاء الحجز"
                      >
                        <XCircle size={15} /> إلغاء
                      </button>
                    )}
                  </div>

                  <h3 className="mt-3 text-lg leading-snug">{b.institutionName}</h3>
                  <p className="text-sm text-muted">{b.service}</p>

                  <div
                    className="mt-3 flex items-center justify-between border-t border-dashed pt-2.5 text-sm"
                    style={{ borderColor: "var(--rule)" }}
                  >
                    <span className="tnum font-semibold">{b.time}</span>
                    <span className="text-muted">{formatDate(b.day)}</span>
                  </div>

                  {b.status === "booked" && b.position !== null && (
                    <div
                      className="mt-3 flex items-center justify-between gap-2 rounded-sm px-2.5 py-2 text-xs"
                      style={{
                        background: b.position === 1 ? "var(--seal-soft)" : "var(--surface2)",
                        border: "1px solid var(--line)",
                      }}
                    >
                      <span className="font-semibold">
                        {b.position === 1 ? "دورك الآن — توجّه إلى الشبّاك" : `ترتيبك في الطابور: ${b.position}`}
                      </span>
                      <span className="tnum text-muted">
                        {b.position === 1
                          ? "لا أحد قبلك"
                          : `أمامك ${b.peopleAhead} · ~${b.etaMinutes} دقيقة`}
                      </span>
                    </div>
                  )}
                </motion.article>
              ))}
            </AnimatePresence>
          </div>
        )}
      </section>

      {/* تصفح المؤسسات */}
      <section>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3 border-b border-line pb-3">
          <div>
            <p className="label-xs">المؤسسات المعتمدة</p>
            <h2 className="mt-1 text-2xl">الأوقات المتاحة</h2>
          </div>
          <div className="relative w-full sm:w-72">
            <Search
              size={15}
              className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted"
            />
            <input
              className="input pr-9"
              placeholder="ابحث باسم المؤسسة أو الولاية…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>

        {visible.length === 0 ? (
          <div className="panel">
            <Empty
              icon={<CalendarDays size={32} />}
              title="لا مؤسسات مطابقة بأوقات متاحة"
              hint="جرّب بحثاً آخر أو أعد الزيارة لاحقاً عند نشر أوقات جديدة."
            />
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {visible.map((inst) => {
              const open = openId === inst.id;
              return (
                <article key={inst.id} className="panel overflow-hidden">
                  <div className="relative h-28 overflow-hidden">
                    <img
                      src={inst.cover}
                      alt=""
                      className="h-full w-full object-cover"
                      style={{ objectPosition: "50% 55%" }}
                    />
                    <div
                      className="absolute inset-0"
                      style={{
                        background:
                          "linear-gradient(to top, rgba(7,26,51,0.88) 0%, rgba(7,26,51,0.15) 100%)",
                      }}
                    />
                    <div className="absolute inset-x-3 bottom-2">
                      <span
                        className="badge"
                        style={{
                          background: inst.kind === "public" ? "var(--seal)" : "rgba(255,255,255,0.16)",
                          color: "#fff",
                        }}
                      >
                        {inst.kind === "public" ? "مؤسسة عمومية" : "مؤسسة خاصة"}
                      </span>
                      <h3 className="mt-1 truncate text-lg text-white">{inst.name}</h3>
                    </div>
                  </div>

                  <div className="p-4">
                    <p className="flex items-center gap-1.5 text-xs text-muted">
                      <MapPin size={13} /> {inst.wilaya}
                      {inst.address ? ` · ${inst.address}` : ""}
                    </p>

                    <div className="mt-3 flex items-center justify-between">
                      <span className="label-xs">{inst.type}</span>
                      <span className="tnum text-xs font-bold text-seal">
                        {inst.slots.length} موعد متاح
                      </span>
                    </div>

                    {!open ? (
                      <button
                        className="btn btn-outline mt-3 w-full"
                        onClick={() => setOpenId(inst.id)}
                      >
                        عرض الأوقات المتاحة
                      </button>
                    ) : (
                      <motion.ul
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        className="mt-3 max-h-56 space-y-1.5 overflow-y-auto"
                      >
                        {inst.slots.map((s) => (
                          <li
                            key={s.id}
                            className="flex items-center justify-between gap-2 border border-line px-2.5 py-2"
                          >
                            <span className="min-w-0">
                              <span className="block truncate text-xs font-semibold">{s.service}</span>
                              <span className="tnum block text-xs text-muted" dir="ltr">
                                {s.day} · {s.time}
                              </span>
                            </span>
                            <span className="flex shrink-0 items-center gap-2">
                              <span
                                className="tnum text-[0.7rem] font-bold"
                                style={{
                                  color: s.remaining <= 1 ? "var(--warn)" : "var(--seal)",
                                }}
                              >
                                {s.remaining} أماكن
                              </span>
                              <button
                                className="btn btn-seal btn-sm"
                                disabled={s.remaining <= 0 || busySlot === s.id}
                                onClick={() => book(s, inst.name)}
                              >
                                {busySlot === s.id ? "…" : "احجز"}
                              </button>
                            </span>
                          </li>
                        ))}
                        <li>
                          <button
                            className="btn btn-ghost btn-sm w-full"
                            onClick={() => setOpenId(null)}
                          >
                            إغلاق الأوقات
                          </button>
                        </li>
                      </motion.ul>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <div className="mt-8 flex flex-wrap items-center gap-2 border-t border-line pt-4 text-xs text-muted">
        <Ticket size={14} /> احضر قبل 15 دقيقة من الموعد مع رقم التذكرة.
      </div>
      <p className="mt-2 text-xs leading-relaxed text-muted">{DISCLAIMER}</p>
    </div>
  );
}
