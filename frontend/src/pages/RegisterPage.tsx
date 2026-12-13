import { CheckCircle2, LoaderCircle, LockKeyhole, UserPlus } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { Navbar } from '../components/Navbar';

export function RegisterPage() {
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+998');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (password !== passwordConfirmation) {
      setError('Пароли не совпадают');
      return;
    }
    setLoading(true);
    try {
      const response = await api.post<{ accessToken: string }>('/auth/register', {
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
        password,
      });
      sessionStorage.setItem('navbat_token', response.data.accessToken);
      setCreated(true);
      window.setTimeout(() => navigate('/book/ustoz-barber'), 700);
    } catch (err: unknown) {
      const message = (err as { response?: { data?: { message?: string | string[] } } })
        ?.response?.data?.message;
      setError(Array.isArray(message) ? message.join(', ') : (message ?? 'Не удалось создать аккаунт'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="mx-auto flex min-h-[calc(100vh-65px)] max-w-5xl items-center px-4 py-10">
        <section className="grid w-full overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-xl md:grid-cols-[1fr_420px]">
          <div className="hidden bg-black p-10 text-white md:flex md:flex-col md:justify-between">
            <div>
              <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/20">
                <UserPlus className="h-6 w-6" />
              </div>
              <h1 className="text-4xl font-bold leading-tight">Удобная запись и управление</h1>
              <p className="mt-4 max-w-md text-sm leading-6 text-slate-300">
                Создайте аккаунт клиента для быстрых бронирований и отслеживания визитов.
              </p>
            </div>
            <p className="text-xs text-slate-400">Защищённая регистрация · Navbat</p>
          </div>

          <form onSubmit={submit} className="p-6 sm:p-8">
            {created ? (
              <div className="flex min-h-72 flex-col items-center justify-center text-center">
                <CheckCircle2 className="h-14 w-14" />
                <h2 className="mt-4 text-2xl font-bold">Аккаунт создан</h2>
                <p className="mt-2 text-sm text-slate-500">Перенаправляем в личный кабинет...</p>
              </div>
            ) : (
              <>
                <h2 className="text-2xl font-bold">Создать аккаунт</h2>
                <p className="mt-1 text-sm text-slate-500">Заполните данные для регистрации клиента.</p>

                <div className="mt-6 space-y-4">
                  <label className="block">
                    <span className="mb-1.5 block text-sm font-semibold">Имя и фамилия</span>
                    <input
                      value={fullName}
                      onChange={(event) => setFullName(event.target.value)}
                      minLength={2}
                      maxLength={150}
                      autoComplete="name"
                      required
                      className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none transition focus:border-black focus:ring-4 focus:ring-black/5"
                      placeholder="Жасур Алимов"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-sm font-semibold">Электронная почта</span>
                    <input
                      type="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      autoComplete="email"
                      required
                      className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none transition focus:border-black focus:ring-4 focus:ring-black/5"
                      placeholder="name@example.com"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-sm font-semibold">Телефон</span>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(event) => setPhone(event.target.value)}
                      pattern="^\+998[0-9]{9}$"
                      maxLength={13}
                      autoComplete="tel"
                      className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none transition focus:border-black focus:ring-4 focus:ring-black/5"
                      placeholder="+998901234567"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-sm font-semibold">Пароль</span>
                    <div className="relative">
                      <LockKeyhole className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                      <input
                        type="password"
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        minLength={12}
                        autoComplete="new-password"
                        required
                        className="w-full rounded-xl border border-slate-300 py-3 pl-10 pr-4 outline-none transition focus:border-black focus:ring-4 focus:ring-black/5"
                        placeholder="Минимум 12 символов"
                      />
                    </div>
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-sm font-semibold">Повторите пароль</span>
                    <input
                      type="password"
                      value={passwordConfirmation}
                      onChange={(event) => setPasswordConfirmation(event.target.value)}
                      minLength={12}
                      autoComplete="new-password"
                      required
                      className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none transition focus:border-black focus:ring-4 focus:ring-black/5"
                      placeholder="Повторите пароль"
                    />
                  </label>
                </div>

                {error && (
                  <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-black px-4 py-3 text-sm font-bold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
                  {loading ? 'Создаём аккаунт...' : 'Зарегистрироваться'}
                </button>
                <p className="mt-4 text-center text-sm text-slate-500">
                  Уже есть аккаунт?{' '}
                  <Link to="/dashboard" className="font-bold text-black underline underline-offset-4">
                    Войти
                  </Link>
                </p>
              </>
            )}
          </form>
        </section>
      </main>
    </div>
  );
}
