// Globaler Satz-/Pausen-Timer. Läuft über Seitenwechsel hinweg und piept
// am Ende jedes Abschnitts (Töne werden im Voraus geplant, siehe sound.ts).
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  addTime,
  advanceTimer,
  pauseTimer,
  remainingSeconds,
  resumeTimer,
  skipSegment,
  soundEvents,
  startTimer,
  type EndedSegment,
  type Segment,
  type TimerState,
} from '../logic/timerEngine';
import { acquireSound, cancelScheduled, refreshSound, releaseSound, scheduleSounds, vibrate } from './sound';

export type { Segment } from '../logic/timerEngine';

interface TimerCallbacks {
  /** Nach Ablauf (oder Überspringen) eines Abschnitts, z. B. um den Satz abzuhaken. */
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

export function TimerProvider({ children }: { children: ReactNode }) {
  const [timer, setTimer] = useState<TimerState | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const callbacks = useRef<TimerCallbacks>({});
  const holding = useRef(false);
  const timerRef = useRef<TimerState | null>(null);
  timerRef.current = timer;

  const hold = useCallback((on: boolean) => {
    if (on && !holding.current) acquireSound();
    if (!on && holding.current) releaseSound();
    holding.current = on;
  }, []);

  const notify = useCallback((ended: EndedSegment[]) => {
    for (const e of ended) callbacks.current.onSegmentEnd?.(e.segment, e.index);
  }, []);

  const running = Boolean(timer && !timer.done && timer.endsAt !== null);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, [running]);

  // Abgelaufene Abschnitte weiterschalten
  useEffect(() => {
    if (!timer || timer.done || timer.endsAt === null || now < timer.endsAt) return;
    const { state, ended } = advanceTimer(timer, now);
    notify(ended);
    vibrate([200, 100, 200]);
    setTimer(state);
    if (state.done) hold(false);
  }, [now, timer, notify, hold]);

  // Töne für den Rest des Ablaufs planen (bei Start, Pause, +15 s, Überspringen …)
  useEffect(() => {
    if (!timer || timer.done || timer.endsAt === null) {
      cancelScheduled();
      return;
    }
    scheduleSounds(soundEvents(timer, Date.now()));
  }, [timer]);

  // Zurück in der App: aufholen, Ton wieder an, Töne neu planen
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      setNow(Date.now());
      refreshSound();
      const t = timerRef.current;
      if (t && !t.done && t.endsAt !== null) scheduleSounds(soundEvents(t, Date.now()));
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  // "Fertig" kurz anzeigen, dann ausblenden
  useEffect(() => {
    if (!timer?.done) return;
    const id = window.setTimeout(() => setTimer((t) => (t?.done ? null : t)), 4000);
    return () => window.clearTimeout(id);
  }, [timer?.done]);

  const start = useCallback(
    (title: string, segments: Segment[], cb: TimerCallbacks = {}) => {
      if (segments.length === 0) return;
      hold(true);
      callbacks.current = cb;
      const t = Date.now();
      setNow(t);
      setTimer(startTimer(title, segments, t));
    },
    [hold],
  );

  const stop = useCallback(() => {
    callbacks.current = {};
    setTimer(null);
    hold(false);
  }, [hold]);

  const pause = useCallback(() => setTimer((t) => (t ? pauseTimer(t, Date.now()) : t)), []);

  const resume = useCallback(() => {
    const n = Date.now();
    setNow(n);
    setTimer((t) => (t ? resumeTimer(t, n) : t));
  }, []);

  const addSeconds = useCallback((sec: number) => setTimer((t) => (t ? addTime(t, sec) : t)), []);

  const skip = useCallback(() => {
    const t = timerRef.current;
    if (!t || t.done) return;
    const n = Date.now();
    const { state, ended } = skipSegment(t, n);
    notify(ended);
    setNow(n);
    if (state.done) {
      setTimer(null);
      hold(false);
    } else {
      setTimer(state);
    }
  }, [notify, hold]);

  const remaining = timer ? remainingSeconds(timer, now) : 0;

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

/**
 * Für eigene Abläufe (Atemübung, Visualisierung): Ton und Display reservieren.
 * hold(true) direkt nach einem Tipp aufrufen, hold(false) am Ende. Beim Verlassen der Seite wird freigegeben.
 */
export function useSoundHold(): (on: boolean) => void {
  const holding = useRef(false);
  useEffect(
    () => () => {
      if (holding.current) releaseSound();
      holding.current = false;
    },
    [],
  );
  return useCallback((on: boolean) => {
    if (on && !holding.current) acquireSound();
    if (!on && holding.current) releaseSound();
    holding.current = on;
  }, []);
}

export function formatClock(sec: number): string {
  const s = Math.ceil(sec);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
