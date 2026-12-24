"use client";

import { useCallback, useEffect, useState } from "react";
import { CalendarPlus, CheckCircle2, Lock, Users } from "lucide-react";
import { api } from "@/lib/client";
import { formatDate } from "@/lib/format";
import { Badge, Empty, ErrorNote, Field, PageHeader, Spinner } from "@/components/ui";
import { useToast } from "@/components/toast";

type Booking = {
  id: number;
  ticket: string;
  citizenName: string;
  status: "booked" | "cancelled" | "attended";
};

type Slot = {
  id: number;
  service: string;
  day: string;
  time: string;
  capacity: number;
  closed: boolean;
  remaining: number;
  bookings: Booking[];
};

const today = () => new Date().toISOString().slice(0, 10);

export default function InstitutionAppointments() {
  const toast = useToast();
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [error, setError] = useState("");
  const [service, setService] = useState("");
  const [day, setDay] = useState(today());
  const [time, setTime] = useState("08:00");
  const [capacity, setCapacity] = useState(6);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api<{ items: Slot[] }>("/api/slots?scope=mine")
      .then((d) => setSlots(d.items))
      .catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  async function publish(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await api("/api/slots", {
        method: "POST",
        body: { service: service.trim(), day, time, capacity: Number(capacity) },
      });
      toast.push("success", "نُشر الموعد، وظهر ضمن الأوقات المتاحة للمواطنين.");
      setService("");
      load();
    } catch (err) {
      toast.push("error", err instanceof Error ? err.message : "تعذّر النشر");
    } finally {
      setBusy(false);
    }
  }

  async function toggleClose(slot: Slot) {
    try {
      await api("/api/slots", { method: "PATCH", body: { id: slot.id, closed: !slot.closed } });
      toast.push("info", slot.closed ? "أُعيد فتح الموعد." : "أُغلق الموعد عن الحجز.");
      load();
    } catch (err) {
      toast.push("error", err instanceof Error ? err.message : "تعذّر التنفيذ");
    }
  }

  async function attend(booking: Booking) {
    try {
      await api(`/api/appointments/${booking.id}`, {
        method: "PATCH",
        body: { status: "attended" },
      });
      toast.push("success", `سُجّل حضور التذكرة ${booking.ticket}.`);
      load();
    } catch (err) {
      toast.push("error", err instanceof Error ? err.message : "تعذّر التسجيل");
    }
  }

  if (error) return <ErrorNote onRetry={load}>{error}</ErrorNote>;
  if (!slots) return <Spinner label="جارٍ تحميل المواعيد…" />;

  const sorted = [...slots].sort((a, b) =>
    a.day === b.day ? a.time.localeCompare(b.time) : a.day.localeCompare(b.day),
  );

  return (
    <div>
      <PageHeader
        eyebrow="المواعيد والطوابير"
        title="نشر الأوقات ومتابعة الحضور"
        description="انشر اليوم والساعة وعدد الأماكن لكل خدمة. يُغلق الموعد تلقائياً عند اكتمال الأماكن، ويمكنك تأكيد حضور كل مواطن."
      />

      <div className="grid gap-6 xl:grid-cols-[22rem_1fr]">
        {/* نشر موعد */}
        <section className="panel h-fit p-5 xl:sticky xl:top-6">
          <div className="flex items-center gap-2">
            <CalendarPlus size={17} style={{ color: "var(--seal)" }} />
            <p className="label-xs">نشر وقت متاح</p>
          </div>
          <h2 className="mt-1 text-2xl">موعد جديد</h2>

          <form onSubmit={publish} className="mt-4 space-y-4">
            <Field label="الخدمة" required>
              <input
                className="input"
                value={service}
                onChange={(e) => setService(e.target.value)}
                placeholder="شهادة السكنى"
                required
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="اليوم" required>
                <input
                  className="input tnum"
                  type="date"
                  min={today()}
                  value={day}
                  onChange={(e) => setDay(e.target.value)}
                  required
                />
              </Field>
              <Field label="الساعة" required>
                <input
                  className="input tnum"
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  required
                />
              </Field>
            </div>
            <Field label="عدد الأماكن" required>
              <input
                className="input tnum"
                type="number"
                min={1}
                max={200}
                value={capacity}
                onChange={(e) => setCapacity(Number(e.target.value))}
                required
              />
            </Field>
            <button className="btn btn-seal w-full" disabled={busy} type="submit">
              {busy ? "جارٍ النشر…" : "نشر الموعد"}
            </button>
          </form>
        </section>

        {/* المواعيد */}
        <div className="min-w-0">
          <div className="mb-3 flex items-center justify-between border-b border-line pb-3">
            <p className="label-xs">المواعيد المنشورة ({sorted.length})</p>
            <span className="text-xs text-muted">الحجز يتوقف تلقائياً عند اكتمال الأماكن</span>
          </div>

          {sorted.length === 0 ? (
            <div className="panel">
              <Empty
                icon={<CalendarPlus size={32} />}
                title="لا مواعيد منشورة بعد"
                hint="انشر أول وقت متاح ليظهر للمواطنين في صفحة الحجز."
              />
            </div>
          ) : (
            <div className="space-y-3">
              {sorted.map((s) => {
                const full = s.remaining <= 0;
                return (
                  <article key={s.id} className="panel p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-lg">{s.service}</h3>
                          <Badge tone={s.closed ? "danger" : full ? "warn" : "seal"}>
                            {s.closed
                              ? "مغلق"
                              : full
                                ? "اكتملت الأماكن"
                                : `${s.remaining} من ${s.capacity} أماكن`}
                          </Badge>
                        </div>
                        <p className="tnum mt-0.5 text-sm text-muted">
                          {formatDate(s.day)} · {s.time}
                        </p>
                      </div>

                      <div className="flex gap-2">
                        <button
                          className="btn btn-ghost btn-sm"
                          onClick={() => toggleClose(s)}
                        >
                          {s.closed ? "إعادة الفتح" : <><Lock size={14} /> إغلاق الحجز</>}
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 border-t border-line pt-3">
                      <p className="label-xs mb-2 flex items-center gap-1.5">
                        <Users size={13} /> المحجوزون ({s.bookings.length})
                      </p>
                      {s.bookings.length === 0 ? (
                        <p className="text-sm text-muted">لا حجوزات على هذا الموعد حتى الآن.</p>
                      ) : (
                        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                          {s.bookings.map((b) => (
                            <li
                              key={b.id}
                              className="flex items-center justify-between gap-2 border border-line px-2.5 py-2"
                            >
                              <span className="min-w-0">
                                <span className="tnum block text-sm font-bold" dir="ltr">
                                  {b.ticket}
                                </span>
                                <span className="block truncate text-xs text-muted">
                                  {b.citizenName}
                                </span>
                              </span>
                              {b.status === "attended" ? (
                                <Badge tone="seal">
                                  <CheckCircle2 size={11} /> حضر
                                </Badge>
                              ) : b.status === "cancelled" ? (
                                <Badge tone="danger">ملغى</Badge>
                              ) : (
                                <button
                                  className="btn btn-outline btn-sm"
                                  onClick={() => attend(b)}
                                >
                                  تأكيد الحضور
                                </button>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
