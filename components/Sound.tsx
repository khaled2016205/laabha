"use client";
import { createContext, useContext, useCallback, useRef } from "react";

type Sfx = "click" | "correct" | "wrong" | "tick" | "win";
const SoundCtx = createContext<{ play: (s: Sfx) => void; muted: boolean; toggleMute: () => void }>({ play: () => {}, muted: false, toggleMute: () => {} });

export function SoundProvider({ children }: { children: React.ReactNode }) {
  const ctxRef = useRef<AudioContext | null>(null);
  const mutedRef = useRef(false);

  const play = useCallback((s: Sfx) => {
    if (mutedRef.current) return;
    try {
      if (!ctxRef.current) {
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        ctxRef.current = new AC();
      }
      const ac = ctxRef.current;
      if (ac.state === "suspended") ac.resume().catch(() => {});
      const t0 = ac.currentTime;
      const tone = (freq: number, dur: number, type: OscillatorType, vol: number, at = 0, slideTo?: number) => {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = type; o.frequency.setValueAtTime(freq, t0 + at);
        if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + at + dur);
        g.gain.setValueAtTime(0.0001, t0 + at);
        g.gain.exponentialRampToValueAtTime(vol, t0 + at + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur);
        o.connect(g); g.connect(ac.destination);
        o.start(t0 + at); o.stop(t0 + at + dur + 0.02);
      };
      if (s === "click") tone(520, 0.06, "triangle", 0.12);
      if (s === "tick") tone(880, 0.05, "sine", 0.10);
      if (s === "correct") { tone(660, 0.12, "triangle", 0.2); tone(880, 0.14, "triangle", 0.2, 0.1); tone(1320, 0.3, "triangle", 0.22, 0.2); }
      if (s === "wrong") { tone(240, 0.25, "sawtooth", 0.18, 0, 110); }
      if (s === "win") { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.25, "triangle", 0.22, i * 0.14)); }
    } catch { /* audio unavailable */ }
  }, []);

  const toggleMute = useCallback(() => { mutedRef.current = !mutedRef.current; }, []);

  return <SoundCtx.Provider value={{ play, muted: false, toggleMute }}>{children}</SoundCtx.Provider>;
}

export function useSfx() { return useContext(SoundCtx); }
