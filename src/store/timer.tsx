// Globaler Pausen-/Satz-Timer mit Ton und Vibration.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

export interface Segment {
  label: string;
  seconds: number;
  kind: 'work' | 'rest';
}

interface TimerState {
  title: string;
  segments: Segment[];
  index: number;
  endsAt: number | null;
  pausedRemaining: number | null;
  done: boolean;
}

interface TimerCallbacks {
  /** Wird aufgerufen, wenn ein Abschnitt abgelaufen ist (nicht beim Überspringen). */
  onSegmentEnd?: (segment: Segment, index: number) => void;
}

interface TimerApi {
  timer: TimerState | null;
  /** Restsekunden des aktuellen Abschnitts */
  remaining: number;
  start: (title: string, segments: Segment[], callbacks?: TimerCallbacks) => void;
  stop: () => void;
  pause: () => void;
  resume: () => void;
  addSeconds: (sec: number) => void;
  skip: () => void;
}

const TimerContext = createContext<TimerApi | null>(null);

// ---------- Ton & Vibration ----------
let audioCtx: AudioContext | null = null;

function ensureAudio() {
  try {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    audioCtx ??= new Ctor();
    if (audioCtx.state === 'suspended') void audioCtx.resume();
  } catch {
    audioCtx = null;
  }
}

export function beep(freq = 880, duration = 0.15, when = 0) {
  if (!audioCtx) return;
  try {
    const t = audioCtx.currentTime + when;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.3, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  } catch {
    /* Ton ist optional */
  }
}

export function vibrate(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* nicht überall verfügbar (z. B. iPhone) */
  }
}

/** Für Atemübung und Visualisierung: Ton erlauben (muss nach einem Tipp passieren). */
export function unlockAudio() {
  ensureAudio();
}

// ---------- Bildschirm anlassen ----------
type WakeLockSentinelLike = { release: () => Promise<void> };
let wakeLock: WakeLockSentinelLike | null = null;

export async function keepScreenOn(on: boolean) {
  try {
    const nav = navigator as unknown as { wakeLock?: { request: (t: 'screen') => Promise<WakeLockSentinelLike> } };
    if (on && !wakeLock && nav.wakeLock) wakeLock = await nav.wakeLock.request('screen');
    if (!on && wakeLock) {
      await wakeLock.release();
      wakeLock = null;
    }
  } catch {
    wakeLock = null;
  }
}

export function TimerProvider({ children }: { children: ReactNode }) {
  const [timer, setTimer] = useState<TimerState | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const callbacks = useRef<TimerCallbacks>({});
  const lastTick = useRef<number | null>(null);

  const running = Boolean(timer && !timer.done && timer.endsAt !== null);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, [running]);

  // Ablauf prüfen
  useEffect(() => {
    if (!timer || timer.done || timer.endsAt === null) return;
    const left = Math.ceil((timer.endsAt - now) / 1000);
    if (left > 0 && left <= 3 && lastTick.current !== left) {
      lastTick.current = left;
      beep(660, 0.08);
    }
    if (now < timer.endsAt) return;
    lastTick.current = null;
    const seg = timer.segments[timer.index];
    callbacks.current.onSegmentEnd?.(seg, timer.index);
    beep(990, 0.25);
    beep(990, 0.25, 0.3);
    vibrate([200, 100, 200]);
    if (timer.index + 1 < timer.segments.length) {
      const next = timer.segments[timer.index + 1];
      setTimer({ ...timer, index: timer.index + 1, endsAt: now + next.seconds * 1000 });
    } else {
      setTimer({ ...timer, done: true, endsAt: null });
      void keepScreenOn(false);
    }
  }, [now, timer]);

  // "Fertig" kurz anzeigen, dann ausblenden
  useEffect(() => {
    if (!timer?.done) return;
    const id = window.setTimeout(() => setTimer((t) => (t?.done ? null : t)), 4000);
    return () => window.clearTimeout(id);
  }, [timer?.done]);

  const start = useCallback((title: string, segments: Segment[], cb: TimerCallbacks = {}) => {
    if (segments.length === 0) return;
    ensureAudio();
    void keepScreenOn(true);
    callbacks.current = cb;
    lastTick.current = null;
    const t = Date.now();
    setNow(t);
    setTimer({ title, segments, index: 0, endsAt: t + segments[0].seconds * 1000, pausedRemaining: null, done: false });
  }, []);

  const stop = useCallback(() => {
    callbacks.current = {};
    setTimer(null);
    void keepScreenOn(false);
  }, []);

  const pause = useCallback(() => {
    setTimer((t) => (t && t.endsAt !== null ? { ...t, pausedRemaining: Math.max(0, t.endsAt - Date.now()), endsAt: null } : t));
  }, []);

  const resume = useCallback(() => {
    const n = Date.now();
    setNow(n);
    setTimer((t) => (t && t.pausedRemaining !== null ? { ...t, endsAt: n + t.pausedRemaining, pausedRemaining: null } : t));
  }, []);

  const addSeconds = useCallback((sec: number) => {
    setTimer((t) => {
      if (!t || t.done) return t;
      if (t.endsAt !== null) return { ...t, endsAt: t.endsAt + sec * 1000 };
      if (t.pausedRemaining !== null) return { ...t, pausedRemaining: t.pausedRemaining + sec * 1000 };
      return t;
    });
  }, []);

  const skip = useCallback(() => {
    const n = Date.now();
    setNow(n);
    setTimer((t) => {
      if (!t || t.done) return t;
      if (t.index + 1 < t.segments.length) {
        return { ...t, index: t.index + 1, endsAt: n + t.segments[t.index + 1].seconds * 1000, pausedRemaining: null };
      }
      void keepScreenOn(false);
      return null;
    });
  }, []);

  let remaining = 0;
  if (timer && !timer.done) {
    if (timer.endsAt !== null) remaining = Math.max(0, (timer.endsAt - now) / 1000);
    else if (timer.pausedRemaining !== null) remaining = timer.pausedRemaining / 1000;
  }

  const api = useMemo<TimerApi>(
    () => ({ timer, remaining, start, stop, pause, resume, addSeconds, skip }),
    [timer, remaining, start, stop, pause, resume, addSeconds, skip],
  );
  return <TimerContext.Provider value={api}>{children}</TimerContext.Provider>;
}

export function useTimer(): TimerApi {
  const api = useContext(TimerContext);
  if (!api) throw new Error('useTimer außerhalb von TimerProvider');
  return api;
}

export function formatClock(sec: number): string {
  const s = Math.ceil(sec);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
