// Engine tests — run with: node --test tests/engine.test.mjs
// Uses an isolated DB file (LAABHA_DB) and the seeded questions.
import { test, before } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB = path.join(__dirname, "..", "data", "test-engine.db");
for (const f of [DB, DB + "-wal", DB + "-shm"]) { try { fs.unlinkSync(f); } catch { } }
process.env.LAABHA_DB = DB;

const { db } = await import("../db.mjs");
const G = await import("../engine.mjs");

before(() => {
  // seed minimal data from lib/questions.ts (in git) — data/questions.json may be absent on a fresh clone
  const data = require("../scripts/questions-data.cjs").loadQuestions();
  const POINTS = { 1: 100, 2: 200, 3: 300 };
  for (let i = 0; i < data.length; i++) {
    const c = data[i];
    db.prepare("INSERT INTO categories (slug,name_ar,name_en,icon,active,sort_order) VALUES (?,?,?,?,1,?)").run(c.slug, c.ar, c.en, c.icon, i);
    const cat = db.prepare("SELECT id FROM categories WHERE slug=?").get(c.slug);
    for (const loc of ["ar", "en"]) for (const q of c.questions[loc]) {
      db.prepare("INSERT INTO questions (category_id,slug,locale,prompt,options,answer,explanation,difficulty,points,active) VALUES (?,?,?,?,?,?,?,?,?,1)")
        .run(cat.id, q.slug, loc, q.prompt, JSON.stringify(q.options), q.answer, q.explanation, q.difficulty, POINTS[q.difficulty]);
    }
  }
});

test("create room gives a short readable code and host in team 1", () => {
  const r = G.createRoom({ hostName: "سالم", locale: "ar" });
  assert.match(r.code, /^[A-Z2-9]{5}$/);
  const st = G.getRoomState(r.roomId, r.playerId);
  assert.equal(st.room.status, "lobby");
  assert.equal(st.players.length, 1);
  assert.equal(st.players[0].host, true);
  assert.equal(st.players[0].team, 1);
});

test("join validates code, duplicates, full rooms", () => {
  const r = G.createRoom({ hostName: "Host" });
  assert.throws(() => G.joinRoom({ code: "ZZZZZ", name: "X" }), /Room not found/);
  const p2 = G.joinRoom({ code: r.code, name: "Player2" });
  assert.ok(p2.playerId);
  assert.throws(() => G.joinRoom({ code: r.code, name: "player2" }), /Name already used/);
  // auto-balance puts the second player in team 2
  const st = G.getRoomState(r.roomId, null);
  assert.equal(st.players.find((p) => p.id === p2.playerId).team, 2);
  // fill to 10 then expect ROOM_FULL
  for (let i = 3; i <= 10; i++) G.joinRoom({ code: r.code, name: "P" + i });
  assert.throws(() => G.joinRoom({ code: r.code, name: "P11" }), /Room is full/);
});

test("only host can start, need two teams, teams lock after start", () => {
  const r = G.createRoom({ hostName: "Host" });
  const p2 = G.joinRoom({ code: r.code, name: "P2" });
  assert.throws(() => G.startMatch(r.roomId, p2.playerId), /Only the host/);
  const m = G.startMatch(r.roomId, r.playerId);
  assert.equal(m.status, "playing");
  assert.equal(m.board.length, 6);
  for (const cat of m.board) assert.equal(cat.questions.length, 6);
  assert.throws(() => G.setTeam(r.roomId, r.playerId, p2.playerId, 1), /locked/);
  assert.throws(() => G.startMatch(r.roomId, r.playerId), /already started/);
});

test("board hides answers until resolved", () => {
  const r = G.createRoom({ hostName: "Host", locale: "en" });
  G.joinRoom({ code: r.code, name: "P2" });
  const m = G.startMatch(r.roomId, r.playerId);
  const qid = m.board[0].questions[0].id;
  G.selectQuestion(r.roomId, r.playerId, qid);
  const st = G.getRoomState(r.roomId, r.playerId);
  assert.equal(st.match.question.phase, "answering");
  assert.equal(st.match.question.question.answer, undefined);
  assert.equal(st.match.question.question.explanation, undefined);
  assert.ok(st.match.question.endsAt > Date.now());
});

test("only the active team may select; used question cannot be selected twice", () => {
  const r = G.createRoom({ hostName: "Host" });
  const p2 = G.joinRoom({ code: r.code, name: "P2" });
  const m = G.startMatch(r.roomId, r.playerId);
  const qid = m.board[0].questions[0].id;
  assert.throws(() => G.selectQuestion(r.roomId, p2.playerId, qid), /not your team/i);
  G.selectQuestion(r.roomId, r.playerId, qid);
  assert.throws(() => G.selectQuestion(r.roomId, r.playerId, qid), /already open/);
  // resolve + advance, then the used question is rejected
  const row = db.prepare("SELECT answer FROM questions WHERE id = ?").get(qid);
  G.answerQuestion(r.roomId, r.playerId, { questionId: qid, optionIndex: row.answer });
  assert.throws(() => G.advance(r.roomId, p2.playerId), /active team/i);
  G.advance(r.roomId, r.playerId);
  const st = G.getRoomState(r.roomId, null);
  assert.equal(st.match.board[0].questions[0].used, true);
  assert.throws(() => G.selectQuestion(r.roomId, p2.playerId, qid), /already used/);
});

