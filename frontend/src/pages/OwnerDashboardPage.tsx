import {
  Banknote,
  CalendarCheck,
  Check,
  Clock,
  LogOut,
  LoaderCircle,
  Plus,
  Scissors,
  SlidersHorizontal,
  Users,
  X,
} from 'lucide-react';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  api,
  BookingItem,
  BookingStatus,
  DashboardStats,
  ServiceItem,
  StaffMember,
  WorkingHour,
} from '../api/client';
import { Navbar } from '../components/Navbar';
import { useI18n } from '../i18n/translations';

type Tab = 'bookings' | 'services' | 'staff';

const STATUS_BADGE: Record<BookingStatus, string> = {
  CONFIRMED: 'bg-blue-50 text-blue-700 border-blue-200',
  PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
  COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  CANCELLED: 'bg-slate-100 text-slate-500 border-slate-200',
};

export function OwnerDashboardPage() {
  const { t } = useI18n();

  const [token, setToken] = useState<string | null>(() =>
    sessionStorage.getItem('navbat_token') ?? sessionStorage.getItem('vaqtly_token'),
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const [tab, setTab] = useState<Tab>('bookings');
  const [dateFilter, setDateFilter] = useState('');
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);

  const [newServiceTitle, setNewServiceTitle] = useState('');
  const [newServiceDuration, setNewServiceDuration] = useState(30);
  const [newServicePrice, setNewServicePrice] = useState(90000);

  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffSpecialty, setNewStaffSpecialty] = useState('');

  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);
  const [draftHours, setDraftHours] = useState<WorkingHour[]>([]);

  const statusLabel = (s: BookingStatus) => {
    const map: Record<BookingStatus, string> = {
      CONFIRMED: t.statusConfirmed,
      PENDING: t.statusPending,
      COMPLETED: t.statusCompleted,
      CANCELLED: t.statusCancelled,
    };
    return map[s];
  };

  const loadDashboard = useCallback(async () => {
    if (!token) return;
    try {
      const [statsRes, bookingsRes, servicesRes, staffRes] = await Promise.all([
        api.get<DashboardStats>('/dashboard/stats'),
        api.get<BookingItem[]>('/dashboard/bookings', {
          params: dateFilter ? { date: dateFilter } : undefined,
        }),
        api.get<ServiceItem[]>('/dashboard/services'),
        api.get<StaffMember[]>('/dashboard/staff'),
      ]);
      setStats(statsRes.data);
      setBookings(bookingsRes.data);
      setServices(servicesRes.data);
      setStaff(staffRes.data);
    } catch {
      sessionStorage.removeItem('navbat_token');
      sessionStorage.removeItem('vaqtly_token');
      setToken(null);
    }
  }, [token, dateFilter]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const signInWith = async (targetEmail: string, targetPass: string) => {
    setAuthError(null);
    setSigningIn(true);
    try {
      const res = await api.post<{ accessToken: string }>('/auth/login', {
        email: targetEmail,
        password: targetPass,
      });
      sessionStorage.setItem('navbat_token', res.data.accessToken);
      sessionStorage.removeItem('vaqtly_token');
      setToken(res.data.accessToken);
    } catch {
      setAuthError(t.invalidCredentials);
    } finally {
      setSigningIn(false);
    }
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    await signInWith(email, password);
  };

  const handleStatusChange = async (bookingId: number, status: BookingStatus) => {
    await api.patch(`/bookings/${bookingId}/status`, { status });
    await loadDashboard();
  };

  const handleAddService = async (e: FormEvent) => {
    e.preventDefault();
    await api.post('/dashboard/services', {
      title: newServiceTitle,
      durationMinutes: Number(newServiceDuration),
      priceUzs: Number(newServicePrice),
    });
    setNewServiceTitle('');
    await loadDashboard();
  };

  const handleAddStaff = async (e: FormEvent) => {
    e.preventDefault();
    await api.post('/dashboard/staff', {
      name: newStaffName,
      specialty: newStaffSpecialty,
    });
    setNewStaffName('');
    setNewStaffSpecialty('');
    await loadDashboard();
  };

  const openScheduleModal = (member: StaffMember) => {
    setEditingStaff(member);
    setDraftHours(
      (member.workingHours ?? []).map((h) => ({
        ...h,
        startTime: h.startTime.slice(0, 5),
        endTime: h.endTime.slice(0, 5),
        breakStart: h.breakStart ? h.breakStart.slice(0, 5) : null,
        breakEnd: h.breakEnd ? h.breakEnd.slice(0, 5) : null,
      })),
    );
  };

  const saveSchedule = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingStaff) return;
    await api.put(`/dashboard/staff/${editingStaff.id}/working-hours`, {
      hours: draftHours.map((h) => ({
        dayOfWeek: h.dayOfWeek,
        startTime: h.startTime,
        endTime: h.endTime,
        breakStart: h.breakStart || null,
        breakEnd: h.breakEnd || null,
        isDayOff: h.isDayOff,
      })),
    });
    setEditingStaff(null);
    await loadDashboard();
  };

  if (!token) {
    return (
      <div className="min-h-screen">
        <Navbar />
        <div className="flex min-h-[calc(100vh-65px)] items-center justify-center p-4">
          <form
            onSubmit={handleLogin}
            className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-7 shadow-xl shadow-slate-900/5"
          >
            <h1 className="text-xl font-extrabold text-slate-900">
              {t.ownerLoginTitle}
            </h1>
            <p className="mt-1 text-xs text-slate-500">{t.ownerLoginSubtitle}</p>
            <div className="mt-5 space-y-3">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-orange-500 focus:outline-none"
                required
              />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-orange-500 focus:outline-none"
                required
              />
            </div>
            {authError && (
              <p className="mt-2.5 rounded-lg bg-red-50 p-2 text-xs font-medium text-red-600">
                {authError}
              </p>
            )}
            <button
              type="submit"
              disabled={signingIn}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-black py-3 text-sm font-bold text-white disabled:opacity-60"
            >
              {signingIn && <LoaderCircle className="h-4 w-4 animate-spin" />}
              {signingIn ? 'Вход...' : t.signInBtn}
            </button>

          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-14">
      <Navbar
        rightSlot={
          <button
            type="button"
            onClick={() => {
              sessionStorage.removeItem('navbat_token');
              sessionStorage.removeItem('vaqtly_token');
              setToken(null);
            }}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
          >
            <LogOut className="h-3.5 w-3.5 text-orange-400" /> {t.logout}
          </button>
        }
      />

      <main className="mx-auto mt-6 max-w-6xl px-4">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">
              {stats?.businessName ?? t.ownerConsole}
            </h1>
            <p className="text-xs font-medium text-slate-500">{t.ownerConsole}</p>
          </div>
          <Link
            to={`/book/${stats?.businessSlug ?? 'chorsu-classic'}`}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-sm hover:bg-slate-50"
          >
            {t.publicPage} в†’
          </Link>
        </div>

        {/* KPI Cards */}
        <section className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-bold text-slate-500">
              <span>{t.kpiTodayBookings} ({stats?.date})</span>
              <span className="rounded-lg bg-orange-50 p-1.5 text-orange-600">
                <CalendarCheck className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-2 text-3xl font-extrabold text-slate-900">
              {stats?.totalBookingsToday ?? 0}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-bold text-slate-500">
              <span>{t.kpiExpectedRevenue}</span>
              <span className="rounded-lg bg-emerald-50 p-1.5 text-emerald-600">
                <Banknote className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-2 text-3xl font-extrabold text-slate-900">
              {(stats?.expectedRevenueUzs ?? 0).toLocaleString()} {t.currency}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-bold text-slate-500">
              <span>{t.kpiActiveMasters}</span>
              <span className="rounded-lg bg-blue-50 p-1.5 text-blue-600">
                <Users className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-2 text-3xl font-extrabold text-slate-900">
              {stats?.activeStaffCount ?? 0} {t.mastersCountSuffix}
            </div>
            <div className="mt-1 truncate text-xs text-slate-500">
              {t.topServicePrefix} {stats?.topService}
            </div>
          </div>
        </section>

        {/* Tabs */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200">
          <div className="flex gap-5">
            {(
              [
                ['bookings', t.tabBookings],
                ['services', t.tabServices],
                ['staff', t.tabStaff],
              ] as Array<[Tab, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`border-b-2 px-1 pb-3 text-sm font-bold transition ${
                  tab === key
                    ? 'border-orange-600 text-orange-600'
                    : 'border-transparent text-slate-500 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === 'bookings' && (
            <div className="flex items-center gap-2 pb-2">
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium"
              />
              {dateFilter && (
                <button
                  type="button"
                  onClick={() => setDateFilter('')}
                  className="text-xs font-semibold text-orange-600 hover:underline"
                >
                  {t.allDates}
                </button>
              )}
            </div>
          )}
        </div>

        {/* Bookings Table */}
        {tab === 'bookings' && (
          <section className="mt-4 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">{t.colCode}</th>
                    <th className="px-4 py-3">{t.colDateTime}</th>
                    <th className="px-4 py-3">{t.colClient}</th>
                    <th className="px-4 py-3">{t.colMasterService}</th>
                    <th className="px-4 py-3">{t.colStatus}</th>
                    <th className="px-4 py-3 text-right">{t.colActions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {bookings.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono text-xs font-bold text-slate-800">
                        {b.bookingCode}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div className="font-bold text-slate-900">{b.bookingDate}</div>
                        <div className="text-slate-500">
                          {b.startTime}вЂ“{b.endTime}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div className="font-bold text-slate-900">{b.customerName}</div>
                        <div className="text-slate-500">{b.customerPhone}</div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div className="font-bold text-slate-900">{b.serviceTitle}</div>
                        <div className="text-slate-500">
                          {b.staffName} В· {(b.priceUzs ?? 0).toLocaleString()} {t.currency}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-bold ${STATUS_BADGE[b.status]}`}
                        >
                          {statusLabel(b.status)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex gap-1.5">
                          {b.status !== 'COMPLETED' && b.status !== 'CANCELLED' && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleStatusChange(b.id, 'COMPLETED')}
                                className="rounded-lg bg-emerald-50 p-1.5 text-emerald-700 hover:bg-emerald-100"
                              >
                                <Check className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleStatusChange(b.id, 'CANCELLED')}
                                className="rounded-lg bg-red-50 p-1.5 text-red-700 hover:bg-red-100"
                              >
                                <X className="h-4 w-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Services Tab */}
        {tab === 'services' && (
          <section className="mt-4 grid gap-6 md:grid-cols-3">
            <div className="space-y-3 md:col-span-2">
              {services.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div>
                    <div className="flex items-center gap-2 font-bold text-slate-900">
                      <Scissors className="h-4 w-4 text-orange-600" /> {s.title}
                    </div>
                    <div className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                      <Clock className="h-3.5 w-3.5" /> {s.durationMinutes} {t.min}
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-900 px-3 py-1 text-xs font-bold text-white">
                    {s.priceUzs.toLocaleString()} {t.currency}
                  </div>
                </div>
              ))}
            </div>
            <form
              onSubmit={handleAddService}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                <Plus className="h-4 w-4 text-orange-600" /> {t.addServiceTitle}
              </h3>
              <div className="mt-3 space-y-3">
                <input
                  type="text"
                  required
                  placeholder={t.serviceTitlePh}
                  value={newServiceTitle}
                  onChange={(e) => setNewServiceTitle(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="number"
                  required
                  min={5}
                  value={newServiceDuration}
                  onChange={(e) => setNewServiceDuration(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  placeholder={t.durationPh}
                />
                <input
                  type="number"
                  required
                  min={0}
                  value={newServicePrice}
                  onChange={(e) => setNewServicePrice(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  placeholder={t.pricePh}
                />
                <button
                  type="submit"
                  className="w-full rounded-xl bg-gradient-to-r from-orange-600 to-amber-500 py-2.5 text-sm font-bold text-white"
                >
                  {t.createServiceBtn}
                </button>
              </div>
            </form>
          </section>
        )}

        {/* Staff & Working Hours Tab */}
        {tab === 'staff' && (
          <section className="mt-4 grid gap-6 md:grid-cols-3">
            <div className="space-y-3 md:col-span-2">
              {staff.map((m) => (
                <div
                  key={m.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="font-bold text-slate-900">{m.name}</div>
                      <div className="text-xs text-slate-500">{m.specialty}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => openScheduleModal(m)}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5 text-orange-600" />
                      {t.editHoursBtn}
                    </button>
                  </div>
                  {m.workingHours && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {m.workingHours.map((wh) => (
                        <span
                          key={wh.dayOfWeek}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                            wh.isDayOff
                              ? 'bg-slate-100 text-slate-400'
                              : 'bg-orange-50 text-orange-700'
                          }`}
                        >
                          {t.weekdays[wh.dayOfWeek]}:{' '}
                          {wh.isDayOff
                            ? t.dayOffLabel
                            : `${wh.startTime.slice(0, 5)}вЂ“${wh.endTime.slice(0, 5)}`}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
            <form
              onSubmit={handleAddStaff}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                <Plus className="h-4 w-4 text-orange-600" /> {t.addMasterTitle}
              </h3>
              <div className="mt-3 space-y-3">
                <input
                  type="text"
                  required
                  placeholder={t.masterNamePh}
                  value={newStaffName}
                  onChange={(e) => setNewStaffName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder={t.specialtyPh}
                  value={newStaffSpecialty}
                  onChange={(e) => setNewStaffSpecialty(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  className="w-full rounded-xl bg-gradient-to-r from-orange-600 to-amber-500 py-2.5 text-sm font-bold text-white"
                >
                  {t.addMasterBtn}
                </button>
              </div>
            </form>
          </section>
        )}
      </main>

      {/* Schedule Editor Modal */}
      {editingStaff && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <form
            onSubmit={saveSchedule}
            className="w-full max-w-xl rounded-3xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-slate-900">
                {editingStaff.name} вЂ” {t.editHoursBtn}
              </h3>
              <button
                type="button"
                onClick={() => setEditingStaff(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 max-h-[60vh] space-y-2.5 overflow-y-auto pr-1">
              {draftHours.map((day, idx) => (
                <div
                  key={day.dayOfWeek}
                  className="grid grid-cols-12 items-center gap-2 rounded-xl border border-slate-200 p-2.5 text-xs"
                >
                  <div className="col-span-2 font-bold text-slate-800">
                    {t.weekdays[day.dayOfWeek]}
                  </div>
                  <label className="col-span-3 flex items-center gap-1.5 font-medium text-slate-600">
                    <input
                      type="checkbox"
                      checked={day.isDayOff}
                      onChange={(e) => {
                        const next = [...draftHours];
                        next[idx] = { ...day, isDayOff: e.target.checked };
                        setDraftHours(next);
                      }}
                    />
                    {t.dayOffLabel}
                  </label>
                  <input
                    type="time"
                    disabled={day.isDayOff}
                    value={day.startTime}
                    onChange={(e) => {
                      const next = [...draftHours];
                      next[idx] = { ...day, startTime: e.target.value };
                      setDraftHours(next);
                    }}
                    className="col-span-3 rounded-lg border border-slate-300 px-2 py-1 disabled:opacity-40"
                  />
                  <input
                    type="time"
                    disabled={day.isDayOff}
                    value={day.endTime}
                    onChange={(e) => {
                      const next = [...draftHours];
                      next[idx] = { ...day, endTime: e.target.value };
                      setDraftHours(next);
                    }}
                    className="col-span-3 rounded-lg border border-slate-300 px-2 py-1 disabled:opacity-40"
                  />
                </div>
              ))}
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingStaff(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600"
              >
                {t.statusCancelled}
              </button>
              <button
                type="submit"
                className="rounded-xl bg-gradient-to-r from-orange-600 to-amber-500 px-5 py-2 text-xs font-bold text-white"
              >
                {t.saveHoursBtn}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
