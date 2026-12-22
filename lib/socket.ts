"use client";
import { io, type Socket } from "socket.io-client";

export type Team = 0 | 1 | 2;

export type LobbyPlayer = { id: string; name: string; team: Team; connected: boolean; host: boolean };

export type BoardQuestion = { id: number; difficulty: number; points: number; used: boolean };
export type BoardCategory = { slug: string; name: string; icon: string; questions: BoardQuestion[] };

export type ActiveQuestion =
  | {
      question: { id: number; categoryId: number; prompt: string; options: string[]; difficulty: number; points: number; answer?: number; explanation?: string };
      endsAt: number;
      activeTeam: Team;
      phase: "answering";
      answerSeconds: number;
    }
  | {
      question: { id: number; categoryId: number; prompt: string; options: string[]; difficulty: number; points: number };
      endsAt: number;
      activeTeam: Team;
      phase: "stealing";
      answerSeconds: number;
      stealingTeam: Team;
    }
  | {
      question: { id: number; categoryId: number; prompt: string; options: string[]; difficulty: number; points: number; answer: number; explanation: string };
      endsAt: number;
      activeTeam: Team;
      phase: "revealed";
      answeredTeam: Team | null;
      answerCorrect: boolean;
    };
export type MatchState = {
  id: string;
  roomId: string;
  status: "playing" | "finished";
  locale: "ar" | "en";
  board: BoardCategory[];
  scores: { 1: number; 2: number };
  players: { id: string; name: string; team: Team }[];
  activeTeam: Team;
  question: ActiveQuestion | null;
  winnerTeam: number | null;
  settings: { answerSeconds: number; steal: boolean; teamMode: string };
  startedAt: number;
  endedAt: number | null;
  hostId: string;
  roomName: string | null;
  roomCode: string;
};

export type RoomState = {
  room: { id: string; code: string; name: string | null; hostId: string; status: "lobby" | "playing" | "finished"; locale: "ar" | "en"; settings: { answerSeconds: number; steal: boolean; teamMode: string } };
  players: LobbyPlayer[];
  me: string | null;
  match: MatchState | null;
};

export type Ack<T = unknown> = { ok: boolean; error?: { code: string; message: string } } & (T extends object ? Partial<T> : Record<string, unknown>);

let socket: Socket | null = null;
export function getSocket(): Socket {
  if (!socket) {
    socket = io({ path: "/socket.io", transports: ["websocket", "polling"], autoConnect: true, reconnection: true, reconnectionDelay: 600 });
  }
  return socket;
}
export function emitAck<T = unknown>(ev: string, payload?: unknown, timeoutMs = 8000): Promise<Ack<T>> {
  return new Promise((resolve) => {
    const s = getSocket();
    const done = (v: Ack<T>) => resolve(v);
    try { s.timeout(timeoutMs).emit(ev, payload ?? {}, (err: Error | null, res: Ack<T>) => { if (err) done({ ok: false, error: { code: "NETWORK", message: "timeout" } } as Ack<T>); else done(res || ({ ok: false, error: { code: "GENERIC", message: "no response" } } as Ack<T>)); }); }
    catch { resolve({ ok: false, error: { code: "NETWORK", message: "socket" } } as Ack<T>); }
  });
}