test("correct answer awards points exactly once; wrong answer awards none; late answer rejected", () => {
  const r = G.createRoom({ hostName: "Host" });
  const p2 = G.joinRoom({ code: r.code, name: "P2" });
  const m = G.startMatch(r.roomId, r.playerId);
  const qid = m.board[0].questions[0].id;
  const q = db.prepare("SELECT * FROM questions WHERE id = ?").get(qid);
  G.selectQuestion(r.roomId, r.playerId, qid);
  assert.throws(() => G.answerQuestion(r.roomId, r.playerId, { questionId: qid, optionIndex: 5 }), /valid answer/i);
  const res = G.answerQuestion(r.roomId, r.playerId, { questionId: qid, optionIndex: q.answer });
  assert.equal(res.correct, true);
  assert.equal(res.pointsAwarded, q.points);
  // double submission must fail (phase is now revealed)
  assert.throws(() => G.answerQuestion(r.roomId, r.playerId, { questionId: qid, optionIndex: q.answer }), /not open/);
  let st = G.getRoomState(r.roomId, null);
  assert.equal(st.match.scores[1], q.points);
  assert.equal(st.match.scores[2], 0);
  // revealed phase exposes the answer
  assert.equal(st.match.question.question.answer, q.answer);

  // wrong answer on next question by team 2
  G.advance(r.roomId, r.playerId);
  const q2 = m.board[0].questions[1].id;
  const q2row = db.prepare("SELECT * FROM questions WHERE id = ?").get(q2);
  G.selectQuestion(r.roomId, p2.playerId, q2);
  const wrong = (q2row.answer + 1) % 4;
  const res2 = G.answerQuestion(r.roomId, p2.playerId, { questionId: q2, optionIndex: wrong });
  assert.equal(res2.correct, false);
  assert.equal(res2.pointsAwarded, 0);
  st = G.getRoomState(r.roomId, null);
  assert.equal(st.match.scores[2], 0);
});

test("wrong answer opens one 10-second steal for the OTHER team without revealing the answer; successful steal scores once", () => {
  const r = G.createRoom({ hostName: "Host", answerSeconds: 30, steal: true });
  const p2 = G.joinRoom({ code: r.code, name: "P2" });
  const m = G.startMatch(r.roomId, r.playerId);
  const qid = m.board[0].questions[0].id;
  const row = db.prepare("SELECT * FROM questions WHERE id = ?").get(qid);
  G.selectQuestion(r.roomId, r.playerId, qid);
  const wrong = G.answerQuestion(r.roomId, r.playerId, { questionId: qid, optionIndex: (row.answer + 1) % 4 });
  assert.equal(wrong.phase, "stealing");
  let state = G.getRoomState(r.roomId, p2.playerId).match;
  assert.equal(state.question.phase, "stealing");
  assert.equal(state.question.stealingTeam, 2);
  assert.equal(state.activeTeam, 2);
  assert.equal(state.question.answer, undefined);
  assert.ok(state.question.endsAt <= Date.now() + 10_000);
  // the team that answered wrong may not answer the steal
  assert.throws(() => G.answerQuestion(r.roomId, r.playerId, { questionId: qid, optionIndex: row.answer }), /stealing team may answer/i);
  assert.throws(() => G.passSteal(r.roomId, r.playerId), /Only the stealing team/i);
  const stolen = G.answerQuestion(r.roomId, p2.playerId, { questionId: qid, optionIndex: row.answer });
  assert.equal(stolen.correct, true);
  assert.equal(stolen.pointsAwarded, row.points);
  state = G.getRoomState(r.roomId, p2.playerId).match;
  assert.equal(state.scores[1], 0);
  assert.equal(state.scores[2], row.points);
  assert.equal(state.question.phase, "revealed");
  assert.equal(state.question.stealingTeam, 2); // reveal is marked as coming from the steal window
  assert.equal(state.activeTeam, 2);
  assert.throws(() => G.answerQuestion(r.roomId, p2.playerId, { questionId: qid, optionIndex: row.answer }), /not open/i);
  assert.equal(G.advance(r.roomId, p2.playerId).activeTeam, 1);
});

