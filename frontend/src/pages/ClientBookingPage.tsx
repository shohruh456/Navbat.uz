import {
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  Phone,
  Scissors,
  Sparkles,
  User,
} from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  api,
  BookingItem,
  Business,
  ServiceItem,
  StaffMember,
} from '../api/client';
import { Navbar } from '../components/Navbar';
import { useI18n } from '../i18n/translations';

function getTashkentDate(offsetDays = 0): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tashkent',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const date = new Date(`${values.year}-${values.month}-${values.day}T12:00:00`);
  date.setDate(date.getDate() + offsetDays);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function ClientBookingPage() {
  const { slug = 'ustoz-barber' } = useParams();
  const { t } = useI18n();

  const [business, setBusiness] = useState<Business | null>(null);
  const [businessLoading, setBusinessLoading] = useState(true);
  const [businessError, setBusinessError] = useState<string | null>(null);
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [selectedStaffId, setSelectedStaffId] = useState<number | null>(null);
  const [selectedServiceId, setSelectedServiceId] = useState<number | null>(null);
  const [date, setDate] = useState<string>(() => getTashkentDate());
  const [slots, setSlots] = useState<string[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(false);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('+998');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<BookingItem | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setError(null);
    setBusiness(null);
    setStaffList([]);
    setServices([]);
    setSelectedStaffId(null);
    setSelectedServiceId(null);
    setSelectedSlot(null);
    setBusinessError(null);
    setBusinessLoading(true);
    api
      .get<{ business: Business; staff: StaffMember[]; services: ServiceItem[] }>(
        `/businesses/${slug}`,
        { signal: controller.signal },
      )
      .then((res) => {
        setBusiness(res.data.business);
        setStaffList(res.data.staff);
        setServices(res.data.services);
        setSelectedStaffId(res.data.staff[0]?.id ?? null);
        setSelectedServiceId(res.data.services[0]?.id ?? null);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        const status = (err as { response?: { status?: number } })?.response?.status;
        setBusinessError(
          status === 404 ? t.businessNotFound : t.businessLoadFailed,
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setBusinessLoading(false);
      });
    return () => controller.abort();
  }, [slug, t.businessNotFound]);

  const fetchSlots = async (staffId: number, targetDate: string, serviceId: number) => {
    setLoadingSlots(true);
    setSelectedSlot(null);
    setError(null);
    try {
      const res = await api.get<string[]>(`/staff/${staffId}/slots`, {
        params: { date: targetDate, serviceId },
      });
      setSlots(res.data);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string | string[] } } })
        ?.response?.data?.message;
      setError(Array.isArray(msg) ? msg.join(', ') : (msg ?? 'Could not load slots'));
      setSlots([]);
    } finally {
      setLoadingSlots(false);
    }
  };

  useEffect(() => {
    if (selectedStaffId && selectedServiceId && date) {
      void fetchSlots(selectedStaffId, date, selectedServiceId);
    } else {
      setSlots([]);
    }
  }, [selectedStaffId, selectedServiceId, date]);

  const handleBook = async (e: FormEvent) => {
    e.preventDefault();
    if (!business || !selectedStaffId || !selectedServiceId || !selectedSlot) return;

    setSubmitting(true);
    setError(null);
    try {
      const res = await api.post<BookingItem>('/bookings', {
        businessId: business.id,
        staffId: selectedStaffId,
        serviceId: selectedServiceId,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        bookingDate: date,
        startTime: selectedSlot,
      });
      setConfirmedBooking(res.data);
      setCustomerName('');
      setCustomerPhone('+998');
      await fetchSlots(selectedStaffId, date, selectedServiceId);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string | string[] } } })
        ?.response?.data?.message;
      setError(Array.isArray(msg) ? msg.join(', ') : (msg ?? 'Booking failed'));
    } finally {
      setSubmitting(false);
    }
  };

  const selectedService = services.find((s) => s.id === selectedServiceId);
  const selectedStaff = staffList.find((s) => s.id === selectedStaffId);

  return (
    <div className="navbat-booking min-h-screen pb-16">
      <Navbar />

      <main className="navbat-enter mx-auto mt-6 max-w-5xl px-4">
        {/* Hero Business Banner */}
        <header className="relative mb-6 overflow-hidden rounded-3xl bg-slate-950 p-6 text-white shadow-xl shadow-slate-900/10 sm:p-8">
          <div className="relative flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold text-white">
                <Sparkles className="h-3.5 w-3.5" /> {t.heroBadge}
              </span>
              <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
                {business?.name ?? (businessLoading ? t.profileLoading : 'Navbat')}
              </h1>
              {business && (
                <div className="mt-3 flex flex-wrap gap-4 text-sm text-slate-300">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 text-slate-300" />
                    {business.address}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Phone className="h-4 w-4 text-slate-300" />
                    {business.phone}
                  </span>
                </div>
              )}
            </div>

            <div className="flex max-w-md flex-wrap justify-end gap-2">
              {[
                ['ustoz-barber', t.businessBarber],
                ['marvarid-salon', t.businessBeauty],
                ['nur-dental', t.businessDental],
                ['shifo-massage', t.businessMassage],
              ].map(([businessSlug, label]) => (
                <Link
                  key={businessSlug}
                  to={`/book/${businessSlug}`}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    slug === businessSlug
                      ? 'bg-white text-slate-950 shadow-md'
                      : 'bg-white/10 text-slate-300 hover:bg-white/20'
                  }`}
                >
                  {label}
                </Link>
              ))}
            </div>
          </div>
        </header>

        {businessLoading ? (
          <div
            className="grid gap-6 lg:grid-cols-3"
            role="status"
            aria-live="polite"
            aria-label={t.profileLoading}
          >
            <section className="space-y-6 lg:col-span-2">
              <div className="navbat-skeleton h-40 rounded-2xl" />
              <div className="navbat-skeleton h-48 rounded-2xl" />
              <div className="navbat-skeleton h-56 rounded-2xl" />
            </section>
            <div className="navbat-skeleton h-96 rounded-2xl" />
          </div>
        ) : businessError || !business ? (
          <section
            role="alert"
            className="rounded-2xl border border-slate-300 bg-white p-6 text-center shadow-sm sm:p-10"
          >
            <h2 className="text-lg font-bold text-slate-950">
              {businessError ?? t.businessLoadFailed}
            </h2>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-600">
              {t.businessPickerPrompt}
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {[
                ['ustoz-barber', t.businessBarber],
                ['marvarid-salon', t.businessBeauty],
                ['nur-dental', t.businessDental],
                ['shifo-massage', t.businessMassage],
              ].map(([businessSlug, label]) => (
                <Link
                  key={businessSlug}
                  to={`/book/${businessSlug}`}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-900 transition hover:bg-slate-100"
                >
                  {label}
                </Link>
              ))}
            </div>
          </section>
        ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            {/* Step 1: Select Staff */}
            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
              <h2 className="mb-3.5 flex items-center gap-2 text-base font-bold text-slate-900">
                <User className="h-4 w-4 text-slate-800" /> {t.step1Master}
              </h2>
              <div className="grid gap-3 sm:grid-cols-3">
                {staffList.map((member) => {
                  const active = member.id === selectedStaffId;
                  return (
                    <button
                      key={member.id}
                      type="button"
                      onClick={() => setSelectedStaffId(member.id)}
                      className={`flex flex-col items-start rounded-2xl border p-3.5 text-left transition-all ${
                        active
                          ? 'border-slate-950 bg-slate-100 shadow-sm ring-2 ring-slate-900/10'
                          : 'border-slate-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-sm'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        {member.avatarUrl ? (
                          <img
                            src={member.avatarUrl}
                            alt={member.name}
                            className={`h-10 w-10 rounded-full bg-slate-100 ring-2 ${
                              active ? 'ring-slate-900' : 'ring-slate-200'
                            }`}
                          />
                        ) : (
                          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">
                            {member.name[0]}
                          </div>
                        )}
                        <div>
                          <div className="text-sm font-bold text-slate-900">
                            {member.name}
                          </div>
                          <div className="text-xs text-slate-500">
                            {member.specialty}
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Step 2: Select Service */}
            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
              <h2 className="mb-3.5 flex items-center gap-2 text-base font-bold text-slate-900">
                <Scissors className="h-4 w-4 text-slate-800" /> {t.step2Service}
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {services.map((svc) => {
                  const active = svc.id === selectedServiceId;
                  return (
                    <button
                      key={svc.id}
                      type="button"
                      onClick={() => setSelectedServiceId(svc.id)}
                      className={`flex items-center justify-between gap-2 rounded-2xl border p-4 text-left transition-all ${
                        active
                          ? 'border-slate-950 bg-slate-100 shadow-sm ring-2 ring-slate-900/10'
                          : 'border-slate-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-sm'
                      }`}
                    >
                      <div>
                        <div className="text-sm font-bold text-slate-900">
                          {svc.title}
                        </div>
                        <div className="mt-1 flex items-center gap-1 text-xs font-medium text-slate-500">
                          <Clock className="h-3.5 w-3.5 text-slate-400" /> {svc.durationMinutes} {t.min}
                        </div>
                      </div>
                      <div className="shrink-0 rounded-xl bg-slate-900 px-2.5 py-1 text-xs font-bold text-white">
                        {svc.priceUzs.toLocaleString()} {t.currency}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Step 3: Date & Slots */}
            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                  <Calendar className="h-4 w-4 text-slate-800" /> {t.step3DateTime}
                </h2>
                <input
                  type="date"
                  value={date}
                  min={getTashkentDate()}
                  max={getTashkentDate(90)}
                  onChange={(e) => setDate(e.target.value)}
                  aria-label={t.step3DateTime}
                  className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-1.5 text-sm font-semibold text-slate-800 focus:border-orange-500 focus:bg-white focus:outline-none"
                />
              </div>

              {loadingSlots ? (
                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5" aria-label={t.loadingSlots}>
                  {Array.from({ length: 10 }).map((_, index) => (
                    <div key={index} className="navbat-skeleton h-10 rounded-xl" />
                  ))}
                </div>
              ) : slots.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center text-sm text-slate-500">
                  {t.noSlots}
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5">
                  {slots.map((slot) => {
                    const active = slot === selectedSlot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setSelectedSlot(slot)}
                        className={`rounded-xl border py-2.5 text-sm font-bold transition-all ${
                          active
                            ? 'scale-[1.02] border-slate-950 bg-slate-950 text-white shadow-md'
                            : 'border-slate-200 bg-white text-slate-800 hover:border-slate-500 hover:bg-slate-100'
                        }`}
                      >
                        {slot}
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* Step 4: Summary & Customer Details */}
          <aside>
            <form
              onSubmit={handleBook}
              className="sticky top-20 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-md shadow-slate-900/5"
            >
              <h2 className="text-base font-bold text-slate-900">
                {t.step4Confirm}
              </h2>
              <div className="mt-3.5 space-y-2.5 rounded-2xl bg-slate-900 p-4 text-xs text-slate-300">
                <div className="flex justify-between gap-2">
                  <span>{t.masterLabel}</span>
                  <span className="font-semibold text-white">
                    {selectedStaff?.name ?? '—'}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>{t.serviceLabel}</span>
                  <span className="text-right font-semibold text-white">
                    {selectedService?.title ?? '—'}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>{t.dateTimeLabel}</span>
                  <span className="font-semibold text-white">
                    {date} · {selectedSlot ?? t.selectSlotHint}
                  </span>
                </div>
                <div className="flex justify-between border-t border-slate-700 pt-2.5 text-sm">
                  <span className="font-semibold text-slate-200">{t.totalLabel}</span>
                  <span className="font-extrabold text-white">
                    {selectedService
                      ? `${selectedService.priceUzs.toLocaleString()} ${t.currency}`
                      : '—'}
                  </span>
                </div>
              </div>

              <div className="mt-4 space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {t.yourName}
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={150}
                    autoComplete="name"
                    placeholder={t.namePlaceholder}
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {t.phoneLabel}
                  </label>
                  <input
                    type="tel"
                    required
                    pattern="^\+998[0-9]{9}$"
                    maxLength={13}
                    autoComplete="tel"
                    placeholder="+998901234567"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none"
                  />
                </div>
              </div>

              {error && (
                <p role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium leading-5 text-red-800">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={!selectedSlot || submitting}
                className="mt-4 w-full rounded-xl bg-slate-950 py-3 text-sm font-bold text-white shadow-md transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting
                  ? t.bookingBtnLoading
                  : selectedSlot
                    ? `${t.bookBtn} ${selectedSlot}`
                    : t.pickSlotBtn}
              </button>
            </form>
          </aside>
        </div>
        )}
      </main>

      {/* Confirmation Modal */}
      {confirmedBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-center gap-3 text-emerald-600">
              <CheckCircle2 className="h-8 w-8" />
              <h3 className="text-xl font-extrabold text-slate-900">
                {t.modalTitle}
              </h3>
            </div>
            <p className="mt-2 text-sm text-slate-600">{t.modalSubtitle}</p>
            <div className="mt-4 rounded-2xl bg-slate-900 p-5 text-center text-white">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                {t.bookingCode}
              </div>
              <div className="mt-1 text-3xl font-extrabold tracking-wider text-white">
                {confirmedBooking.bookingCode}
              </div>
              <div className="mt-2 text-sm font-medium text-slate-200">
                {confirmedBooking.bookingDate} · {confirmedBooking.startTime}–
                {confirmedBooking.endTime}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setConfirmedBooking(null)}
              className="mt-5 w-full rounded-xl bg-slate-950 py-2.5 text-sm font-bold text-white hover:bg-slate-800"
            >
              {t.doneBtn}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
