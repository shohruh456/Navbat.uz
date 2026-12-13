import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { I18nContext, Lang, translations } from './i18n/translations';
import { AdminPage } from './pages/AdminPage';
import { ClientBookingPage } from './pages/ClientBookingPage';
import { OwnerDashboardPage } from './pages/OwnerDashboardPage';
import { RegisterPage } from './pages/RegisterPage';

export function App() {
  const [lang, setLangState] = useState<Lang>(() => {
    const saved = localStorage.getItem('navbat_lang') ?? localStorage.getItem('vaqtly_lang');
    return saved === 'ru' || saved === 'uz' || saved === 'en' ? saved : 'ru';
  });

  const setLang = (next: Lang) => {
    localStorage.setItem('navbat_lang', next);
    setLangState(next);
  };

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  return (
    <I18nContext.Provider value={{ lang, setLang, t: translations[lang] }}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Navigate to="/book/ustoz-barber" replace />} />
          <Route path="/book/:slug" element={<ClientBookingPage />} />
          <Route path="/dashboard" element={<OwnerDashboardPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Routes>
      </BrowserRouter>
    </I18nContext.Provider>
  );
}
