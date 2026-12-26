"use client";
// وضع «اللعب على نفس الجهاز»: فريقان يتناوبان على شاشة واحدة (تمرير الجهاز) — بدون إنترنت ولا Socket.IO.
// يستخدم بنك الأسئلة نفسه (lib/questions.ts) مع اختيار المجموعات وتنويع الأسئلة في كل مباراة.
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocale } from "@/components/LocaleProvider";
import { useSfx } from "@/components/Sound";
import { Header, TeamPill, TimerRing } from "@/components/ui";
import { t, type Locale } from "@/lib/i18n";
import { CATEGORIES, POINTS } from "@/lib/questions";

type Team = 1 | 2;
type Q = { id: string; prompt: string; options: string[]; answer: number; explanation: string; difficulty: number; points: number; img?: string };
type Tile = { id: string; q: Q; used: boolean };
type Col = { slug: string; name: string; icon: string; tiles: Tile[] };

type Phase = "answering" | "stealing" | "revealed";
type Active = {
  col: number; row: number;
  phase: Phase;
  activeTeam: Team;      // الفريق الذي يجيب الآن
  fromTeam: Team;        // الفريق الذي اختار السؤال
  endsAt: number;        // موعد انتهاء الوقت (ms)
  picked: number | null; // اختيار الفريق المُجيب
  correct: boolean | null;
  timedOut: boolean;
  stealAttempted: boolean;
};

function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/** يبني لوحة من المجموعات المختارة: 6 أسئلة عشوائية (موزّعة 2/2/2 على الصعوبات) لكل مجموعة. */
function buildBoard(selected: string[], locale: Locale): Col[] {
  const cols: Col[] = [];
  for (const slug of selected) {
    const cat = CATEGORIES.find((c) => c.slug === slug);
    if (!cat) continue;
    const pool = cat.questions[locale] || [];
    // 2 من كل صعوبة (أو أقل إن لم تتوفر) ثم يكمل من البقية — تنويع بين المباريات
    const byDiff: Record<number, typeof pool> = { 1: [], 2: [], 3: [] };
    for (const q of pool) (byDiff[q.difficulty] || byDiff[1]).push(q);
    const picked: typeof pool = [];
    for (const d of [1, 2, 3]) picked.push(...shuffle(byDiff[d]).slice(0, 2));
    const rest = shuffle(pool.filter((q) => !picked.includes(q)));
    while (picked.length < 6 && rest.length) picked.push(rest.shift()!);
    picked.sort((a, b) => a.difficulty - b.difficulty);
    cols.push({
      slug: cat.slug, name: locale === "en" ? cat.en : cat.ar, icon: cat.icon,
      tiles: picked.slice(0, 6).map((q, i) => ({
        id: `${cat.slug}:${q.slug}:${i}`, used: false,
        q: { id: `${cat.slug}:${q.slug}`, prompt: q.prompt, options: q.options, answer: q.answer, explanation: q.explanation, difficulty: q.difficulty, points: POINTS[q.difficulty] || 100, img: (q as { img?: string }).img },
      })),
    });
  }
  return cols;
}

const pickRandomCats = (n = 4) => shuffle(CATEGORIES.map((c) => c.slug)).slice(0, Math.max(1, Math.min(n, CATEGORIES.length)));

