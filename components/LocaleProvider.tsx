"use client";
import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { type Locale } from "@/lib/i18n";

type Ctx = { locale: Locale; setLocale: (l: Locale) => void; toggle: () => void };
const LocaleCtx = createContext<Ctx>({ locale: "ar", setLocale: () => {}, toggle: () => {} });

export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("ar");

  useEffect(() => {
    try {
      const saved = localStorage.getItem("laabha_locale");
      if (saved === "en" || saved === "ar") setLocaleState(saved);
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    const el = document.documentElement;
    el.lang = locale;
    el.dir = locale === "ar" ? "rtl" : "ltr";
    document.title = locale === "ar" ? "العبها · LAABHA — مسابقة فرق أونلاين" : "LAABHA · العبها — Online team trivia";
  }, [locale]);

  const setLocale = useCallback((l: Locale) => {
    setLocaleState(l);
    try { localStorage.setItem("laabha_locale", l); } catch { /* ignore */ }
  }, []);
  const toggle = useCallback(() => setLocale(locale === "ar" ? "en" : "ar"), [locale, setLocale]);

  return <LocaleCtx.Provider value={{ locale, setLocale, toggle }}>{children}</LocaleCtx.Provider>;
}

export function useLocale() { return useContext(LocaleCtx); }
