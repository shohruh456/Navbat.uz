import { Calendar, LayoutDashboard, ShieldCheck, UserPlus } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { Lang, useI18n } from '../i18n/translations';

export function Navbar({ rightSlot }: { rightSlot?: React.ReactNode }) {
  const { lang, setLang, t } = useI18n();
  const { pathname } = useLocation();

  const navItems = [
    {
      to: '/book/ustoz-barber',
      label: t.navBooking,
      active: pathname.startsWith('/book'),
      icon: Calendar,
    },
    {
      to: '/dashboard',
      label: t.navDashboard,
      active: pathname.startsWith('/dashboard'),
      icon: LayoutDashboard,
    },
    {
      to: '/admin',
      label: t.navAdmin,
      active: pathname.startsWith('/admin'),
      icon: ShieldCheck,
    },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/95 text-white backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-6">
          <Link to="/book/ustoz-barber" className="flex items-center gap-2.5 group">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-amber-500 text-base font-extrabold text-white shadow-md shadow-orange-500/25 transition group-hover:scale-105">
              N
            </span>
            <div>
              <div className="text-base font-bold leading-tight tracking-tight text-white">
                Navbat
              </div>
              <div className="text-[11px] font-medium text-slate-400">
                {t.brandTagline}
              </div>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 sm:flex">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    item.active
                      ? 'bg-white/15 text-white shadow-inner'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 text-orange-400" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Mobile compact nav */}
          <div className="flex items-center gap-1 sm:hidden">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  title={item.label}
                  className={`rounded-lg p-2 ${
                    item.active ? 'bg-orange-500 text-white' : 'bg-white/10 text-slate-300'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </Link>
              );
            })}
          </div>

          {/* Language Switcher */}
          <div className="flex items-center rounded-xl border border-slate-700/80 bg-slate-900 p-0.5">
            {(['ru', 'uz', 'en'] as Lang[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={`rounded-lg px-2 py-1 text-[11px] font-bold uppercase transition ${
                  lang === code
                    ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {code}
              </button>
            ))}
          </div>

          {rightSlot}
          <Link
            to="/register"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 px-3 py-2 text-xs font-bold text-white transition hover:border-white hover:bg-white hover:text-black"
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Регистрация</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