export default function LocalPage() {
  const { locale, toggle } = useLocale();
  const { play } = useSfx();
  const ar = locale === "ar";

  // ---------- إعداد المباراة ----------
  const [t1, setT1] = useState("");
  const [t2, setT2] = useState("");
  const [qLang, setQLang] = useState<Locale>(locale);
  const [seconds, setSeconds] = useState(30);
  const [steal, setSteal] = useState(true);
  const [cats, setCats] = useState<string[]>(() => CATEGORIES.map((c) => c.slug));
  const [boardSize, setBoardSize] = useState(6); // عدد المجموعات في اللوحة

  const [screen, setScreen] = useState<"setup" | "board" | "done">("setup");
  const [board, setBoard] = useState<Col[]>([]);
  const [scores, setScores] = useState<{ 1: number; 2: number }>({ 1: 0, 2: 0 });
  const [turn, setTurn] = useState<Team>(1);
  const [active, setActive] = useState<Active | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [passTo, setPassTo] = useState<Team | null>(null); // شاشة تمرير الجهاز قبل الدور

  const teamName = useCallback((tm: Team) => (tm === 1 ? (t1.trim() || t("local.team1", locale)) : (t2.trim() || t("local.team2", locale))), [t1, t2, locale]);

  // ساعة كل 200ms أثناء وجود سؤال
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(id);
  }, [active]);

  const remaining = active ? Math.max(0, (active.endsAt - now) / 1000) : 0;
  const totalSeconds = active ? (active.phase === "stealing" ? Math.min(10, seconds) : seconds) : seconds;

  // إنتهاء الوقت
  const timeUp = useCallback((a: Active) => {
    if (a.phase === "answering") {
      if (steal) {
        const other: Team = a.activeTeam === 1 ? 2 : 1;
        setActive({ ...a, phase: "stealing", activeTeam: other, endsAt: Date.now() + Math.min(10, seconds) * 1000, picked: null, stealAttempted: true });
        play("wrong");
      } else {
        setActive({ ...a, phase: "revealed", correct: false, timedOut: true });
        play("wrong");
      }
    } else if (a.phase === "stealing") {
      setActive({ ...a, phase: "revealed", correct: false, timedOut: true });
      play("wrong");
    }
  }, [steal, seconds, play]);

  const activeRef = useRef<Active | null>(null);
  activeRef.current = active;
  useEffect(() => {
    if (!active || (active.phase !== "answering" && active.phase !== "stealing")) return;
    if (remaining > 0) return;
    const a = activeRef.current;
    if (a && a.phase === active.phase) timeUp(a);
  }, [remaining, active, timeUp]);

  const startGame = () => {
    const pool = cats.length ? cats : CATEGORIES.map((c) => c.slug);
    // اللوحة تعرض boardSize مجموعة عشوائية من المجموعة المختارة (تنويع في كل مباراة)
    const chosen = pool.length > boardSize ? shuffle(pool).slice(0, boardSize) : shuffle(pool);
    setBoard(buildBoard(chosen, qLang));
    setScores({ 1: 0, 2: 0 });
    setTurn(1);
    setActive(null);
    setPassTo(1);
    setScreen("board");
    play("click");
  };

  const pick = (col: number, row: number) => {
    if (active || passTo) return;
    const tile = board[col]?.tiles[row];
    if (!tile || tile.used) return;
    play("click");
    setActive({
      col, row, phase: "answering", activeTeam: turn, fromTeam: turn,
      endsAt: Date.now() + seconds * 1000, picked: null, correct: null, timedOut: false, stealAttempted: false,
    });
  };

  const answer = (idx: number) => {
    setActive((a) => {
      if (!a || a.picked !== null) return a;
      const col = board[a.col], tile = col?.tiles[a.row];
      if (!tile) return a;
      const ok = idx === tile.q.answer;
      if (ok) {
        setScores((s) => ({ ...s, [a.activeTeam]: s[a.activeTeam] + tile.q.points }));
        play("correct");
        return { ...a, picked: idx, correct: true, phase: "revealed" };
      }
      play("wrong");
      if (a.phase === "answering" && steal) {
        const other: Team = a.activeTeam === 1 ? 2 : 1;
        return { ...a, picked: idx, correct: false, phase: "stealing", activeTeam: other, endsAt: Date.now() + Math.min(10, seconds) * 1000, stealAttempted: true };
      }
      return { ...a, picked: idx, correct: false, phase: "revealed" };
    });
  };

  // تمرير السرقة: الفريق الآخر يرفض المحاولة
  const passSteal = () => setActive((a) => (a ? { ...a, phase: "revealed", correct: false, timedOut: true } : a));

  const continueTurn = () => {
    if (!active) return;
    play("click");
    setBoard((b) => b.map((c, ci) => ci === active.col ? { ...c, tiles: c.tiles.map((tl, ri) => ri === active.row ? { ...tl, used: true } : tl) } : c));
    const usedAll = board.every((c, ci) => c.tiles.every((tl, ri) => tl.used || (ci === active.col && ri === active.row)));
    setActive(null);
    if (usedAll) { setScreen("done"); play("win"); return; }
    const next: Team = active.activeTeam === 1 ? 2 : 1;
    setTurn(next);
    setPassTo(next);
  };

  const selectedTile = active ? board[active.col]?.tiles[active.row] : null;

  // ---------- شاشة الإعداد ----------
  if (screen === "setup") {
    return (
      <>
        <Header home={false}>
          <Link href="/" className="chip hover:border-gold/60">{t("back", locale)}</Link>
        </Header>
        <main className="mx-auto max-w-lg px-4 pb-16 pt-6">
          <h1 className="mb-1 text-2xl font-black">📱 {t("local.title", locale)}</h1>
          <p className="mb-6 text-sm text-white/60">{t("local.sub", locale)}</p>

          <div className="card space-y-4 p-5">
            <Field label={t("local.team1", locale)}>
              <input className="input" value={t1} onChange={(e) => setT1(e.target.value)} maxLength={20} placeholder={ar ? "مثال: الفهود" : "e.g. Cheetahs"} aria-label={t("local.team1", locale)} />
            </Field>
            <Field label={t("local.team2", locale)}>
              <input className="input" value={t2} onChange={(e) => setT2(e.target.value)} maxLength={20} placeholder={ar ? "مثال: النسور" : "e.g. Eagles"} aria-label={t("local.team2", locale)} />
            </Field>

            <Field label={ar ? "لغة الأسئلة" : "Question language"}>
              <div className="grid grid-cols-2 gap-2">
                <Toggle active={qLang === "ar"} onClick={() => setQLang("ar")}>العربية</Toggle>
                <Toggle active={qLang === "en"} onClick={() => setQLang("en")}>English</Toggle>
              </div>
            </Field>

            <Field label={ar ? "المجموعات — " + CATEGORIES.length + " تصنيفًا جاهزًا (اختر ما تريد)" : "Categories — " + CATEGORIES.length + " ready topics (pick any)"}>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => setCats(CATEGORIES.map((c) => c.slug))} className={"chip " + (cats.length === CATEGORIES.length ? "border-gold text-gold" : "")}>{ar ? "الكل" : "All"}</button>
                <button type="button" onClick={() => setCats(pickRandomCats(6))} className="chip">🎲 {ar ? "عشوائي" : "Random"}</button>
                <button type="button" onClick={() => setCats([])} className="chip">{ar ? "مسح" : "Clear"}</button>
                <span className="chip">{ar ? "المختار:" : "Selected:"} {cats.length}</span>
              </div>
              <div className="mt-2 max-h-56 overflow-y-auto rounded-2xl border border-white/10 p-2">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {CATEGORIES.map((c) => {
                    const on = cats.includes(c.slug);
                    return (
                      <button key={c.slug} type="button" aria-pressed={on} onClick={() => setCats((x) => on ? x.filter((s) => s !== c.slug) : [...x, c.slug])}
                        className={"rounded-xl border px-2 py-2 text-start text-xs font-extrabold transition " + (on ? "border-gold bg-gold/15 text-gold" : "border-white/15 bg-white/[.04] text-white/70")}>
                        {c.icon} {qLang === "en" ? c.en : c.ar}
                      </button>
                    );
                  })}
                </div>
              </div>
              <p className="mt-2 text-xs text-white/50">{ar ? "اختر مجموعة (أو دعها كلها) — كل مباراة تختار عشوائيًا عددًا من المجموعات بأسئلتها." : "Pick a pool (or keep all) — each match randomly draws topics from it."}</p>
            </Field>

            <Field label={ar ? "عدد المجموعات في اللوحة" : "Topics per board"}>
              <div className="grid grid-cols-3 gap-2">
                {[4, 6, 8].map((n) => (
                  <Toggle key={n} active={boardSize === n} onClick={() => setBoardSize(n)}>{n} {ar ? "مجموعة" : "topics"}</Toggle>
                ))}
              </div>
              <p className="mt-2 text-xs text-white/50">{ar ? "اللوحة: " + Math.min(boardSize, Math.max(1, cats.length)) + " مجموعات × 6 أسئلة = " + Math.min(boardSize, Math.max(1, cats.length)) * 6 + " سؤالًا." : "Board: " + Math.min(boardSize, Math.max(1, cats.length)) + " topics × 6 questions = " + Math.min(boardSize, Math.max(1, cats.length)) * 6 + " questions."}</p>
            </Field>

            <Field label={t("create.timer", locale)}>
              <div className="flex items-center gap-3">
                <input type="range" min={10} max={60} step={5} value={seconds} onChange={(e) => setSeconds(Number(e.target.value))} className="w-full accent-gold" aria-label={t("create.timer", locale)} />
                <span className="w-14 rounded-xl bg-white/10 px-2 py-1 text-center font-black tabular-nums text-gold">{seconds}s</span>
              </div>
            </Field>

            <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-white/10 bg-white/[.04] px-4 py-3 text-sm font-bold">
              <input type="checkbox" checked={steal} onChange={(e) => setSteal(e.target.checked)} className="h-5 w-5 accent-gold" />
              {t("create.steal", locale)}
            </label>

            <button type="button" onClick={startGame} disabled={cats.length === 0} className="btn-gold w-full text-lg disabled:opacity-50">{t("local.start", locale)}</button>
            <button type="button" onClick={toggle} className="chip w-full justify-center">{t("lang", locale)}</button>
          </div>
        </main>
      </>
    );
  }

  // ---------- شاشة النهاية ----------
  if (screen === "done") {
    const winner: 0 | Team = scores[1] === scores[2] ? 0 : scores[1] > scores[2] ? 1 : 2;
    const title = winner === 0 ? t("res.tie", locale) : `${teamName(winner)} ${ar ? "يفوز! 🏆" : "wins! 🏆"}`;
    return (
      <>
        <Header home={false} />
        <main className="mx-auto max-w-2xl px-4 pb-20 pt-8">
          <div className={`card p-6 text-center animate-pop ${winner === 0 ? "border-white/20" : winner === 1 ? "border-teamblue/50" : "border-teamred/50"}`}>
            <div className="mb-2 text-5xl">{winner === 0 ? "🤝" : "🏆"}</div>
            <h1 className="title-glow mb-1 text-3xl font-black">{title}</h1>
            <p className="mb-5 text-sm text-white/60">{t("res.final", locale)}</p>
            <div className="grid grid-cols-2 gap-3">
              <div className={`rounded-2xl border p-4 ${winner === 1 ? "border-gold/70 bg-teamblue/15" : "border-teamblue/30 bg-teamblue/10"}`}>
                <TeamPill team={1} label={teamName(1)} />
                <div className="mt-2 text-4xl font-black tabular-nums text-blue-100" dir="ltr">{scores[1]}</div>
              </div>
              <div className={`rounded-2xl border p-4 ${winner === 2 ? "border-gold/70 bg-teamred/15" : "border-teamred/30 bg-teamred/10"}`}>
                <TeamPill team={2} label={teamName(2)} />
                <div className="mt-2 text-4xl font-black tabular-nums text-rose-100" dir="ltr">{scores[2]}</div>
              </div>
            </div>
            <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
              <button type="button" className="btn-gold" onClick={() => { setScreen("setup"); setActive(null); setPassTo(null); }}>{t("res.again", locale)}</button>
              <Link href="/" className="btn-ghost">{t("res.home", locale)}</Link>
            </div>
          </div>
        </main>
      </>
    );
  }

  // ---------- شاشة تمرير الجهاز ----------
  if (passTo && !active) {
    return (
      <>
        <Header home={false} />
        <main className="mx-auto grid min-h-[70vh] max-w-lg place-items-center px-4">
          <div className="card w-full p-8 text-center animate-pop">
            <div className="mb-3 text-5xl">{passTo === 1 ? "🔵" : "🔴"}</div>
            <p className="mb-1 text-sm text-white/60">{t("local.pass", locale)}</p>
            <h1 className={`mb-1 text-3xl font-black ${passTo === 1 ? "text-blue-200" : "text-rose-200"}`}>{teamName(passTo)}</h1>
            <p className="mb-6 text-sm text-white/60">{t("local.yourPick", locale)}</p>
            <button type="button" className="btn-gold w-full text-lg" onClick={() => { setPassTo(null); play("click"); }}>{t("local.passBtn", locale)}</button>
          </div>
        </main>
      </>
    );
  }

  // ---------- شاشة اللوحة ----------
  const q = selectedTile?.q;
  const canAnswer = !!active && active.picked === null;
  const revealed = active?.phase === "revealed";
  const cols = board.length;

  return (
    <>
      <Header home={false}>
        <button type="button" className="chip hover:border-gold/60" onClick={() => { if (confirm(ar ? "إنهاء المباراة؟" : "End the match?")) { setScreen("setup"); setActive(null); setPassTo(null); } }}>{t("back", locale)}</button>
      </Header>
      <main className="mx-auto max-w-5xl px-3 pb-24 pt-4">
        {/* scores */}
        <div className="mb-4 grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-4">
          <ScoreCard team={1} name={teamName(1)} score={scores[1]} active={turn === 1} />
          <div className="text-center text-xs font-extrabold text-white/50">VS</div>
          <ScoreCard team={2} name={teamName(2)} score={scores[2]} active={turn === 2} />
        </div>

        <div className="mb-4 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[.06] px-4 py-2 text-sm font-extrabold">
            <span>{t("local.turn", locale)}</span>
            <TeamPill team={turn} label={teamName(turn)} />
            <span className="text-gold">— {t("local.yourPick", locale)}</span>
          </div>
        </div>

        <section className="grid gap-2 sm:gap-3" style={{ gridTemplateColumns: `repeat(${Math.min(cols, 3)}, minmax(0, 1fr))` }} aria-label="board">
          {board.map((cat, ci) => (
            <div key={cat.slug} className="card flex flex-col gap-2 p-2 sm:p-3">
              <div className="flex flex-col items-center gap-0.5 py-1 text-center">
                <span className="text-2xl">{cat.icon}</span>
                <span className="text-[11px] font-black leading-tight text-white/85 sm:text-xs">{cat.name}</span>
              </div>
              {cat.tiles.map((qu, ri) => (
                <button key={qu.id} type="button" disabled={qu.used || !!active || !!passTo} onClick={() => pick(ci, ri)}
                  className={`tile grid place-items-center rounded-xl px-2 py-2.5 text-sm font-black tabular-nums ${qu.used ? "used" : !active ? "bg-gold/15 text-gold border border-gold/40" : "bg-white/[.05] text-white/60 border border-white/10"}`}
                  aria-label={`${cat.name} ${qu.q.points}`}>
                  {qu.used ? "—" : qu.q.points}
                </button>
              ))}
            </div>
          ))}
        </section>

        {active && q && (
          <div className="fixed inset-0 z-40 flex items-end justify-center bg-bg/80 p-3 backdrop-blur-md sm:items-center">
            <div className="card w-full max-w-2xl animate-pop p-4 sm:p-6" role="dialog" aria-modal="true">
              <div className="mb-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <TeamPill team={active.activeTeam} label={teamName(active.activeTeam)} />
                  <span className="chip">💎 {q.points} {t("board.points", locale)}</span>
                </div>
                {active.phase !== "revealed" ? <TimerRing remaining={remaining} total={totalSeconds} /> : (
                  <span className={`badge-gold ${active.correct ? "border-emerald-400/60 bg-emerald-400/20 text-emerald-100" : "border-teamred/60 bg-teamred/20 text-rose-100"}`}>
                    {active.correct ? `✅ ${t("q.correct", locale)}` : active.timedOut ? `⏰ ${t("q.timeout", locale)}` : `✖ ${t("q.wrong", locale)}`}
                  </span>
                )}
              </div>

              {q.img ? <img src={`/qimg/${q.img}.svg`} alt="" className="mb-3 w-full max-w-xs rounded-2xl border border-white/10 bg-white/[.04]" width={320} height={180} /> : null}
              <p className="mb-4 text-lg font-black leading-relaxed sm:text-xl">{q.prompt}</p>

              <div className="grid gap-2 sm:grid-cols-2">
                {q.options.map((opt, idx) => {
                  const isCorrect = revealed && q.answer === idx;
                  const isChosenWrong = revealed && active.picked === idx && !isCorrect;
                  const disabled = revealed || !canAnswer || remaining <= 0 || (active.phase === "stealing" && active.stealAttempted && active.picked !== null);
                  return (
                    <button key={idx} type="button" disabled={disabled} onClick={() => answer(idx)}
                      className={`rounded-2xl border px-4 py-3 text-start text-sm font-extrabold transition sm:text-base ${isCorrect ? "border-emerald-400 bg-emerald-400/20 text-emerald-100"
                        : isChosenWrong ? "border-teamred bg-teamred/20 text-rose-100"
                          : active.picked === idx ? "border-gold/50 bg-gold/10"
                            : "border-white/15 bg-white/[.05] hover:border-gold/60 hover:bg-gold/10"
                        } ${disabled && !revealed ? "opacity-60" : ""}`}>
                      <span className="me-2 inline-grid h-6 w-6 place-items-center rounded-full bg-white/10 text-xs">{[ar ? "أ" : "A", ar ? "ب" : "B", ar ? "ج" : "C", ar ? "د" : "D"][idx]}</span>
                      {opt}
                    </button>
                  );
                })}
              </div>

              {active.phase === "stealing" && (
                <p className="mt-3 text-center text-sm font-extrabold text-gold">{t("local.steal", locale)}</p>
              )}
              {active.phase === "answering" && <p className="mt-3 text-center text-sm font-bold text-gold">{t("q.answering", locale)}</p>}

              {revealed && (
                <div className="mt-4 rounded-2xl border border-white/10 bg-white/[.04] p-4">
                  <div className="mb-1 text-sm font-black text-white/80">{t("q.answerIs", locale)}{" "}
                    <span className="text-emerald-300">{q.options[q.answer]}</span>
                  </div>
                  {q.explanation ? <p className="text-sm leading-relaxed text-white/70">{q.explanation}</p> : null}
                  {active.stealAttempted && active.correct ? <p className="mt-2 text-sm font-black text-emerald-300">🎉 {t("local.stealSuccess", locale)} +{q.points}</p> : null}
                  {active.phase === "revealed" && active.stealAttempted && !active.correct && !active.timedOut ? <p className="mt-2 text-sm font-black text-rose-300">{t("local.stealFailed", locale)}</p> : null}
                  <div className="mt-4 flex justify-end">
                    <button type="button" className="btn-gold" onClick={continueTurn}>{t("q.continue", locale)}</button>
                  </div>
                </div>
              )}

              {active.phase === "stealing" && active.picked !== null && (
                <div className="mt-4 flex justify-end">
                  <button type="button" className="chip" onClick={passSteal}>{t("local.stealPass", locale)}</button>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="block">
      <span className="mb-1.5 block text-sm font-extrabold text-white/80">{label}</span>
      {children}
    </div>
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

function ScoreCard({ team, name, score, active }: { team: Team; name: string; score: number; active: boolean }) {
  return (
    <div className={`card p-3 transition sm:p-4 ${team === 1 ? "border-teamblue/40" : "border-teamred/40"} ${active ? "ring-2 ring-gold/70 shadow-gold" : ""}`}>
      <div className="flex items-center justify-between gap-2">
        <TeamPill team={team} label={name} />
        {active && <span className="chip badge-gold !py-0.5 !text-[10px]">▶</span>}
      </div>
      <div className={`mt-2 text-3xl font-black tabular-nums sm:text-4xl ${team === 1 ? "text-blue-200" : "text-rose-200"}`} dir="ltr">{score}</div>
    </div>
  );
}