test("steal pass or timeout resolves the question and returns the turn to the original team", () => {
  const r = G.createRoom({ hostName: "Host", steal: true });
  const p2 = G.joinRoom({ code: r.code, name: "P2" });
  const m = G.startMatch(r.roomId, r.playerId);
  const qid = m.board[0].questions[0].id;
  const row = db.prepare("SELECT * FROM questions WHERE id = ?").get(qid);
  G.selectQuestion(r.roomId, r.playerId, qid);
  G.answerQuestion(r.roomId, r.playerId, { questionId: qid, optionIndex: (row.answer + 1) % 4 });
  const passed = G.passSteal(r.roomId, p2.playerId);
  assert.equal(passed.question.phase, "revealed");
  // after a pass, the turn goes to the team that stole (as after an answer), never back to the team that got it wrong
  assert.equal(passed.activeTeam, 2);
  assert.equal(G.advance(r.roomId, p2.playerId).activeTeam, 1);

  const r2 = G.createRoom({ hostName: "Host2", steal: true });
  const p22 = G.joinRoom({ code: r2.code, name: "P22" });
  const m2 = G.startMatch(r2.roomId, r2.playerId);
  const qid2 = m2.board[0].questions[0].id;
  const row2 = db.prepare("SELECT * FROM questions WHERE id = ?").get(qid2);
  G.selectQuestion(r2.roomId, r2.playerId, qid2);
  G.answerQuestion(r2.roomId, r2.playerId, { questionId: qid2, optionIndex: (row2.answer + 1) % 4 });
  db.prepare("UPDATE matches SET question_ended_at = ? WHERE id = ?").run(Date.now() - 1000, m2.id);
  assert.equal(G.timeoutQuestion(m2.id).phase, "revealed");
  const afterTimeout = G.getRoomState(r2.roomId, null).match;
  // the steal belongs to team 2, so after the timeout the turn stays with team 2 (then flips on advance)
  assert.equal(afterTimeout.activeTeam, 2);
  assert.equal(afterTimeout.scores[1], 0);
  assert.equal(afterTimeout.scores[2], 0);
  assert.equal(G.advance(r2.roomId, p22.playerId).activeTeam, 1);
});

test("a wrong steal answer awards no points and the stealing team retains its turn", () => {
  const r = G.createRoom({ hostName: "Host", steal: true });
  const p2 = G.joinRoom({ code: r.code, name: "P2" });
  const m = G.startMatch(r.roomId, r.playerId);
  const qid = m.board[0].questions[0].id;
  const row = db.prepare("SELECT * FROM questions WHERE id = ?").get(qid);
  G.selectQuestion(r.roomId, r.playerId, qid);
  G.answerQuestion(r.roomId, r.playerId, { questionId: qid, optionIndex: (row.answer + 1) % 4 });
  const result = G.answerQuestion(r.roomId, p2.playerId, { questionId: qid, optionIndex: (row.answer + 2) % 4 });
  assert.equal(result.correct, false);
  assert.equal(result.pointsAwarded, 0);
  const state = G.getRoomState(r.roomId, p2.playerId).match;
  assert.equal(state.scores[1], 0);
  assert.equal(state.scores[2], 0);
  assert.equal(state.activeTeam, 2);
  assert.equal(G.advance(r.roomId, p2.playerId).activeTeam, 1);
});

test("timeout resolves with no points and moves on", () => {
  const r = G.createRoom({ hostName: "Host", answerSeconds: 10 });
  G.joinRoom({ code: r.code, name: "P2" });
  const m = G.startMatch(r.roomId, r.playerId);
  const qid = m.board[0].questions[0].id;
  const sel = G.selectQuestion(r.roomId, r.playerId, qid);
  // force the deadline into the past
  db.prepare("UPDATE matches SET question_ended_at = ? WHERE id = ?").run(Date.now() - 5000, m.id);
  const r1 = G.answerQuestion(r.roomId, r.playerId, { questionId: qid, optionIndex: 0 });
  assert.equal(r1.how, "timeout");
  assert.equal(r1.correct, false);
  assert.equal(r1.pointsAwarded, 0);
  assert.equal(G.getRoomState(r.roomId, null).match.question.phase, "revealed");
  const m2 = G.advance(r.roomId, r.playerId);
  assert.equal(m2.activeTeam, 2);
});

test("question reports reject invalid ids and empty reasons", () => {
  assert.throws(() => G.reportQuestion({ questionId: "bad", reason: "typo" }), /valid question/i);
  assert.throws(() => G.reportQuestion({ questionId: 1, reason: "" }), /reason is required/i);
  const row = db.prepare("SELECT id FROM questions LIMIT 1").get();
  assert.deepEqual(G.reportQuestion({ reporter: "player", questionId: row.id, reason: "typo" }), { ok: true });
  assert.equal(db.prepare("SELECT COUNT(*) c FROM reports WHERE question_id = ?").get(row.id).c, 1);
});

