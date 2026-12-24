// LAABHA — custom Next.js server with Socket.IO (real-time private rooms).
// Run: node server.mjs  (dev)   →  next({ dev: true })
//      node server.mjs prod     →  next({ dev: false }) after `next build`
import { createServer } from "node:http";
import next from "next";
import { Server } from "./node_modules/socket.io/dist/index.js";
import * as G from "./engine.mjs";
import { db, now } from "./db.mjs";

const dev = process.argv[2] !== "prod";
const port = Number(process.env.PORT || 3000);
const app = next({ dev, hostname: "0.0.0.0", port });
const handle = app.getRequestHandler();
await app.prepare();

const server = createServer((req, res) => handle(req, res));
const io = new Server(server, { cors: { origin: true, credentials: true }, pingInterval: 10000, pingTimeout: 8000 });

/** roomId -> Map<playerId, Set<socketId>> */
const presence = new Map();
/** matchId -> timeout handle */
const timeouts = new Map();

function socketsInRoom(roomId) {
  const set = new Set();
  const m = presence.get(roomId);
  if (m) for (const s of m.values()) for (const id of s) set.add(id);
  return [...set];
}
function emitRoom(roomId, ev, payload) { io.to("room:" + roomId).emit(ev, payload); }
function cancelTimeout(matchId) { clearTimeout(timeouts.get(matchId)); timeouts.delete(matchId); }
function pushState(roomId, forPlayerId) {
  try { emitRoom(roomId, "state", G.getRoomState(roomId, forPlayerId)); } catch { /* room gone */ }
}
function playerOfSocket(socket) {
  return { roomId: socket.data.roomId, playerId: socket.data.playerId };
}
function fail(socket, e, ack) {
  const payload = { code: e.code || "ERROR", message: e.message || "Something went wrong" };
  if (typeof ack === "function") ack({ ok: false, error: payload });
  socket.emit("error-msg", payload);
}

function scheduleTimeout(matchId, endsAt) {
  clearTimeout(timeouts.get(matchId));
  const ms = Math.max(0, endsAt - now()) + 900; // grace
  timeouts.set(matchId, setTimeout(() => {
    try {
      const r = G.timeoutQuestion(matchId);
      if (!r) return;
      timeouts.delete(matchId);
      const m = db.prepare("SELECT * FROM matches WHERE id = ?").get(matchId);
      if (!m) return;
      emitRoom(m.room_id, "question-timeout", { answeredBy: null, correct: false, answer: r.answer, explanation: r.explanation });
      pushState(m.room_id, null);
    } catch (e) { console.warn("timeout err", e.message); }
  }, ms));
}

