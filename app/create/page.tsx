"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useLocale } from "@/components/LocaleProvider";
import { ErrorNote, Header } from "@/components/ui";
import { t, errText } from "@/lib/i18n";
import { emitAck } from "@/lib/socket";

export default function CreatePage() {
  const { locale } = useLocale();
  const router = useRouter();
  const [name, setName] = useState("");
  const [roomName, setRoomName] = useState("");
  const [qLang, setQLang] = useState<"ar" | "en">(locale);
  const [seconds, setSeconds] = useState(30);
  const [teamMode, setTeamMode] = useState<"auto" | "manual">("auto");
  const [steal, setSteal] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) { setErr(t("err.NAME_REQUIRED", locale)); return; }
    setBusy(true); setErr(null);
    const r = await emitAck<{ roomId: string; code: string; playerId: string }>("room:create", { name: name.trim(), roomName: roomName.trim(), locale: qLang, answerSeconds: seconds, teamMode, steal });
    setBusy(false);
    if (!r.ok || !r.roomId) { setErr(errText(r.error?.code, locale)); return; }
    try { sessionStorage.setItem("laabha_me", JSON.stringify({ roomId: r.roomId, playerId: r.playerId, code: r.code, name: name.trim() })); } catch { /* ignore */ }
    router.push(`/lobby/${r.code}?p=${r.playerId}`);
  }

  return (
    <>
      <Header home={false} />
      <main className="mx-auto max-w-lg px-4 pb-16 pt-6">
        <Link href="/" className="chip mb-4 hover:border-gold/60">{t("back", locale)}</Link>
        <h1 className="mb-1 text-2xl font-black">✨ {t("create.title", locale)}</h1>
        <p className="mb-6 text-sm text-white/60">{t("home.create", locale)}</p>

        <form onSubmit={submit} className="card space-y-4 p-5">
          <Field label={t("create.yourName", locale)}>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={24} autoFocus placeholder={locale === "ar" ? "مثال: سالم" : "e.g. Salem"} aria-label={t("create.yourName", locale)} />
          </Field>
          <Field label={t("create.roomName", locale)}>
            <input className="input" value={roomName} onChange={(e) => setRoomName(e.target.value)} maxLength={30} placeholder={locale === "ar" ? "مثال: ليلة الجمعة" : "e.g. Friday night"} aria-label={t("create.roomName", locale)} />
          </Field>
          <Field label={t("create.lang", locale)}>
            <div className="grid grid-cols-2 gap-2">
              <Toggle active={qLang === "ar"} onClick={() => setQLang("ar")}>العربية</Toggle>
              <Toggle active={qLang === "en"} onClick={() => setQLang("en")}>English</Toggle>
            </div>
          </Field>
          <Field label={t("create.timer", locale)}>
            <div className="flex items-center gap-3">
              <input type="range" min={10} max={60} step={5} value={seconds} onChange={(e) => setSeconds(Number(e.target.value))} className="w-full accent-gold" aria-label={t("create.timer", locale)} />
              <span className="w-14 rounded-xl bg-white/10 px-2 py-1 text-center font-black tabular-nums text-gold">{seconds}s</span>
            </div>
          </Field>
          <Field label={t("create.teamMode", locale)}>
            <div className="grid grid-cols-2 gap-2">
              <Toggle active={teamMode === "auto"} onClick={() => setTeamMode("auto")}>{t("create.auto", locale)}</Toggle>
              <Toggle active={teamMode === "manual"} onClick={() => setTeamMode("manual")}>{t("create.manual", locale)}</Toggle>
            </div>
          </Field>
          <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-white/10 bg-white/[.04] px-4 py-3 text-sm font-bold">
            <input type="checkbox" checked={steal} onChange={(e) => setSteal(e.target.checked)} className="h-5 w-5 accent-gold" />
            {t("create.steal", locale)}
          </label>
          <ErrorNote msg={err} />
          <button type="submit" disabled={busy} className="btn-gold w-full text-lg">{busy ? "…" : t("create.submit", locale)}</button>
        </form>
      </main>
    </>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-extrabold text-white/80">{label}</span>
      {children}
    </label>
  );
}

function Toggle({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={`rounded-2xl border px-4 py-3 text-sm font-extrabold transition ${active ? "border-gold bg-gold/15 text-gold" : "border-white/15 bg-white/[.04] text-white/70 hover:bg-white/[.08]"}`}>
      {children}
    </button>
  );
}
