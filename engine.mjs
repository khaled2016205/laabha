// LAABHA — authoritative game engine (pure logic + SQLite persistence).
// Every mutation validates: room status, membership, active team, deadline.
import { db, now } from "./db.mjs";
import { randomBytes, randomInt } from "node:crypto";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I
const CODE_LEN = 5;
const MAX_PLAYERS = 10;
const QUESTIONS_PER_CATEGORY = 6;
const CATEGORIES_PER_MATCH = 6;

export class GameError extends Error {
  constructor(code, message, status = 400) { super(message); this.code = code; this.status = status; }
}

function code(n = CODE_LEN) {
  let s = "";
  for (let i = 0; i < n; i++) s += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return s;
}
function uid(prefix = "") { return prefix + randomBytes(9).toString("base64url"); }
const j = (v) => JSON.stringify(v);

export function sanitizeName(n) {
  return String(n || "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 24);
}

/* ---------------- rooms ---------------- */
export function createRoom({ hostName, hostUserId = null, name = "", locale = "ar", answerSeconds = 30, teamMode = "auto", steal = true }) {
  const hostNameSafe = sanitizeName(hostName) || "Host";
  locale = locale === "en" ? "en" : "ar";
  answerSeconds = Math.max(10, Math.min(60, Number(answerSeconds) || 30));
  teamMode = ["auto", "manual"].includes(teamMode) ? teamMode : "auto";
  let roomCode = code();
  for (let i = 0; i < 20; i++) {
    const hit = db.prepare("SELECT 1 FROM rooms WHERE code = ?").get(roomCode);
    if (!hit) break;
    roomCode = code();
  }
  const id = uid("r_");
  const hostId = uid("p_");
  const t = now();
  db.prepare("INSERT INTO rooms (id, code, name, host_id, status, locale, settings, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?)")
    .run(id, roomCode, sanitizeName(name) || null, hostId, "lobby", locale, j({ answerSeconds, teamMode, steal }), t, t);
  db.prepare("INSERT INTO room_players (id, room_id, user_id, name, team, connected, joined_at) VALUES (?,?,?,?,?,?,?)")
    .run(hostId, id, hostUserId, hostNameSafe, 1, 1, t);
  return { roomId: id, code: roomCode, playerId: hostId };
}

export function joinRoom({ roomId = null, code: roomCode = "", name, playerId = null, userId = null, autoRejoin = false, currentPlayerId = null }) {
  let room;
  if (roomId) room = db.prepare("SELECT * FROM rooms WHERE id = ?").get(roomId);
  else room = db.prepare("SELECT * FROM rooms WHERE code = ?").get(String(roomCode || "").toUpperCase().trim());
  if (!room) throw new GameError("ROOM_NOT_FOUND", "Room not found", 404);
  if (room.status === "finished") throw new GameError("ROOM_FINISHED", "This room has finished", 409);

  // reconnect with an existing player id
  if (playerId) {
    const existing = db.prepare("SELECT * FROM room_players WHERE id = ? AND room_id = ?").get(playerId, room.id);
    if (existing) {
      db.prepare("UPDATE room_players SET connected = 1 WHERE id = ?").run(playerId);
      return { roomId: room.id, code: room.code, playerId: existing.id };
    }
    // Lobby → game navigation carried the player id on a new socket (first page load): it is still my seat.
    if (autoRejoin && !name) {
      const seat = db.prepare("SELECT * FROM room_players WHERE id = ? AND room_id = ? AND connected = 0").get(playerId, room.id);
      if (seat) {
        db.prepare("UPDATE room_players SET connected = 1 WHERE id = ?").run(playerId);
        return { roomId: room.id, code: room.code, playerId: seat.id };
      }
    }
  }
  // Same socket re-entering the room it already holds (lobby → game navigation, reconnect without an id):
  // return that player instead of demanding a name or creating a duplicate.
  if (autoRejoin && !name) {
    if (currentPlayerId) {
      const mine = db.prepare("SELECT id FROM room_players WHERE id = ? AND room_id = ?").get(currentPlayerId, room.id);
      if (mine) {
        db.prepare("UPDATE room_players SET connected = 1 WHERE id = ?").run(mine.id);
        return { roomId: room.id, code: room.code, playerId: mine.id };
      }
    }
    // a freshly connected socket (page reload lost socket.data) carrying the stored ?p= seat id that is still
    // marked offline → hand the seat back
    if (playerId) {
      const seat = db.prepare("SELECT id FROM room_players WHERE id = ? AND room_id = ? AND connected = 0").get(playerId, room.id);
      if (seat) {
        db.prepare("UPDATE room_players SET connected = 1 WHERE id = ?").run(seat.id);
        return { roomId: room.id, code: room.code, playerId: seat.id };
      }
    }
  }
  if (room.status !== "lobby") throw new GameError("ROOM_PLAYING", "Game already started — ask the host for a new room", 409);
  const count = db.prepare("SELECT COUNT(*) c FROM room_players WHERE room_id = ?").get(room.id).c;
  if (count >= MAX_PLAYERS) throw new GameError("ROOM_FULL", "Room is full (10 players)", 409);
  const safe = sanitizeName(name);
  if (!safe) throw new GameError("NAME_REQUIRED", "Name is required", 400);
  const dup = db.prepare("SELECT 1 FROM room_players WHERE room_id = ? AND lower(name) = lower(?)").get(room.id, safe);
  if (dup) throw new GameError("NAME_TAKEN", "Name already used in this room", 409);
  const id = uid("p_");
  db.prepare("INSERT INTO room_players (id, room_id, user_id, name, team, connected, joined_at) VALUES (?,?,?,?,?,?,?)")
    .run(id, room.id, userId, safe, 0, 1, now());
  balanceTeams(room.id);
  return { roomId: room.id, code: room.code, playerId: id };
}

export function balanceTeams(roomId) {
  const players = db.prepare("SELECT * FROM room_players WHERE room_id = ? ORDER BY joined_at").all(roomId);
  const counts = { 1: 0, 2: 0 };
  for (const p of players) if (p.team === 1 || p.team === 2) counts[p.team]++;
  for (const p of players) {
    if (p.team !== 0) continue;
    const t = counts[1] <= counts[2] ? 1 : 2;
    db.prepare("UPDATE room_players SET team = ? WHERE id = ?").run(t, p.id);
    counts[t]++;
  }
}

export function getRoomState(roomId, forPlayerId) {
  const room = db.prepare("SELECT * FROM rooms WHERE id = ?").get(roomId);
  if (!room) throw new GameError("ROOM_NOT_FOUND", "Room not found", 404);
  const settings = JSON.parse(room.settings);
  const players = db.prepare("SELECT id, name, team, connected, joined_at FROM room_players WHERE room_id = ? ORDER BY joined_at").all(roomId)
    .map((p) => ({ id: p.id, name: p.name, team: p.team, connected: !!p.connected, host: p.id === room.host_id }));
  const match = db.prepare("SELECT * FROM matches WHERE room_id = ? ORDER BY started_at DESC LIMIT 1").get(roomId);
  return { room: { id: room.id, code: room.code, name: room.name, hostId: room.host_id, status: room.status, locale: room.locale, settings }, players, me: forPlayerId || null, match: match ? getMatchState(match) : null };
}

/* ---------------- match ---------------- */
function pickBoardCategories() {
  return db.prepare("SELECT * FROM categories WHERE active = 1 ORDER BY sort_order LIMIT ?").all(CATEGORIES_PER_MATCH);
}

export function startMatch(roomId, playerId) {
  const room = db.prepare("SELECT * FROM rooms WHERE id = ?").get(roomId);
  if (!room) throw new GameError("ROOM_NOT_FOUND", "Room not found", 404);
  if (room.host_id !== playerId) throw new GameError("NOT_HOST", "Only the host can start the match", 403);
  if (room.status !== "lobby") throw new GameError("ALREADY_STARTED", "Match already started", 409);
  const players = db.prepare("SELECT * FROM room_players WHERE room_id = ?").all(roomId);
  const team1 = players.filter((p) => p.team === 1).length, team2 = players.filter((p) => p.team === 2).length;
  if (players.length < 2) throw new GameError("NEED_PLAYERS", "At least 2 players are required", 400);
  if (!team1 || !team2) throw new GameError("NEED_TEAMS", "Both teams need at least one player", 400);

  const cats = pickBoardCategories();
  const locale = room.locale;
  const matchId = uid("m_");
  const t = now();
  db.prepare("INSERT INTO matches (id, room_id, status, locale, started_at, active_team) VALUES (?,?,?,?,?,?)").run(matchId, roomId, "playing", locale, t, 1);
  db.prepare("INSERT INTO scores (match_id, team, points) VALUES (?,?,0)").run(matchId, 1);
  db.prepare("INSERT INTO scores (match_id, team, points) VALUES (?,?,0)").run(matchId, 2);
  // lock the 6×6 board so a question is available only once per match
  for (const c of cats) {
    const qs = db.prepare("SELECT id FROM questions WHERE category_id = ? AND locale = ? AND active = 1 ORDER BY difficulty, id LIMIT ?").all(c.id, locale, QUESTIONS_PER_CATEGORY);
    for (const q of qs) db.prepare("INSERT OR IGNORE INTO match_question_states (match_id, question_id, state) VALUES (?,?, 'used')").run(matchId, q.id);
  }
  db.prepare("UPDATE rooms SET status = 'playing', updated_at = ? WHERE id = ?").run(t, roomId);
  return getMatchState(db.prepare("SELECT * FROM matches WHERE id = ?").get(matchId));
}

function safeQuestion(q) {
  // never sends `answer` or `explanation` to clients
  return { id: q.id, categoryId: q.category_id, prompt: q.prompt, options: JSON.parse(q.options), difficulty: q.difficulty, points: q.points, img: q.img || "" };
}

/** Moves a question out of `answering`/`stealing` into `revealed`, remembering whether it came from a steal. */
function revealMatch(matchId, fields) {
  const match = db.prepare("SELECT * FROM matches WHERE id = ?").get(matchId);
  const fromSteal = match && match.question_phase === "stealing" ? 1 : 0;
  db.prepare("UPDATE matches SET question_phase = 'revealed', revealed_from_steal = ?, question_ended_at = ?, answered_by = ?, answered_team = ?, answer_correct = ? WHERE id = ?")
    .run(fromSteal, fields.endedAt ?? now(), fields.answeredBy ?? null, fields.answeredTeam ?? null, fields.answerCorrect ?? 0, matchId);
}

export function getMatchState(match) {
  const room = db.prepare("SELECT * FROM rooms WHERE id = ?").get(match.room_id);
  const settings = JSON.parse(room.settings);
  const cats = pickBoardCategories();
  const board = cats.map((c) => {
    const qs = db.prepare(`SELECT q.id, q.difficulty, q.points, s.state FROM match_question_states s JOIN questions q ON q.id = s.question_id
      WHERE s.match_id = ? AND q.category_id = ? AND q.locale = ? ORDER BY q.difficulty, q.id`).all(match.id, c.id, match.locale);
    return { slug: c.slug, name: match.locale === "en" ? c.name_en : c.name_ar, icon: c.icon, questions: qs.map((q) => ({ id: q.id, difficulty: q.difficulty, points: q.points, used: q.state !== "used" })) };
  });
  const scores = { 1: 0, 2: 0 };
  for (const s of db.prepare("SELECT team, points FROM scores WHERE match_id = ?").all(match.id)) scores[s.team] = s.points;
  const players = db.prepare("SELECT id, name, team, connected FROM room_players WHERE room_id = ?").all(match.room_id);
  let active = null;
  if (match.question_id && match.question_phase === "answering") {
    const q = db.prepare("SELECT * FROM questions WHERE id = ?").get(match.question_id);
    active = { question: safeQuestion(q), endsAt: match.question_ended_at, activeTeam: match.active_team, phase: "answering", answerSeconds: settings.answerSeconds };
  } else if (match.question_id && match.question_phase === "stealing") {
    const q = db.prepare("SELECT * FROM questions WHERE id = ?").get(match.question_id);
    active = { question: safeQuestion(q), endsAt: match.question_ended_at, activeTeam: match.active_team, phase: "stealing", answerSeconds: Math.min(10, settings.answerSeconds), stealingTeam: match.active_team };
  } else if (match.question_id && match.question_phase === "revealed") {
    const q = db.prepare("SELECT * FROM questions WHERE id = ?").get(match.question_id);
    // timedOut: the question was closed by the clock (not by a player answer)
    const timedOut = !match.answered_by;
    active = { question: { ...safeQuestion(q), answer: q.answer, explanation: q.explanation }, endsAt: match.question_ended_at, activeTeam: match.active_team, phase: "revealed", answeredTeam: match.answered_team, answerCorrect: !!match.answer_correct, timedOut, stealingTeam: match.revealed_from_steal ? match.active_team : undefined };
  }
  return {
    id: match.id, roomId: match.room_id, status: match.status, locale: match.locale, board,
    scores, players: players.map((p) => ({ id: p.id, name: p.name, team: p.team })),
    activeTeam: match.active_team, question: active, winnerTeam: match.winner_team,
    settings: { answerSeconds: settings.answerSeconds, steal: !!settings.steal, teamMode: settings.teamMode }, startedAt: match.started_at, endedAt: match.ended_at,
    hostId: room.host_id, roomName: room.name, roomCode: room.code,
  };
}

export function getMatchForRoom(roomId) {
  const m = db.prepare("SELECT * FROM matches WHERE room_id = ? ORDER BY started_at DESC LIMIT 1").get(roomId);
  return m ? getMatchState(m) : null;
}

export function selectQuestion(roomId, playerId, questionId) {
  const room = db.prepare("SELECT * FROM rooms WHERE id = ?").get(roomId);
  if (!room) throw new GameError("ROOM_NOT_FOUND", "Room not found", 404);
  if (room.status !== "playing") throw new GameError("NOT_PLAYING", "No match in progress", 409);
  const p = db.prepare("SELECT * FROM room_players WHERE id = ? AND room_id = ?").get(playerId, roomId);
  if (!p) throw new GameError("NOT_IN_ROOM", "You are not in this room", 403);
  const match = db.prepare("SELECT * FROM matches WHERE room_id = ? AND status = 'playing' ORDER BY started_at DESC LIMIT 1").get(roomId);
  if (!match) throw new GameError("NOT_PLAYING", "No match in progress", 409);
  if (p.team !== match.active_team) throw new GameError("NOT_YOUR_TURN", "It is not your team's turn", 403);
  if (match.question_phase === "answering") throw new GameError("QUESTION_OPEN", "A question is already open", 409);
  const st = db.prepare("SELECT * FROM match_question_states WHERE match_id = ? AND question_id = ?").get(match.id, questionId);
  if (!st) throw new GameError("QUESTION_NOT_IN_MATCH", "Question not in this match", 404);
  if (st.state !== "used") throw new GameError("QUESTION_USED", "This question was already used", 409);
  const settings = JSON.parse(room.settings);
  if (match.question_phase !== "idle") throw new GameError("QUESTION_OPEN", "The current question must be resolved first", 409);
  const t = now();
  const endsAt = t + settings.answerSeconds * 1000;
  db.prepare("UPDATE matches SET question_id = ?, question_phase = 'answering', question_ended_at = ?, answered_by = NULL, answered_team = NULL, answer_correct = NULL WHERE id = ?").run(questionId, endsAt, match.id);
  return { matchId: match.id, endsAt, activeTeam: match.active_team, answerSeconds: settings.answerSeconds };
}

/** Resolve via answer, timeout or steal. Returns { correct, pointsAwarded, resolvedQuestion } */
export function answerQuestion(roomId, playerId, { questionId, optionIndex }) {
  const room = db.prepare("SELECT * FROM rooms WHERE id = ?").get(roomId);
  if (!room) throw new GameError("ROOM_NOT_FOUND", "Room not found", 404);
  const answer = Number(optionIndex);
  if (!Number.isInteger(answer) || answer < 0 || answer > 3) throw new GameError("BAD_ANSWER", "Choose a valid answer", 400);
  const p = db.prepare("SELECT * FROM room_players WHERE id = ? AND room_id = ?").get(playerId, roomId);
  if (!p) throw new GameError("NOT_IN_ROOM", "You are not in this room", 403);
  const match = db.prepare("SELECT * FROM matches WHERE room_id = ? AND status = 'playing' ORDER BY started_at DESC LIMIT 1").get(roomId);
  if (!match) throw new GameError("NOT_PLAYING", "No match in progress", 409);
  if (!["answering", "stealing"].includes(match.question_phase) || match.question_id !== questionId) throw new GameError("NO_QUESTION", "This question is not open", 409);
  if (match.question_phase === "answering" && p.team !== match.active_team) throw new GameError("NOT_YOUR_TURN", "It is not your team's turn", 403);
  if (match.question_phase === "stealing" && p.team !== match.active_team) throw new GameError("NOT_YOUR_TURN", "Only the stealing team may answer", 403);
  const t = now();
  if (t > match.question_ended_at + 800) { // grace 0.8s for network latency
    return resolveQuestion(match, null, false, "timeout");
  }
  const roomSettings = JSON.parse(room.settings);
  if (match.question_phase === "stealing" && !roomSettings.steal) throw new GameError("NOT_YOUR_TURN", "Stealing is disabled", 403);
  const q = db.prepare("SELECT * FROM questions WHERE id = ?").get(questionId);
  if (!q) throw new GameError("QUESTION_NOT_FOUND", "Question not found", 404);
  const ok = answer === q.answer;
  return resolveQuestion(match, p, ok, ok ? "correct" : "wrong");
}

/** Resolve the currently open question. who=null for timeout/skip. */
function resolveQuestion(match, player, correct, how) {
  const room = db.prepare("SELECT * FROM rooms WHERE id = ?").get(match.room_id);
  const settings = JSON.parse(room.settings);
  const q = db.prepare("SELECT * FROM questions WHERE id = ?").get(match.question_id);
  const t = now();
  if (match.question_phase === "stealing" && correct && player) {
    const pointsAwarded = q.points;
    db.prepare("UPDATE scores SET points = points + ? WHERE match_id = ? AND team = ?").run(pointsAwarded, match.id, player.team);
    revealMatch(match.id, { endedAt: t, answeredBy: player.id, answeredTeam: player.team, answerCorrect: 1 });
    db.prepare("INSERT INTO match_events (match_id, event_type, payload, created_at) VALUES (?,?,?,?)").run(match.id, "steal_correct", j({ qid: q.id, team: player.team, points: pointsAwarded }), t);
    return { correct: true, pointsAwarded, how, phase: "revealed", activeTeam: player.team, answeredTeam: player.team, answer: q.answer, explanation: q.explanation };
  }
  if (match.question_phase === "stealing" && !correct && player) {
    revealMatch(match.id, { endedAt: t, answeredBy: player.id, answeredTeam: player.team, answerCorrect: 0 });
    return { correct: false, pointsAwarded: 0, how, phase: "revealed", activeTeam: match.active_team, answeredTeam: player.team, answer: q.answer, explanation: q.explanation };
  }
  if (match.question_phase === "answering" && !correct && player && settings.steal) {
    const stealingTeam = match.active_team === 1 ? 2 : 1;
    const endsAt = t + Math.min(10, settings.answerSeconds) * 1000;
    db.prepare("UPDATE matches SET question_phase = 'stealing', revealed_from_steal = 0, active_team = ?, question_ended_at = ?, answered_by = ?, answered_team = ?, answer_correct = 0 WHERE id = ?")
      .run(stealingTeam, endsAt, player.id, player.team, match.id);
    db.prepare("INSERT INTO match_events (match_id, event_type, payload, created_at) VALUES (?,?,?,?)").run(match.id, "steal", j({ qid: q.id, fromTeam: player.team, stealingTeam }), t);
    return { correct: false, pointsAwarded: 0, how, phase: "stealing", activeTeam: stealingTeam, answeredTeam: player.team, endsAt };
  }
  let pointsAwarded = 0;
  if (correct && player) {
    pointsAwarded = q.points;
    db.prepare("UPDATE scores SET points = points + ? WHERE match_id = ? AND team = ?").run(pointsAwarded, match.id, player.team);
  }
  revealMatch(match.id, { endedAt: t, answeredBy: player ? player.id : null, answeredTeam: player ? player.team : null, answerCorrect: correct ? 1 : 0 });
  db.prepare("INSERT INTO match_events (match_id, event_type, payload, created_at) VALUES (?,?,?,?)").run(match.id, "answer", j({ how, qid: q.id, team: player ? player.team : null, correct: !!correct, points: pointsAwarded }), t);
  return { correct: !!correct, pointsAwarded, how, activeTeam: match.active_team, answeredTeam: player ? player.team : null, answer: q.answer, explanation: q.explanation };
}

/** Called by server timer when deadline passes. */
export function timeoutQuestion(matchId) {
  const match = db.prepare("SELECT * FROM matches WHERE id = ?").get(matchId);
  if (!match || !["answering", "stealing"].includes(match.question_phase)) return null;
  if (match.question_phase === "stealing") {
    const stealingTeam = match.active_team;
    revealMatch(match.id, { endedAt: now(), answeredBy: null, answeredTeam: null, answerCorrect: 0 });
    db.prepare("INSERT INTO match_events (match_id, event_type, payload, created_at) VALUES (?,?,?,?)").run(match.id, "steal_timeout", j({ team: stealingTeam }), now());
    return getMatchState(db.prepare("SELECT * FROM matches WHERE id = ?").get(match.id)).question;
  }
  return resolveQuestion(match, null, false, "timeout");
}

export function passSteal(roomId, playerId) {
  const match = db.prepare("SELECT * FROM matches WHERE room_id = ? AND status = 'playing' ORDER BY started_at DESC LIMIT 1").get(roomId);
  if (!match || match.question_phase !== "stealing") throw new GameError("NO_STEAL", "No steal attempt is open", 409);
  const player = db.prepare("SELECT * FROM room_players WHERE id = ? AND room_id = ?").get(playerId, roomId);
  if (!player || player.team !== match.active_team) throw new GameError("NOT_YOUR_TURN", "Only the stealing team may pass", 403);
  if (now() > match.question_ended_at + 800) return timeoutQuestion(match.id);
  revealMatch(match.id, { endedAt: now(), answeredBy: null, answeredTeam: null, answerCorrect: 0 });
  return getMatchState(db.prepare("SELECT * FROM matches WHERE id = ?").get(match.id));
}

/** After reveal: advance turn or finish the match. Optionally a steal attempt by the other team. */
export function advance(roomId, playerId, { stealTeam = null } = {}) {
  const room = db.prepare("SELECT * FROM rooms WHERE id = ?").get(roomId);
  if (!room) throw new GameError("ROOM_NOT_FOUND", "Room not found", 404);
  if (room.status !== "playing") throw new GameError("NOT_PLAYING", "No match in progress", 409);
  const p = db.prepare("SELECT * FROM room_players WHERE id = ? AND room_id = ?").get(playerId, roomId);
  if (!p) throw new GameError("NOT_IN_ROOM", "You are not in this room", 403);
  const match = db.prepare("SELECT * FROM matches WHERE room_id = ? AND status = 'playing' ORDER BY started_at DESC LIMIT 1").get(roomId);
  if (!match) throw new GameError("NOT_PLAYING", "No match in progress", 409);
  if (p.team !== match.active_team) throw new GameError("NOT_YOUR_TURN", "Only the active team may continue", 403);
  if (match.question_phase !== "revealed") throw new GameError("NOT_REVEALED", "No answered question to advance from", 409);
  const t = now();
  // mark question used (resolved)
  db.prepare("UPDATE match_question_states SET state = 'answered', selected_by_team = ?, resolved_at = ? WHERE match_id = ? AND question_id = ?").run(match.active_team, t, match.id, match.question_id);
  const remaining = db.prepare("SELECT COUNT(*) c FROM match_question_states WHERE match_id = ? AND state = 'used'").get(match.id).c;
  if (remaining === 0) return finishMatch(match, t);
  const nextTeam = match.active_team === 1 ? 2 : 1;
  db.prepare("UPDATE matches SET question_id = NULL, question_phase = 'idle', revealed_from_steal = 0, active_team = ?, answered_by = NULL, answered_team = NULL, answer_correct = NULL, question_ended_at = NULL WHERE id = ?").run(nextTeam, match.id);
  return getMatchState(db.prepare("SELECT * FROM matches WHERE id = ?").get(match.id));
}

function finishMatch(match, t) {
  const rows = db.prepare("SELECT team, points FROM scores WHERE match_id = ?").all(match.id);
  const s1 = (rows.find((r) => r.team === 1) || { points: 0 }).points, s2 = (rows.find((r) => r.team === 2) || { points: 0 }).points;
  const winner = s1 === s2 ? 0 : s1 > s2 ? 1 : 2;
  db.prepare("UPDATE matches SET status = 'finished', ended_at = ?, winner_team = ?, question_phase = 'idle', question_id = NULL WHERE id = ?").run(t, winner, match.id);
  db.prepare("UPDATE rooms SET status = 'finished', updated_at = ? WHERE id = ?").run(t, match.room_id);
  return getMatchState(db.prepare("SELECT * FROM matches WHERE id = ?").get(match.id));
}

export function reportQuestion({ reporter, questionId, reason }) {
  const id = Number(questionId);
  const cleanReason = String(reason || "").trim().slice(0, 300);
  if (!Number.isInteger(id) || id < 1) throw new GameError("BAD_REPORT", "Select a valid question", 400);
  if (!cleanReason) throw new GameError("BAD_REPORT", "A report reason is required", 400);
  if (!db.prepare("SELECT 1 FROM questions WHERE id = ?").get(id)) throw new GameError("QUESTION_NOT_FOUND", "Question not found", 404);
  db.prepare("INSERT INTO reports (reporter, question_id, reason, created_at) VALUES (?,?,?,?)").run(reporter || null, id, cleanReason, now());
  return { ok: true };
}

export function roomByCode(code) {
  const room = db.prepare("SELECT * FROM rooms WHERE code = ?").get(String(code || "").toUpperCase().trim());
  if (!room) return null;
  return { id: room.id, code: room.code, name: room.name, status: room.status, locale: room.locale };
}

export function setTeam(roomId, hostPlayerId, playerId, team) {
  const room = db.prepare("SELECT * FROM rooms WHERE id = ?").get(roomId);
  if (!room || room.host_id !== hostPlayerId) throw new GameError("NOT_HOST", "Only the host can change teams", 403);
  if (room.status !== "lobby") throw new GameError("PLAYING", "Teams are locked once the game starts", 409);
  if (![1, 2].includes(team)) throw new GameError("BAD_TEAM", "Invalid team", 400);
  const target = db.prepare("SELECT 1 FROM room_players WHERE id = ? AND room_id = ?").get(playerId, roomId);
  if (!target) throw new GameError("PLAYER_NOT_FOUND", "Player is not in this room", 404);
  db.prepare("UPDATE room_players SET team = ? WHERE id = ? AND room_id = ?").run(team, playerId, roomId);
}

export function leaveRoom(roomId, playerId) {
  const room = db.prepare("SELECT * FROM rooms WHERE id = ?").get(roomId);
  if (!room) return null;
  db.prepare("DELETE FROM room_players WHERE id = ? AND room_id = ?").run(playerId, roomId);
  if (room.host_id === playerId) {
    const next = db.prepare("SELECT id FROM room_players WHERE room_id = ? ORDER BY joined_at LIMIT 1").get(roomId);
    if (next) db.prepare("UPDATE rooms SET host_id = ? WHERE id = ?").run(next.id, roomId);
  }
  balanceTeams(roomId);
  return true;
}

export function setConnected(roomId, playerId, connected) {
  db.prepare("UPDATE room_players SET connected = ? WHERE id = ? AND room_id = ?").run(connected ? 1 : 0, playerId, roomId);
}

export function listOpenRooms() {
  return db.prepare("SELECT code, name, locale, status, (SELECT COUNT(*) FROM room_players rp WHERE rp.room_id = rooms.id) players FROM rooms WHERE status = 'lobby' ORDER BY created_at DESC LIMIT 20").all();
}
