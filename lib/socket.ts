"use client";
import { io, type Socket } from "socket.io-client";

export type Team = 0 | 1 | 2;

export type LobbyPlayer = { id: string; name: string; team: Team; connected: boolean; host: boolean };

export type BoardQuestion = { id: number; difficulty: number; points: number; used: boolean };
export type BoardCategory = { slug: string; name: string; icon: string; questions: BoardQuestion[] };

/** A real question is never sent with `answer` / `explanation` before the reveal phase. */
export type ActiveQuestion =
  | {
    question: { id: number; categoryId: number; prompt: string; options: string[]; difficulty: number; points: number; img?: string; answer?: number; explanation?: string };
    endsAt: number;
    activeTeam: Team;
    phase: "answering";
    answerSeconds: number;
  }
  | {
    question: { id: number; categoryId: number; prompt: string; options: string[]; difficulty: number; points: number; img?: string };
    endsAt: number;
    activeTeam: Team;
    phase: "stealing";
    answerSeconds: number;
    stealingTeam: Team;
  }
  | {
    question: { id: number; categoryId: number; prompt: string; options: string[]; difficulty: number; points: number; img?: string; answer: number; explanation: string };
    endsAt: number;
    activeTeam: Team;
    phase: "revealed";
    answeredTeam: Team | null;
    answerCorrect: boolean;
    /** true when the question was closed by the clock rather than by a player's answer */
    timedOut?: boolean;
    /** the team that owned the steal window this reveal came from (absent for a normal answer) */
    stealingTeam?: Team;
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

export type Ack<T = Record<string, never>> = { ok: boolean; error?: { code: string; message: string } } & (T extends Record<string, never> ? Record<string, never> : Partial<T>);

let socket: Socket | null = null;
export function getSocket(): Socket {
  if (!socket) {
    socket = io({ path: "/socket.io", transports: ["websocket", "polling"], autoConnect: true, reconnection: true, reconnectionDelay: 600 });
  }
  return socket;
}

const fail = (code: string, message: string) => ({ ok: false, error: { code, message } });

export function emitAck<T = Record<string, never>>(ev: string, payload?: unknown, timeoutMs = 8000): Promise<Ack<T>> {
  return new Promise((resolve) => {
    const s = getSocket();
    try {
      s.timeout(timeoutMs).emit(ev, payload ?? {}, (err: Error | null, res: Ack<T>) => {
        if (err) resolve(fail("NETWORK", "timeout") as Ack<T>);
        else resolve(res || (fail("GENERIC", "no response") as Ack<T>));
      });
    } catch { resolve(fail("NETWORK", "socket") as Ack<T>); }
  });
}
