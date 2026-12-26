"use client";
import Link from "next/link";
import { useLocale } from "./LocaleProvider";
import { t } from "@/lib/i18n";
import { InstallButton } from "./InstallButton";

export function Logo({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const { locale } = useLocale();
  const cls = size === "lg" ? "text-4xl sm:text-5xl" : size === "sm" ? "text-lg" : "text-2xl";
  return (
    <span className={`inline-flex items-baseline gap-2 font-black ${cls}`}>
      <span className="title-glow">{locale === "ar" ? "العبها" : "LAABHA"}</span>
      <span className="text-[.45em] font-bold text-white/60 tracking-widest">{locale === "ar" ? "LAABHA" : "العبها"}</span>
    </span>
  );
}

export function Header({ home = true, children }: { home?: boolean; children?: React.ReactNode }) {
  const { locale, toggle } = useLocale();
  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-bg/70 backdrop-blur-xl">
      <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3">
        {home ? <Link href="/" className="shrink-0" aria-label="LAABHA"><Logo size="sm" /></Link> : <Logo size="sm" />}
        <div className="flex-1" />
        {children}
        <InstallButton label={locale === "ar" ? "تثبيت التطبيق" : "Install app"} />
        <a href="https://khaled2016205.github.io/player-path/" className="chip hover:border-gold/60 hover:text-gold" aria-label={locale === "ar" ? "ألعاب مسار اللاعب" : "Player Path games"}>
          {locale === "ar" ? "⚽ مسار اللاعب" : "⚽ Player Path"}
        </a>
        <button type="button" onClick={toggle} className="chip hover:border-gold/60 hover:text-gold" aria-label="Switch language">
          {t("lang", locale)}
        </button>
      </div>
    </header>
  );
}

export function TeamPill({ team, label }: { team: 0 | 1 | 2; label?: string }) {
  const { locale } = useLocale();
  const name = team === 2 ? t("res.red", locale) : team === 1 ? t("res.blue", locale) : t("res.spectator", locale);
  return (
    <span className={`chip ${team === 2 ? "border-teamred/60 bg-teamred/20 text-rose-200" : team === 1 ? "border-teamblue/60 bg-teamblue/20 text-blue-200" : "border-white/30 bg-white/10 text-white/70"}`}>
      <span className={`inline-block h-2 w-2 rounded-full ${team === 2 ? "bg-teamred" : team === 1 ? "bg-teamblue" : "bg-white/50"}`} />
      {label ?? name}
    </span>
  );
}

export function ErrorNote({ msg }: { msg?: string | null }) {
  if (!msg) return null;
  return (
    <div role="alert" className="rounded-2xl border border-teamred/50 bg-teamred/15 px-4 py-3 text-sm font-bold text-rose-100">
      {msg}
    </div>
  );
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-10 text-white/70">
      <span className="h-6 w-6 animate-spin rounded-full border-2 border-white/20 border-t-gold" />
      {label && <span className="font-bold">{label}</span>}
    </div>
  );
}

export function TimerRing({ remaining, total }: { remaining: number; total: number }) {
  const pct = Math.max(0, Math.min(1, remaining / Math.max(1, total)));
  const R = 22, C = 2 * Math.PI * R;
  const urgent = remaining <= 5;
  return (
    <div className={`relative grid h-14 w-14 place-items-center ${urgent ? "animate-pulseSoft" : ""}`} aria-live="off">
      <svg viewBox="0 0 52 52" className="h-14 w-14 -rotate-90">
        <circle cx="26" cy="26" r={R} fill="none" stroke="rgba(255,255,255,.15)" strokeWidth="5" />
        <circle cx="26" cy="26" r={R} fill="none" stroke={urgent ? "#E74757" : "#FFC928"} strokeWidth="5" strokeLinecap="round"
          strokeDasharray={C} strokeDashoffset={C * (1 - pct)} style={{ transition: "stroke-dashoffset .25s linear" }} />
      </svg>
      <span className={`absolute text-sm font-black tabular-nums ${urgent ? "text-rose-300" : "text-gold"}`}>{Math.ceil(remaining)}</span>
    </div>
  );
}

export function Modal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="card w-full max-w-md p-5 animate-pop" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-lg font-black">{title}</h2>
          <button type="button" className="chip h-9 w-9 justify-center text-lg" onClick={onClose} aria-label="Close">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}
