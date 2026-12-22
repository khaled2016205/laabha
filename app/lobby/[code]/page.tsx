"use client";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocale } from "@/components/LocaleProvider";
import { ErrorNote, Header, Spinner, TeamPill } from "@/components/ui";
import { t, errText } from "@/lib/i18n";
import { emitAck, getSocket, type RoomState } from "@/lib/socket";

function LobbyInner() {
  const { locale } = useLocale();
  const router = useRouter();
  const params = useParams<{ code: string }>();
  const sp = useSearchParams();
  const code = String(params.code || "").toUpperCase();
  const playerId = sp.get("p") || "";
  const [state, setState] = useState<RoomState | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [online, setOnline] = useState(true);
  const startedRef = useRef(false);

  // join / reconnect
  useEffect(() => {
    let alive = true;
    const s = getSocket();
    const doJoin = async () => {
      const r = await emitAck<{ state: RoomState }>("room:join", { code, playerId: playerId || undefined, name: "Rejoining" });
      if (!alive) return;
      if (r.ok && r.state) { setState(r.state); setErr(null); }
      else if (r.error?.code !== "NAME_TAKEN") setErr(errText(r.error?.code, locale));
    };
    doJoin();
    const onState = (st: RoomState) => { if (alive) setState(st); };
    const onErr = (e: { code: string }) => { if (alive) setErr(errText(e.code, locale)); };
    const onConnect = () => { setOnline(true); doJoin(); };
    const onDisconnect = () => setOnline(false);
    s.on("state", onState); s.on("error-msg", onErr); s.on("connect", onConnect); s.on("disconnect", onDisconnect);
    return () => { alive = false; s.off("state", onState); s.off("error-msg", onErr); s.off("connect", onConnect); s.off("disconnect", onDisconnect); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, playerId]);

  // match start → go to game screen
  useEffect(() => {
    if (state?.room.status === "playing" && !startedRef.current) {
      startedRef.current = true;
      router.push(`/game/${code}?p=${state.me || playerId}`);
    }
  }, [state, router, code, playerId]);

  const me = useMemo(() => state?.players.find((p) => p.id === (state.me || playerId)), [state, playerId]);
  const isHost = !!me?.host;
  const team1 = state?.players.filter((p) => p.team === 1) ?? [];
  const team2 = state?.players.filter((p) => p.team === 2) ?? [];
  const unassigned = state?.players.filter((p) => p.team === 0) ?? [];
  const canStart = isHost && team1.length > 0 && team2.length > 0 && (state?.players.length ?? 0) >= 2;

  const act = useCallback(async (ev: string, payload?: unknown) => {
    const r = await emitAck(ev, payload);
    if (!r.ok) setErr(errText(r.error?.code, locale));
  }, [locale]);

  const copyLink = async () => {
    const url = `${window.location.origin}/join?code=${code}`;
    try { await navigator.clipboard.writeText(url); }
    catch { try { const el = document.createElement("textarea"); el.value = url; document.body.appendChild(el); el.select(); document.execCommand("copy"); el.remove(); } catch { /* ignore */ } }
    setCopied(true); setTimeout(() => setCopied(false), 1800);
  };

  if (!state) {
    return (<><Header home={false} /><main className="mx-auto max-w-3xl px-4 py-10"><Spinier locale={locale} err={err} /></main></>);
  }

  return (
    <>
      <Header home={false} />
      <main className="mx-auto max-w-3xl px-4 pb-20 pt-6">
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-black">🏠 {t("lobby.title", locale)}</h1>
          {state.room.name && <span className="chip">{state.room.name}</span>}
          <span className="chip border-gold/40 bg-gold/10">🌍 {state.room.locale === "ar" ? "العربية" : "English"}</span>
          <span className="chip">⏱️ {state.room.settings.answerSeconds}s</span>
          {!online && <span className="chip border-teamred/60 bg-teamred/20 text-rose-100 animate-pulseSoft">📴 {t("lobby.offline", locale)}</span>}
        </div>

        <section className="card mb-5 p-5">
          <div className="flex flex-wrap items-center gap-4">
            <div>
              <div className="text-xs font-extrabold text-white/60">{t("lobby.code", locale)}</div>
              <div className="mt-1 rounded-2xl border border-gold/40 bg-gold/10 px-5 py-2 text-3xl font-black tracking-[.3em] text-gold" dir="ltr">{code}</div>
            </div>
            <div className="flex-1" />
            <button type="button" onClick={copyLink} className="btn-gold">{copied ? t("lobby.copied", locale) : `🔗 ${t("lobby.copy", locale)}`}</button>
            <button type="button" onClick={() => { emitAck("room:leave").then(() => router.push("/")); }} className="btn-ghost">🚪 {t("lobby.leave", locale)}</button>
          </div>
          <p className="mt-3 text-sm text-white/60">{t("lobby.share", locale)}</p>
          <ErrorNote msg={err} />
        </section>

        <div className="grid gap-4 sm:grid-cols-2">
          <TeamColumn title={`${t("lobby.teamBlue", locale)}`} team={1} players={team1} isHost={isHost} meId={state.me || playerId} onMove={(id) => act("lobby:team", { playerId: id, team: 1 })} />
          <TeamColumn title={`${t("lobby.teamRed", locale)}`} team={2} players={team2} isHost={isHost} meId={state.me || playerId} onMove={(id) => act("lobby:team", { playerId: id, team: 2 })} />
        </div>
        {unassigned.length > 0 && (
          <div className="card mt-4 p-4">
            <div className="mb-2 text-sm font-extrabold text-white/70">{t("lobby.unassigned", locale)}</div>
            <div className="flex flex-wrap gap-2">{unassigned.map((p) => <span key={p.id} className="chip">{p.name}</span>)}</div>
          </div>
        )}

        <section className="card mt-5 p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-lg font-black">👥 {t("lobby.players", locale)} ({state.players.length}/10)</h2>
            {isHost && <button type="button" onClick={() => act("lobby:auto")} className="btn-ghost !py-2 !px-4 !text-sm">⚖️ {t("lobby.auto", locale)}</button>}
          </div>
          <ul className="divide-y divide-white/5">
            {state.players.map((p) => (
              <li key={p.id} className="flex items-center gap-3 py-2.5">
                <span className={`grid h-9 w-9 place-items-center rounded-full text-sm font-black ${p.team === 1 ? "bg-teamblue/30 text-blue-100" : p.team === 2 ? "bg-teamred/30 text-rose-100" : "bg-white/10"}`}>{p.name.charAt(0).toUpperCase()}</span>
                <span className="font-bold">{p.name}</span>
                {p.host && <span className="badge-gold">👑 {t("lobby.host", locale)}</span>}
                {p.id === (state.me || playerId) && <span className="chip">{t("lobby.you", locale)}</span>}
                {p.team > 0 && <TeamPill team={p.team as 1 | 2} />}
                <div className="flex-1" />
                <span className={`h-2.5 w-2.5 rounded-full ${p.connected ? "bg-emerald-400" : "bg-white/25"}`} title={p.connected ? "" : t("lobby.offline", locale)} />
                {isHost && p.id !== state.me && p.team > 0 && (
                  <button type="button" className="chip hover:border-gold/60" onClick={() => act("lobby:team", { playerId: p.id, team: p.team === 1 ? 2 : 1 })} aria-label="Move team">⇄</button>
                )}
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-5 text-center">
          {isHost ? (
            <button type="button" disabled={!canStart} onClick={() => act("match:start")} className="btn-gold w-full text-xl sm:w-auto sm:px-12">
              {t("lobby.start", locale)}
            </button>
          ) : (
            <p className="text-white/70">{t("lobby.waiting", locale)}</p>
          )}
          {isHost && !canStart && <p className="mt-2 text-sm text-white/55">{state.players.length < 2 ? t("lobby.waiting", locale) : t("err.NEED_TEAMS", locale)}</p>}
        </section>
      </main>
    </>
  );
}

function TeamColumn({ title, team, players, isHost, meId, onMove }: { title: string; team: 1 | 2; players: { id: string; name: string; connected: boolean }[]; isHost: boolean; meId: string; onMove: (id: string) => void }) {
  return (
    <div className={`card p-4 ${team === 1 ? "border-teamblue/40" : "border-teamred/40"}`}>
      <div className="mb-3 flex items-center gap-2">
        <TeamPill team={team} label={title} />
        <span className="text-sm font-bold text-white/60">{players.length}</span>
      </div>
      {players.length === 0 ? <p className="text-sm text-white/45">—</p> : (
        <ul className="space-y-2">
          {players.map((p) => (
            <li key={p.id} className={`flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-bold ${team === 1 ? "bg-teamblue/15" : "bg-teamred/15"}`}>
              <span className={`h-2 w-2 rounded-full ${p.connected ? "bg-emerald-400" : "bg-white/30"}`} />
              <span>{p.name}</span>
              {p.id === meId && <span className="chip !py-0.5 !text-[10px]">you</span>}
              <div className="flex-1" />
              {isHost && <button type="button" onClick={() => onMove(p.id)} className="chip !py-0.5 hover:border-gold/60" aria-label="move">⇄</button>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Spinier({ locale, err }: { locale: "ar" | "en"; err: string | null }) {
  if (err) {
    return (
      <div className="card mx-auto max-w-md p-6 text-center">
        <ErrorNote msg={err} />
        <div className="mt-4"><Link href="/" className="btn-ghost">{t("res.home", locale)}</Link></div>
      </div>
    );
  }
  return <Spinner label={locale === "ar" ? "جارٍ الاتصال بالغرفة…" : "Connecting to room…"} />;
}

export default function LobbyPage() {
  const { locale } = useLocale();
  return <Suspense fallback={<Spinner label={locale === "ar" ? "جارٍ التحميل…" : "Loading…"} />}><LobbyInner /></Suspense>;
}
