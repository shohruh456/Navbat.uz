import {
  Banknote,
  Building2,
  CalendarCheck,
  Check,
  ExternalLink,
  LogOut,
  LoaderCircle,
  Plus,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AdminOverview,
  AdminUserItem,
  api,
  BookingStatus,
} from '../api/client';
import { Navbar } from '../components/Navbar';
import { useI18n } from '../i18n/translations';

type AdminTab = 'businesses' | 'bookings' | 'users';

const STATUS_BADGE: Record<BookingStatus, string> = {
  CONFIRMED: 'bg-blue-50 text-blue-700 border-blue-200',
  PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
  COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  CANCELLED: 'bg-slate-100 text-slate-500 border-slate-200',
};

export function AdminPage() {
  const { t } = useI18n();

  const [token, setToken] = useState<string | null>(() =>
    sessionStorage.getItem('navbat_token') ?? sessionStorage.getItem('vaqtly_token'),
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const [tab, setTab] = useState<AdminTab>('businesses');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [bizName, setBizName] = useState('');
  const [bizSlug, setBizSlug] = useState('');
  const [bizAddress, setBizAddress] = useState('');
  const [bizPhone, setBizPhone] = useState('+998');

  const statusLabel = (s: BookingStatus) => {
    const map: Record<BookingStatus, string> = {
      CONFIRMED: t.statusConfirmed,
      PENDING: t.statusPending,
      COMPLETED: t.statusCompleted,
      CANCELLED: t.statusCancelled,
    };
    return map[s];
  };

  const loadOverview = useCallback(async () => {
    if (!token) return;
    try {
      const res = await api.get<AdminOverview>('/admin/overview');
      setOverview(res.data);
      setActionError(null);
    } catch {
      sessionStorage.removeItem('navbat_token');
      sessionStorage.removeItem('vaqtly_token');
      setToken(null);
    }
  }, [token]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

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

  const handleCreateBusiness = async (e: FormEvent) => {
    e.preventDefault();
    setActionError(null);
    try {
      await api.post('/admin/businesses', {
        name: bizName,
        slug: bizSlug,
        address: bizAddress,
        phone: bizPhone,
      });
      setBizName('');
      setBizSlug('');
      setBizAddress('');
      setBizPhone('+998');
      await loadOverview();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string | string[] } } })
        ?.response?.data?.message;
      setActionError(Array.isArray(msg) ? msg.join(', ') : (msg ?? 'Failed to create business'));
    }
  };

  const handleBookingStatus = async (bookingId: number, status: BookingStatus) => {
    await api.patch(`/admin/bookings/${bookingId}/status`, { status });
    await loadOverview();
  };

  const handleRoleChange = async (
    userId: number,
    role: AdminUserItem['role'],
  ) => {
    await api.patch(`/admin/users/${userId}/role`, { role });
    await loadOverview();
  };

  if (!token) {
    return (
      <div className="min-h-screen">
        <Navbar />
        <div className="flex min-h-[calc(100vh-65px)] items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void signInWith(email, password);
            }}
            className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-7 shadow-xl shadow-slate-900/5"
          >
            <div className="flex items-center gap-2 text-orange-600">
              <ShieldCheck className="h-6 w-6" />
              <h1 className="text-xl font-extrabold text-slate-900">
                {t.adminTitle}
              </h1>
            </div>
            <p className="mt-1 text-xs text-slate-500">{t.ownerLoginSubtitle}</p>
            <div className="mt-5 space-y-3">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                required
              />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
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
        <header className="mb-6 rounded-3xl bg-gradient-to-r from-slate-900 via-slate-900 to-slate-800 p-6 text-white shadow-lg">
          <div className="flex items-center gap-2 text-orange-400">
            <ShieldCheck className="h-5 w-5" />
            <span className="text-xs font-bold uppercase tracking-wider">
              Navbat SuperAdmin
            </span>
          </div>
          <h1 className="mt-1.5 text-2xl font-extrabold">{t.adminTitle}</h1>
          <p className="mt-1 text-sm text-slate-300">{t.adminSubtitle}</p>
        </header>

        {/* Platform KPIs */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-bold text-slate-500">
              <span>{t.kpiBusinesses}</span>
              <Building2 className="h-4 w-4 text-orange-600" />
            </div>
            <div className="mt-2 text-3xl font-extrabold text-slate-900">
              {overview?.stats.totalBusinesses ?? 0}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-bold text-slate-500">
              <span>{t.kpiTotalStaff}</span>
              <Users className="h-4 w-4 text-blue-600" />
            </div>
            <div className="mt-2 text-3xl font-extrabold text-slate-900">
              {overview?.stats.totalStaff ?? 0}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-bold text-slate-500">
              <span>{t.kpiTotalBookings}</span>
              <CalendarCheck className="h-4 w-4 text-purple-600" />
            </div>
            <div className="mt-2 text-3xl font-extrabold text-slate-900">
              {overview?.stats.totalBookings ?? 0}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-bold text-slate-500">
              <span>{t.kpiPlatformRevenue}</span>
              <Banknote className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="mt-2 text-2xl font-extrabold text-slate-900">
              {(overview?.stats.totalRevenueUzs ?? 0).toLocaleString()} {t.currency}
            </div>
          </div>
        </section>

        {/* Admin Tabs */}
        <div className="mt-6 flex gap-6 border-b border-slate-200">
          {(
            [
              ['businesses', t.adminTabBusinesses],
              ['bookings', t.adminTabBookings],
              ['users', t.adminTabUsers],
            ] as Array<[AdminTab, string]>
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

        {/* Businesses Tab */}
        {tab === 'businesses' && (
          <section className="mt-5 grid gap-6 lg:grid-cols-3">
            <div className="space-y-4 lg:col-span-2">
              {overview?.businesses.map((biz) => (
                <div
                  key={biz.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-extrabold text-slate-900">
                        {biz.name}
                      </h3>
                      <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-600">
                        /{biz.slug}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {biz.address} Р’В· {biz.phone}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
                      <span className="rounded-lg bg-blue-50 px-2.5 py-1 text-blue-700">
                        {biz.staffCount} {t.staffCountLabel}
                      </span>
                      <span className="rounded-lg bg-amber-50 px-2.5 py-1 text-amber-700">
                        {biz.servicesCount} {t.servicesCountLabel}
                      </span>
                      <span className="rounded-lg bg-purple-50 px-2.5 py-1 text-purple-700">
                        {biz.bookingsCount} {t.bookingsCountLabel}
                      </span>
                      <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-emerald-700">
                        {biz.revenueUzs.toLocaleString()} {t.currency}
                      </span>
                    </div>
                  </div>

                  <Link
                    to={`/book/${biz.slug}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800"
                  >
                    {t.openBookingPage} <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                </div>
              ))}
            </div>

            <form
              onSubmit={handleCreateBusiness}
              className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                <Plus className="h-4 w-4 text-orange-600" /> {t.addBusinessTitle}
              </h3>
              <div className="mt-3.5 space-y-3">
                <input
                  type="text"
                  required
                  placeholder={t.bizNamePh}
                  value={bizName}
                  onChange={(e) => setBizName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  pattern="^[a-z0-9-]+$"
                  placeholder={t.bizSlugPh}
                  value={bizSlug}
                  onChange={(e) => setBizSlug(e.target.value.toLowerCase())}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
                />
                <input
                  type="text"
                  required
                  placeholder={t.bizAddressPh}
                  value={bizAddress}
                  onChange={(e) => setBizAddress(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="tel"
                  required
                  pattern="^\+998[0-9]{9}$"
                  placeholder={t.bizPhonePh}
                  value={bizPhone}
                  onChange={(e) => setBizPhone(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                {actionError && (
                  <p className="rounded-lg bg-red-50 p-2 text-xs text-red-700">
                    {actionError}
                  </p>
                )}
                <button
                  type="submit"
                  className="w-full rounded-xl bg-gradient-to-r from-orange-600 to-amber-500 py-2.5 text-sm font-bold text-white shadow-md shadow-orange-500/20"
                >
                  {t.createBusinessBtn}
                </button>
              </div>
            </form>
          </section>
        )}

        {/* All Platform Bookings Tab */}
        {tab === 'bookings' && (
          <section className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">{t.colCode}</th>
                    <th className="px-4 py-3">{t.colBusiness}</th>
                    <th className="px-4 py-3">{t.colDateTime}</th>
                    <th className="px-4 py-3">{t.colClient}</th>
                    <th className="px-4 py-3">{t.colMasterService}</th>
                    <th className="px-4 py-3">{t.colStatus}</th>
                    <th className="px-4 py-3 text-right">{t.colActions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {overview?.recentBookings.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono text-xs font-bold text-slate-800">
                        {b.bookingCode}
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold text-slate-700">
                        {b.businessName}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div className="font-bold text-slate-900">{b.bookingDate}</div>
                        <div className="text-slate-500">
                          {b.startTime}РІР‚вЂњ{b.endTime}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div className="font-bold text-slate-900">{b.customerName}</div>
                        <div className="text-slate-500">{b.customerPhone}</div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div className="font-bold text-slate-900">{b.serviceTitle}</div>
                        <div className="text-slate-500">
                          {b.staffName} Р’В· {b.priceUzs.toLocaleString()} {t.currency}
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
                        {b.status !== 'COMPLETED' && b.status !== 'CANCELLED' && (
                          <div className="inline-flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleBookingStatus(b.id, 'COMPLETED')}
                              className="rounded-lg bg-emerald-50 p-1.5 text-emerald-700 hover:bg-emerald-100"
                            >
                              <Check className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleBookingStatus(b.id, 'CANCELLED')}
                              className="rounded-lg bg-red-50 p-1.5 text-red-700 hover:bg-red-100"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Users & Roles Tab */}
        {tab === 'users' && (
          <section className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">ID</th>
                    <th className="px-4 py-3">{t.colClient}</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">{t.colRole}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {overview?.users.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono text-xs text-slate-500">
                        #{u.id}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div className="font-bold text-slate-900">{u.fullName}</div>
                        <div className="text-slate-500">{u.phone ?? 'РІР‚вЂќ'}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">{u.email}</td>
                      <td className="px-4 py-3">
                        <select
                          value={u.role}
                          onChange={(e) =>
                            handleRoleChange(u.id, e.target.value as AdminUserItem['role'])
                          }
                          className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-bold text-slate-800"
                        >
                          <option value="ADMIN">ADMIN</option>
                          <option value="OWNER">OWNER</option>
                          <option value="STAFF">STAFF</option>
                          <option value="CLIENT">CLIENT</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
