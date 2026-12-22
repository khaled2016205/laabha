"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useLocale } from "@/components/LocaleProvider";
import { ErrorNote, Header, Spinner } from "@/components/ui";
import { t, errText } from "@/lib/i18n";
import { emitAck } from "@/lib/socket";

function JoinInner() {
  const { locale } = useLocale();
  const router = useRouter();
  const sp = useSearchParams();
  const [code, setCode] = useState((sp.get("code") || "").toUpperCase());
  const [name, setName] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const r = sp.get("room") || sp.get("code");
    if (r) setCode(String(r).toUpperCase());
  }, [sp]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const c = code.trim().toUpperCase();
    if (c.length < 4) { setErr(t("err.ROOM_NOT_FOUND", locale)); return; }
    if (!name.trim()) { setErr(t("err.NAME_REQUIRED", locale)); return; }
    setBusy(true); setErr(null);
    const r = await emitAck<{ roomId: string; code: string; playerId: string }>("room:join", { code: c, name: name.trim() });
    setBusy(false);
    if (!r.ok || !r.roomId) { setErr(errText(r.error?.code, locale)); return; }
    try { sessionStorage.setItem("laabha_me", JSON.stringify({ roomId: r.roomId, playerId: r.playerId, code: r.code, name: name.trim() })); } catch { /* ignore */ }
    router.push(`/lobby/${r.code}?p=${r.playerId}`);
  }

  return (
    <>
      <Header home={false} />
      <main className="mx-auto max-w-md px-4 pb-16 pt-6">
        <Link href="/" className="chip mb-4 hover:border-gold/60">{t("back", locale)}</Link>
        <h1 className="mb-1 text-2xl font-black">🔑 {t("join.title", locale)}</h1>
        <p className="mb-6 text-sm text-white/60">{t("lobby.share", locale)}</p>
        <form onSubmit={submit} className="card space-y-4 p-5">
          <label className="block">
            <span className="mb-1.5 block text-sm font-extrabold text-white/80">{t("join.code", locale)}</span>
            <input className="input text-center text-2xl font-black uppercase tracking-[.35em]" value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6))} maxLength={6} autoFocus placeholder="ABC12" aria-label={t("join.code", locale)} />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-extrabold text-white/80">{t("create.yourName", locale)}</span>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={24} placeholder={locale === "ar" ? "اسمك" : "Your name"} aria-label={t("create.yourName", locale)} />
          </label>
          <ErrorNote msg={err} />
          <button type="submit" disabled={busy} className="btn-gold w-full text-lg">{busy ? "…" : t("join.submit", locale)}</button>
        </form>
      </main>
    </>
  );
}

export default function JoinPage() {
  const { locale } = useLocale();
  return <Suspense fallback={<Spinner label={locale === "ar" ? "جارٍ التحميل…" : "Loading…"} />}><JoinInner /></Suspense>;
}