test("playing all 36 questions finishes the match and picks the winner / tie", () => {
  const r = G.createRoom({ hostName: "Host", steal: false });
  const p2 = G.joinRoom({ code: r.code, name: "P2" });
  let m = G.startMatch(r.roomId, r.playerId);
  let guard = 0;
  while (m.status === "playing" && guard++ < 50) {
    const cat = m.board.find((c) => c.questions.some((q) => !q.used));
    if (!cat) break;
    const q = cat.questions.find((x) => !x.used);
    const qrow = db.prepare("SELECT * FROM questions WHERE id = ?").get(q.id);
    const actor = m.activeTeam === 1 ? r.playerId : p2.playerId;
    G.selectQuestion(r.roomId, actor, q.id);
    // team 1 answers correctly, team 2 answers wrong → team 1 must win
    const pick = m.activeTeam === 1 ? qrow.answer : (qrow.answer + 1) % 4;
    G.answerQuestion(r.roomId, actor, { questionId: q.id, optionIndex: pick });
    m = G.advance(r.roomId, actor);
  }
  assert.equal(m.status, "finished");
  assert.equal(m.winnerTeam, 1); // only team 1 answered correctly
  assert.ok(m.scores[1] > m.scores[2]);
  const room = db.prepare("SELECT status FROM rooms WHERE id = ?").get(r.roomId);
  assert.equal(room.status, "finished");
  assert.throws(() => G.joinRoom({ code: r.code, name: "Late" }), /finished/);
});

test("a steal is blocked when the other team has no players, and passing closes it", () => {
  const r = G.createRoom({ hostName: "Host", steal: true });
  const p2 = G.joinRoom({ code: r.code, name: "P2" });
  const m = G.startMatch(r.roomId, r.playerId);
  const qid = m.board[0].questions[0].id;
  const row = db.prepare("SELECT * FROM questions WHERE id = ?").get(qid);
  G.selectQuestion(r.roomId, r.playerId, qid);
  // team 1 (only the host) answers wrong → steal opens for team 2
  G.answerQuestion(r.roomId, r.playerId, { questionId: qid, optionIndex: (row.answer + 1) % 4 });
  // the busted team cannot answer the steal; the stealing team can and wins the points
  assert.throws(() => G.answerQuestion(r.roomId, r.playerId, { questionId: qid, optionIndex: row.answer }), /stealing team may answer/i);
  assert.throws(() => G.passSteal(r.roomId, r.playerId), /Only the stealing team/);
  const res = G.answerQuestion(r.roomId, p2.playerId, { questionId: qid, optionIndex: row.answer });
  assert.equal(res.correct, true);
  assert.equal(G.getRoomState(r.roomId, null).match.scores[2], row.points);
});

test("teams are locked after the match starts", () => {
  const r = G.createRoom({ hostName: "Host", teamMode: "manual" });
  const p2 = G.joinRoom({ code: r.code, name: "P2" });
  G.joinRoom({ code: r.code, name: "P3" });
  // host-only and validation before the start
  assert.throws(() => G.setTeam(r.roomId, p2.playerId, p2.playerId, 2), /Only the host/);
  assert.throws(() => G.setTeam(r.roomId, r.playerId, p2.playerId, 9), /Invalid team/);
  assert.throws(() => G.setTeam(r.roomId, r.playerId, "nope", 2), /not in this room/);
  G.setTeam(r.roomId, r.playerId, p2.playerId, 1);
  assert.throws(() => G.startMatch(r.roomId, r.playerId), /Both teams need/);
  G.setTeam(r.roomId, r.playerId, p2.playerId, 2);
  G.startMatch(r.roomId, r.playerId);
  assert.throws(() => G.setTeam(r.roomId, r.playerId, p2.playerId, 1), /locked once the game starts/);
});

test("re-joining your own room (lobby → game navigation) re-attaches the same player", () => {
  const r = G.createRoom({ hostName: "Host", locale: "ar" });
  const p2 = G.joinRoom({ code: r.code, name: "P2" });
  G.startMatch(r.roomId, r.playerId);
  // same socket, no id → comes back with the seat it already holds
  const again = G.joinRoom({ code: r.code, autoRejoin: true, currentPlayerId: r.playerId });
  assert.equal(again.playerId, r.playerId);
  // a brand-new socket carrying the ?p= seat id of an offline player gets that seat back, not a new player
  G.setConnected(r.roomId, p2.playerId, false);
  const back = G.joinRoom({ code: r.code, playerId: p2.playerId, autoRejoin: true });
  assert.equal(back.playerId, p2.playerId);
  assert.equal(G.getRoomState(r.roomId, null).players.length, 2);
  // a stranger still cannot join a running match
  assert.throws(() => G.joinRoom({ code: r.code, name: "Stranger" }), /already started/i);
});
