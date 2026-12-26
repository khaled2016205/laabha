"use client";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useLocale } from "@/components/LocaleProvider";
import { useSfx } from "@/components/Sound";
import { ErrorNote, Header, Spinner, TeamPill, TimerRing } from "@/components/ui";
import { t, errText } from "@/lib/i18n";
import { emitAck, getSocket, type MatchState, type RoomState } from "@/lib/socket";

function GameInner() {
  const { locale } = useLocale();
  const { play } = useSfx();
  const params = useParams<{ code: string }>();
  const sp = useSearchParams();
  const code = String(params.code || "").toUpperCase();
  const playerId = sp.get("p") || "";
  const [state, setState] = useState<RoomState | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [online, setOnline] = useState(true);
  const [myPick, setMyPick] = useState<number | null>(null);
  const [answerSubmitted, setAnswerSubmitted] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportSent, setReportSent] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const lastQid = useRef<number | null>(null);

  useEffect(() => {
    let alive = true;
    const s = getSocket();
    const doJoin = async () => {
      const r = await emitAck<{ state: RoomState }>("room:join", { code, playerId: playerId || undefined, name: "Rejoining" });
      if (!alive) return;
      if (r.ok && r.state) { setState(r.state); setErr(null); } else setErr(errText(r.error?.code, locale));
    };
    doJoin();
    const onState = (st: RoomState) => { if (alive) setState(st); };
    const onErr = (e: { code: string }) => { if (alive) setErr(errText(e.code, locale)); };
    const onConnect = () => { setOnline(true); doJoin(); };
    const onDisconnect = () => setOnline(false);
    const onResolved = (r: { correct: boolean; how: string }) => { if (alive) { play(r.correct ? "correct" : "wrong"); } };
    s.on("state", onState); s.on("error-msg", onErr); s.on("connect", onConnect); s.on("disconnect", onDisconnect);
    const onTimeout = () => { if (alive) play("wrong"); };
    s.on("question:resolved", onResolved); s.on("question-timeout", onTimeout);
    return () => { alive = false; s.off("state", onState); s.off("error-msg", onErr); s.off("connect", onConnect); s.off("disconnect", onDisconnect); s.off("question:resolved", onResolved); s.off("question-timeout", onTimeout); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, playerId]);

  // ticking clock based on the SERVER deadline
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 200);
    return () => clearInterval(id);
  }, []);

  const match: MatchState | null = state?.match ?? null;
  const meId = state?.me || playerId;
  const me = state?.players.find((p) => p.id === meId);
  const myTeam = me?.team ?? 0;

  // reset local per-question state when the question changes
  const qid = match?.question?.question.id ?? null;
  useEffect(() => {
    if (qid !== lastQid.current) { lastQid.current = qid; setMyPick(null); setAnswerSubmitted(false); setReportSent(false); }
  }, [qid]);

  // play win sound on completion
  const finished = match?.status === "finished";
  useEffect(() => { if (finished) play("win"); }, [finished, play]);

  const act = useCallback(async (ev: string, payload?: unknown) => {
    const r = await emitAck(ev, payload);
    if (!r.ok) setErr(errText(r.error?.code, locale)); else setErr(null);
    return r;
  }, [locale]);

  if (!state || !match) {
    return (
      <>
        <Header home={false} />
        <main className="mx-auto max-w-3xl px-4 py-10">
          {err ? (<div className="card mx-auto max-w-md p-6 text-center"><ErrorNote msg={err} /><div className="mt-4"><Link href="/" className="btn-ghost">{t("res.home", locale)}</Link></div></div>) : <Spinner label={locale === "ar" ? "جارٍ تحميل المباراة…" : "Loading match…"} />}
        </main>
      </>
    );
  }

  if (match.status === "finished") {
    return (
      <>
        <Header home={false} />
        <Results match={match} myTeam={myTeam} online={online} />
      </>
    );
  }

  const activeTeam = match.activeTeam;
  const isMyTurn = myTeam === activeTeam;
  const q = match.question;
  // narrow flags: TS only lets a union member be narrowed through its own discriminant
  const stealingQ = q && q.phase === "stealing" ? q : null;
  const revealedQ = q && q.phase === "revealed" ? q : null;
  const answering = q?.phase === "answering";
  const stealing = stealingQ !== null;
  const revealed = revealedQ !== null;
  const canAnswer = answering ? isMyTurn : stealingQ !== null && myTeam === stealingQ.stealingTeam;
  const remaining = q ? Math.max(0, (q.endsAt - nowMs) / 1000) : 0;
  const totalSeconds = stealing ? Math.min(10, match.settings.answerSeconds) : match.settings.answerSeconds;

  const pickQuestion = async (questionId: number) => {
    if (!isMyTurn || q) return;
    play("click");
    await act("question:select", { questionId });
  };
  const submitAnswer = async (idx: number) => {
    if (!q || (!answering && !stealing) || !canAnswer || answerSubmitted || remaining <= 0) return;
    setMyPick(idx); setAnswerSubmitted(true);
    const result = await act("question:answer", { questionId: q.question.id, optionIndex: idx });
    if (!result.ok) { setMyPick(null); setAnswerSubmitted(false); }
  };
  const next = async () => { play("click"); await act("question:advance"); };

  return (
    <>
      <Header home={false}>
        <div className="hidden items-center gap-2 sm:flex">
          <span className="chip" dir="ltr">{match.roomCode}</span>
          {!online && <span className="chip border-teamred/60 bg-teamred/20 text-rose-100">{t("lobby.offline", locale)}</span>}
        </div>
      </Header>
      <main className="mx-auto max-w-5xl px-3 pb-24 pt-4">
        {/* scores */}
        <div className="mb-4 grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-4">
          <ScorePanel team={1} score={match.scores[1]} active={activeTeam === 1} mine={myTeam === 1} players={match.players.filter((p) => p.team === 1)} />
          <div className="text-center">
            <div className="text-xs font-extrabold text-white/50">VS</div>
          </div>
          <ScorePanel team={2} score={match.scores[2]} active={activeTeam === 2} mine={myTeam === 2} players={match.players.filter((p) => p.team === 2)} />
        </div>

        <div className="mb-4 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[.06] px-4 py-2 text-sm font-extrabold">
            <span>{t("board.turn", locale)}</span>
            <TeamPill team={activeTeam} />
            <span className="text-white/60">—</span>
            <span className={isMyTurn ? "text-gold" : "text-white/60"}>{isMyTurn ? t("board.yourTurn", locale) : t("board.waitTurn", locale)}</span>
          </div>
        </div>

        {/* board (hidden while a question is open on small screens) */}
        <section className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6 sm:gap-3" aria-label="board">
          {match.board.map((cat) => (
            <div key={cat.slug} className="card flex flex-col gap-2 p-2 sm:p-3">
              <div className="flex flex-col items-center gap-0.5 py-1 text-center">
                <span className="text-2xl">{cat.icon}</span>
                <span className="text-[11px] font-black leading-tight text-white/85 sm:text-xs">{cat.name}</span>
              </div>
              {cat.questions.map((qu) => (
                <button key={qu.id} type="button" disabled={qu.used || !isMyTurn || !!q} onClick={() => pickQuestion(qu.id)}
                  className={`tile grid place-items-center rounded-xl px-2 py-2.5 text-sm font-black tabular-nums ${qu.used ? "used" : isMyTurn && !q ? "bg-gold/15 text-gold border border-gold/40" : "bg-white/[.05] text-white/60 border border-white/10"}`}
                  aria-label={`${cat.name} ${qu.points}`}>
                  {qu.used ? "—" : qu.points}
                </button>
              ))}
            </div>
          ))}
        </section>

        {/* question overlay */}
        {q && (
          <div className="fixed inset-0 z-40 flex items-end justify-center bg-bg/80 p-3 backdrop-blur-md sm:items-center">
            <div className="card w-full max-w-2xl animate-pop p-4 sm:p-6" role="dialog" aria-modal="true">
              <div className="mb-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <TeamPill team={q.activeTeam} />
                  <span className="chip">💎 {q.question.points} {t("board.points", locale)}</span>
                </div>
                {answering || stealing ? <TimerRing remaining={remaining} total={totalSeconds} /> : revealedQ ? (
                  <span className={`badge-gold ${revealedQ.answerCorrect ? "border-emerald-400/60 bg-emerald-400/20 text-emerald-100" : "border-teamred/60 bg-teamred/20 text-rose-100"}`}>
                    {revealedQ.answerCorrect ? `✅ ${t("q.correct", locale)}` : revealedQ.timedOut ? `⏰ ${t("q.timeout", locale)}` : `✖ ${t("q.wrong", locale)}`}
                  </span>
                ) : null}
              </div>

              {q.question.img ? (
                <img src={`/qimg/${q.question.img}.svg`} alt="" className="mb-3 w-full rounded-2xl border border-white/10 bg-white/[.04]" width={320} height={180} />
              ) : null}
              <p className="mb-4 text-lg font-black leading-relaxed sm:text-xl">{q.question.prompt}</p>

              <div className="grid gap-2 sm:grid-cols-2">
                {q.question.options.map((opt, idx) => {
                  const isCorrect = revealedQ !== null && revealedQ.question.answer === idx;
                  const isChosenWrong = revealedQ !== null && myPick === idx && !isCorrect && revealedQ.answeredTeam === myTeam;
                  const disabled = revealed || !canAnswer || (!answering && !stealing) || remaining <= 0 || answerSubmitted;
                  return (
                    <button key={idx} type="button" disabled={disabled} onClick={() => submitAnswer(idx)}
                      className={`rounded-2xl border px-4 py-3 text-start text-sm font-extrabold transition sm:text-base ${isCorrect ? "border-emerald-400 bg-emerald-400/20 text-emerald-100"
                        : isChosenWrong ? "border-teamred bg-teamred/20 text-rose-100"
                          : answerSubmitted && myPick === idx ? "border-gold/50 bg-gold/10"
                            : "border-white/15 bg-white/[.05] hover:border-gold/60 hover:bg-gold/10"
                        } ${disabled && !revealed ? "opacity-60" : ""}`}>
                      <span className="me-2 inline-grid h-6 w-6 place-items-center rounded-full bg-white/10 text-xs">{[locale === "ar" ? "أ" : "A", locale === "ar" ? "ب" : "B", locale === "ar" ? "ج" : "C", locale === "ar" ? "د" : "D"][idx]}</span>
                      {opt}
                    </button>
                  );
                })}
              </div>

              {stealing ? (
                <p className="mt-3 text-center text-sm font-extrabold text-gold">
                  {locale === "ar"
                    ? (canAnswer ? "فرصة سرقة لك! أجب خلال 10 ثوانٍ" : "فرصة سرقة للفريق الآخر!")
                    : (canAnswer ? "Steal chance for your team! Answer within 10 seconds." : "Steal chance for the other team!")}
                </p>
              ) : null}
              {answering && !canAnswer ? <p className="mt-3 text-center text-sm text-white/65">{t("board.waitTurn", locale)}</p> : null}
              {stealing && !canAnswer ? <p className="mt-3 text-center text-sm text-white/65">{locale === "ar" ? "الفريق الآخر يحاول السرقة الآن — انتظر انتهاء الفرصة" : "The other team is trying to steal now — wait for their attempt"}</p> : null}
              {(answering || stealing) && canAnswer && !answerSubmitted ? (
                <p className="mt-3 text-center text-sm font-bold text-gold">{stealing ? (locale === "ar" ? "أجب خلال 10 ثوانٍ لسرقة السؤال!" : "Answer within 10 seconds to steal the question!") : t("q.answering", locale)}</p>
              ) : null}
              {revealedQ && !revealedQ.timedOut && revealedQ.answeredTeam != null ? (
                <p className={`mt-3 text-center text-sm font-extrabold ${revealedQ.answerCorrect ? "text-emerald-300" : "text-rose-300"}`}>
                  {revealedQ.answerCorrect
                    ? (revealedQ.stealingTeam ? (locale === "ar" ? "سرقة ناجحة! 🎉" : "Successfully stolen! 🎉") : t("q.correct", locale))
                    : t("q.wrong", locale)}
                </p>
              ) : null}

              {revealedQ && (
                <div className="mt-4 rounded-2xl border border-white/10 bg-white/[.04] p-4">
                  <div className="mb-1 text-sm font-black text-white/80">{t("q.answerIs", locale)} {" "}
                    <span className="text-emerald-300">{revealedQ.question.options[revealedQ.question.answer]}</span>
                  </div>
                  {revealedQ.question.explanation ? <p className="text-sm leading-relaxed text-white/70">{revealedQ.question.explanation}</p> : null}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex gap-2">
                      <button type="button" className="chip hover:border-gold/60" onClick={() => setReportOpen((v) => !v)}>{reportSent ? t("board.reported", locale) : t("board.report", locale)}</button>
                    </div>
                    {stealingQ && myTeam === stealingQ.stealingTeam && revealedQ.answerCorrect ? <span className="text-sm font-black text-emerald-300">+{q.question.points} {t("board.points", locale)}</span> : null}
                    {isMyTurn && revealedQ.stealingTeam === myTeam && !revealedQ.answerCorrect
                      ? <button type="button" className="btn-gold" onClick={() => { void act("question:pass"); }}>{t("q.continue", locale)}</button>
                      : isMyTurn ? <button type="button" className="btn-gold" onClick={next}>{t("q.continue", locale)}</button> : null}
                  </div>
                  {reportOpen && !reportSent && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {["wrong_answer", "typo", "offensive"].map((r) => (
                        <button key={r} type="button" className="chip hover:border-teamred/60" onClick={async () => { await act("question:report", { questionId: q.question.id, reason: r }); setReportSent(true); setReportOpen(false); }}>{r.replace("_", " ")}</button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        <ErrorNote msg={err} />
      </main>
    </>
  );
}

function ScorePanel({ team, score, active, mine, players }: { team: 1 | 2; score: number; active: boolean; mine: boolean; players: { id: string; name: string }[] }) {
  const { locale } = useLocale();
  const name = team === 1 ? t("res.blue", locale) : t("res.red", locale);
  return (
    <div className={`card p-3 transition sm:p-4 ${team === 1 ? "border-teamblue/40" : "border-teamred/40"} ${active ? "ring-2 ring-gold/70 shadow-gold" : ""} ${mine ? "bg-white/[.09]" : ""}`}>
      <div className="flex items-center justify-between gap-2">
        <TeamPill team={team} label={name} />
        {active && <span className="chip badge-gold !py-0.5 !text-[10px]">▶</span>}
      </div>
      <div className={`mt-2 text-3xl font-black tabular-nums sm:text-4xl ${team === 1 ? "text-blue-200" : "text-rose-200"}`} dir="ltr">{score}</div>
      <div className="mt-1 truncate text-[11px] text-white/55">{players.map((p) => p.name).join(" · ") || "—"}</div>
    </div>
  );
}

function Results({ match, myTeam, online }: { match: MatchState; myTeam: number; online: boolean }) {
  const { locale } = useLocale();
  const won = match.winnerTeam === 0 ? "tie" : match.winnerTeam === myTeam;
  const title = match.winnerTeam === 0 ? t("res.tie", locale)
    : t("res.win", locale, { t: match.winnerTeam === 1 ? t("res.blue", locale) : t("res.red", locale) });
  return (
    <main className="mx-auto max-w-2xl px-4 pb-20 pt-8">
      <div className={`card p-6 text-center animate-pop ${match.winnerTeam === 0 ? "border-white/20" : match.winnerTeam === 1 ? "border-teamblue/50" : "border-teamred/50"}`}>
        <div className="mb-2 text-5xl">{match.winnerTeam === 0 ? "🤝" : won === true ? "🏆" : "💪"}</div>
        <h1 className="title-glow mb-1 text-3xl font-black">{title}</h1>
        <p className="mb-5 text-sm text-white/60">{t("res.final", locale)}</p>
        <div className="grid grid-cols-2 gap-3">
          <div className={`rounded-2xl border p-4 ${match.winnerTeam === 1 ? "border-gold/70 bg-teamblue/15" : "border-teamblue/30 bg-teamblue/10"}`}>
            <TeamPill team={1} />
            <div className="mt-2 text-4xl font-black tabular-nums text-blue-100" dir="ltr">{match.scores[1]}</div>
          </div>
          <div className={`rounded-2xl border p-4 ${match.winnerTeam === 2 ? "border-gold/70 bg-teamred/15" : "border-teamred/30 bg-teamred/10"}`}>
            <TeamPill team={2} />
            <div className="mt-2 text-4xl font-black tabular-nums text-rose-100" dir="ltr">{match.scores[2]}</div>
          </div>
        </div>
        {!online && <p className="mt-3 text-xs text-rose-200">{t("lobby.offline", locale)}</p>}
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <Link href="/create" className="btn-gold">{t("res.again", locale)}</Link>
          <Link href="/" className="btn-ghost">{t("res.home", locale)}</Link>
        </div>
      </div>
    </main>
  );
}

export default function GamePage() {
  const { locale } = useLocale();
  return <Suspense fallback={<Spinner label={locale === "ar" ? "جارٍ التحميل…" : "Loading…"} />}><GameInner /></Suspense>;
}