io.on("connection", (socket) => {
  socket.on("room:create", (payload, ack) => {
    try {
      if (socket.data.roomId) throw new G.GameError("ALREADY_IN_ROOM", "Leave your current room before creating another", 409);
      const r = G.createRoom({ hostName: payload && payload.name, name: payload && payload.roomName, locale: payload && payload.locale, answerSeconds: payload && payload.answerSeconds, teamMode: payload && payload.teamMode, steal: payload && payload.steal });
      socket.data.roomId = r.roomId; socket.data.roomCode = r.code; socket.data.playerId = r.playerId;
      socket.join("room:" + r.roomId);
      addPresence(r.roomId, r.playerId, socket.id);
      const state = G.getRoomState(r.roomId, r.playerId);
      ack && ack({ ok: true, ...r, state });
      pushState(r.roomId, r.playerId);
    } catch (e) { fail(socket, e, ack); }
  });

  socket.on("room:join", (payload, ack) => {
    try {
      const p = payload || {};
      const roomOf = (p.code || "").toString().toUpperCase().trim();
      // Same socket re-attaching to the room it already holds (lobby → game navigation, reconnect) is not a conflict.
      const reattach = !!socket.data.roomId && (p.roomId ? p.roomId === socket.data.roomId : (!!roomOf && roomOf === String(socket.data.roomCode || "").toUpperCase()));
      if (socket.data.roomId && !reattach) throw new G.GameError("ALREADY_IN_ROOM", "Leave your current room before joining another", 409);
      const r = G.joinRoom({ code: p.code, roomId: p.roomId, name: p.name, playerId: p.playerId, autoRejoin: reattach, currentPlayerId: socket.data.playerId });
      socket.data.roomId = r.roomId; socket.data.roomCode = r.code; socket.data.playerId = r.playerId;
      socket.join("room:" + r.roomId);
      addPresence(r.roomId, r.playerId, socket.id);
      const state = G.getRoomState(r.roomId, r.playerId);
      ack && ack({ ok: true, ...r, state });
      pushState(r.roomId, null);
    } catch (e) { fail(socket, e, ack); }
  });

  socket.on("room:state", (_p, ack) => {
    const { roomId, playerId } = playerOfSocket(socket);
    if (!roomId) {
      const payload = { code: "NOT_IN_ROOM", message: "Join a room first" };
      if (typeof ack === "function") ack({ ok: false, error: payload });
      return;
    }
    try { const st = G.getRoomState(roomId, playerId); ack && ack({ ok: true, state: st }); pushState(roomId, null); }
    catch (e) { fail(socket, e, ack); }
  });

  socket.on("lobby:team", (payload, ack) => {
    try {
      const { roomId, playerId } = playerOfSocket(socket);
      G.setTeam(roomId, playerId, payload && payload.playerId, payload && payload.team);
      ack && ack({ ok: true }); pushState(roomId, null);
    } catch (e) { fail(socket, e, ack); }
  });

  socket.on("lobby:auto", (_p, ack) => {
    try {
      const { roomId } = playerOfSocket(socket);
      const room = db.prepare("SELECT host_id FROM rooms WHERE id = ?").get(roomId);
      if (!room || room.host_id !== socket.data.playerId) throw new G.GameError("NOT_HOST", "Only the host can balance teams", 403);
      db.prepare("UPDATE room_players SET team = 0 WHERE room_id = ?").run(roomId);
      G.balanceTeams(roomId);
      ack && ack({ ok: true }); pushState(roomId, null);
    } catch (e) { fail(socket, e, ack); }
  });

  socket.on("lobby:settings", (payload, ack) => {
    try {
      const { roomId, playerId } = playerOfSocket(socket);
      if (!roomId || !playerId) throw new G.GameError("NOT_IN_ROOM", "Join a room first", 403);
      const room = db.prepare("SELECT * FROM rooms WHERE id = ?").get(roomId);
      if (!room || room.host_id !== playerId) throw new G.GameError("NOT_HOST", "Only the host can change settings", 403);
      if (room.status !== "lobby") throw new G.GameError("PLAYING", "Settings are locked during a match", 409);
      const s = JSON.parse(room.settings);
      const seconds = Number(payload && payload.answerSeconds);
      const answerSeconds = Number.isFinite(seconds) ? Math.max(10, Math.min(60, Math.round(seconds))) : s.answerSeconds;
      const next = { ...s, answerSeconds, steal: payload && payload.steal != null ? !!payload.steal : s.steal, teamMode: payload && ["auto", "manual"].includes(payload.teamMode) ? payload.teamMode : s.teamMode };
      const locale = payload && payload.locale === "en" ? "en" : payload && payload.locale === "ar" ? "ar" : room.locale;
      db.prepare("UPDATE rooms SET settings = ?, locale = ?, updated_at = ? WHERE id = ?").run(JSON.stringify(next), locale, now(), roomId);
      ack && ack({ ok: true }); pushState(roomId, null);
    } catch (e) { fail(socket, e, ack); }
  });

  socket.on("match:start", (_p, ack) => {
    try {
      const { roomId, playerId } = playerOfSocket(socket);
      const m = G.startMatch(roomId, playerId);
      ack && ack({ ok: true });
      emitRoom(roomId, "match:started", { matchId: m.id });
      pushState(roomId, null);
    } catch (e) { fail(socket, e, ack); }
  });

  socket.on("question:select", (payload, ack) => {
    try {
      const { roomId, playerId } = playerOfSocket(socket);
      const r = G.selectQuestion(roomId, playerId, payload && payload.questionId);
      ack && ack({ ok: true, ...r });
      scheduleTimeout(r.matchId, r.endsAt);
      pushState(roomId, null);
    } catch (e) { fail(socket, e, ack); }
  });

  socket.on("question:answer", (payload, ack) => {
    try {
      const { roomId, playerId } = playerOfSocket(socket);
      const r = G.answerQuestion(roomId, playerId, { questionId: payload && payload.questionId, optionIndex: payload && payload.optionIndex });
      const matchId = db.prepare("SELECT id FROM matches WHERE room_id = ? AND status = 'playing' ORDER BY started_at DESC LIMIT 1").get(roomId)?.id;
      if (r.phase === "stealing" && r.endsAt && matchId) scheduleTimeout(matchId, r.endsAt);
      else if (matchId) cancelTimeout(matchId);
      ack && ack({ ok: true, ...r });
      emitRoom(roomId, "question:resolved", r);
      pushState(roomId, null);
    } catch (e) { fail(socket, e, ack); }
  });

  socket.on("question:advance", (payload, ack) => {
    try {
      const { roomId, playerId } = playerOfSocket(socket);
      const m = G.advance(roomId, playerId, payload && payload.steal ? { stealTeam: payload.team } : {});
      if (m && m.question && m.question.phase === "revealed") cancelTimeout(m.id);
      ack && ack({ ok: true });
      if (m && m.status === "finished") emitRoom(roomId, "match:finished", { matchId: m.id });
      pushState(roomId, null);
    } catch (e) { fail(socket, e, ack); }
  });

  socket.on("question:pass", (_payload, ack) => {
    try {
      const { roomId, playerId } = playerOfSocket(socket);
      const m = G.passSteal(roomId, playerId);
      if (m && m.id) cancelTimeout(m.id);
      ack && ack({ ok: true });
      pushState(roomId, null);
    } catch (e) { fail(socket, e, ack); }
  });

  socket.on("question:report", (payload, ack) => {
    try {
      const { roomId, playerId } = playerOfSocket(socket);
      if (!roomId || !playerId) throw new G.GameError("NOT_IN_ROOM", "Join a room before reporting", 403);
      const st = G.getRoomState(roomId, playerId);
      if (st.room.status !== "playing" || st.match?.question?.phase !== "revealed" || st.match.question.id !== Number(payload && payload.questionId)) throw new G.GameError("REPORT_NOT_ALLOWED", "You can report only the question currently revealed in your match", 403);
      G.reportQuestion({ reporter: playerId, questionId: payload && payload.questionId, reason: payload && payload.reason });
      ack && ack({ ok: true });
    } catch (e) { fail(socket, e, ack); }
  });

  socket.on("room:leave", (_p, ack) => {
    const { roomId, playerId } = playerOfSocket(socket);
    if (roomId && playerId) {
      removePresence(roomId, playerId, socket.id);
      if (!presence.get(roomId) || presence.get(roomId).get(playerId).size === 0) {
        G.setConnected(roomId, playerId, false);
        G.leaveRoom(roomId, playerId);
      }
      socket.leave("room:" + roomId);
      pushState(roomId, null);
    }
    socket.data.roomId = null; socket.data.playerId = null;
    ack && ack({ ok: true });
  });

  socket.on("disconnect", () => {
    const { roomId, playerId } = playerOfSocket(socket);
    if (!roomId || !playerId) return;
    removePresence(roomId, playerId, socket.id);
    const left = presence.get(roomId);
    const stillHere = left && left.get(playerId) && left.get(playerId).size > 0;
    if (!stillHere) { try { G.setConnected(roomId, playerId, false); pushState(roomId, null); } catch { } }
  });
});

function addPresence(roomId, playerId, sid) {
  if (!presence.has(roomId)) presence.set(roomId, new Map());
  const m = presence.get(roomId);
  if (!m.has(playerId)) m.set(playerId, new Set());
  m.get(playerId).add(sid);
  try { G.setConnected(roomId, playerId, true); } catch { }
}
function removePresence(roomId, playerId, sid) {
  const m = presence.get(roomId);
  if (!m) return;
  const s = m.get(playerId);
  if (s) { s.delete(sid); if (s.size === 0) m.delete(playerId); }
}

server.listen(port, "0.0.0.0", () => {
  console.log(`LAABHA ready on http://localhost:${port} (${dev ? "dev" : "prod"})`);
});
