// Ablauf von Satz- und Pausen-Timern als reine Funktionen (ohne Ton und React).
import type { Exercise } from '../plan/types';

export interface Segment {
  label: string;
  seconds: number;
  kind: 'work' | 'rest';
  /** Satznummer (bei Belastungsabschnitten), wird nach Ablauf abgehakt */
  setNumber?: number;
}

export interface TimerState {
  title: string;
  segments: Segment[];
  index: number;
  /** Ende des aktuellen Abschnitts (ms seit 1970); null = pausiert oder fertig */
  endsAt: number | null;
  pausedRemaining: number | null;
  done: boolean;
}

export interface EndedSegment {
  segment: Segment;
  index: number;
}

export function startTimer(title: string, segments: Segment[], now: number): TimerState {
  if (segments.length === 0) throw new Error('Timer ohne Abschnitte');
  return { title, segments, index: 0, endsAt: now + segments[0].seconds * 1000, pausedRemaining: null, done: false };
}

/**
 * Schaltet weiter, wenn Abschnitte abgelaufen sind. Der nächste Abschnitt beginnt
 * genau am Ende des vorherigen – auch wenn die App kurz im Hintergrund war.
 */
export function advanceTimer(state: TimerState, now: number): { state: TimerState; ended: EndedSegment[] } {
  const ended: EndedSegment[] = [];
  let s = state;
  while (!s.done && s.endsAt !== null && now >= s.endsAt) {
    ended.push({ segment: s.segments[s.index], index: s.index });
    if (s.index + 1 < s.segments.length) {
      const next = s.index + 1;
      s = { ...s, index: next, endsAt: s.endsAt + s.segments[next].seconds * 1000 };
    } else {
      s = { ...s, endsAt: null, done: true };
    }
  }
  return { state: s, ended };
}

export function pauseTimer(state: TimerState, now: number): TimerState {
  if (state.done || state.endsAt === null) return state;
  return { ...state, endsAt: null, pausedRemaining: Math.max(0, state.endsAt - now) };
}

export function resumeTimer(state: TimerState, now: number): TimerState {
  if (state.done || state.pausedRemaining === null) return state;
  return { ...state, endsAt: now + state.pausedRemaining, pausedRemaining: null };
}

export function addTime(state: TimerState, seconds: number): TimerState {
  if (state.done) return state;
  if (state.endsAt !== null) return { ...state, endsAt: state.endsAt + seconds * 1000 };
  if (state.pausedRemaining !== null) return { ...state, pausedRemaining: state.pausedRemaining + seconds * 1000 };
  return state;
}

/** Aktuellen Abschnitt sofort beenden (zählt wie abgelaufen, z. B. Satz früher fertig). */
export function skipSegment(state: TimerState, now: number): { state: TimerState; ended: EndedSegment[] } {
  if (state.done) return { state, ended: [] };
  const ended = [{ segment: state.segments[state.index], index: state.index }];
  if (state.index + 1 < state.segments.length) {
    const next = state.index + 1;
    return {
      state: { ...state, index: next, endsAt: now + state.segments[next].seconds * 1000, pausedRemaining: null },
      ended,
    };
  }
  return { state: { ...state, endsAt: null, pausedRemaining: null, done: true }, ended };
}

export function remainingSeconds(state: TimerState, now: number): number {
  if (state.done) return 0;
  if (state.endsAt !== null) return Math.max(0, (state.endsAt - now) / 1000);
  if (state.pausedRemaining !== null) return state.pausedRemaining / 1000;
  return 0;
}

// ---------- Töne ----------

/**
 * tick  = kurzer Countdown-Piep (3, 2, 1)
 * pause = Satz fertig, Pause beginnt (2 Pieptöne)
 * go    = Pause vorbei, los geht's (3 steigende Pieptöne)
 * done  = alles fertig (langer Ton)
 */
export type SoundKind = 'tick' | 'pause' | 'go' | 'done';

export interface SoundEvent {
  at: number;
  kind: SoundKind;
}

/** Welcher Ton am Ende eines Abschnitts kommt. */
export function endSound(segments: Segment[], index: number): SoundKind {
  const seg = segments[index];
  const next = segments[index + 1];
  if (!next) return seg.kind === 'rest' ? 'go' : 'done';
  return next.kind === 'work' ? 'go' : 'pause';
}

/** Alle noch kommenden Töne des laufenden Timers, mit Zeitpunkt. */
export function soundEvents(state: TimerState, now: number): SoundEvent[] {
  if (state.done || state.endsAt === null) return [];
  const events: SoundEvent[] = [];
  let end = state.endsAt;
  for (let i = state.index; i < state.segments.length; i++) {
    const seg = state.segments[i];
    if (i > state.index) end += seg.seconds * 1000;
    if (seg.seconds >= 6) {
      for (const before of [3, 2, 1]) {
        const at = end - before * 1000;
        if (at > now) events.push({ at, kind: 'tick' });
      }
    }
    if (end > now) events.push({ at: end, kind: endSound(state.segments, i) });
  }
  return events;
}

// ---------- Sätze automatisch hintereinander ----------

function formatSec(sec: number): string {
  return sec >= 120 && sec % 60 === 0 ? `${sec / 60} Min.` : `${sec} s`;
}

/** Kurze Pause zum Seitenwechsel bei "pro Seite"-Übungen (z. B. Seitstütz). */
export const SIDE_SWITCH_SEC = 5;

/**
 * Für Zeitübungen (z. B. 4 × 45 s, Pause 30 s): alle offenen Sätze mit Pausen
 * dazwischen, damit der Timer von selbst weiterläuft. Ohne Pausenangabe im Plan
 * läuft nur der nächste Satz (sonst kämen die Sätze ohne Erholung direkt hintereinander).
 * Bei "pro Seite" besteht ein Satz aus Seite 1, kurzem Wechsel und Seite 2.
 */
export function timedSetSegments(ex: Exercise, doneSets: number): Segment[] {
  const sets = ex.sets ?? 1;
  const dur = ex.durationSec;
  if (!dur || doneSets >= sets) return [];
  const oneSet = (n: number): Segment[] => {
    const base = `Satz ${n}/${sets}`;
    if (!ex.perSide) return [{ label: `${base} · ${formatSec(dur)}`, seconds: dur, kind: 'work', setNumber: n }];
    return [
      { label: `${base} · Seite 1 · ${formatSec(dur)}`, seconds: dur, kind: 'work' },
      { label: 'Seite wechseln', seconds: SIDE_SWITCH_SEC, kind: 'rest' },
      { label: `${base} · Seite 2 · ${formatSec(dur)}`, seconds: dur, kind: 'work', setNumber: n },
    ];
  };
  if (!ex.restSec) return oneSet(doneSets + 1);
  const segments: Segment[] = [];
  for (let n = doneSets + 1; n <= sets; n++) {
    segments.push(...oneSet(n));
    if (n < sets) {
      segments.push({ label: `${ex.restNote ?? 'Pause'} → Satz ${n + 1}/${sets}`, seconds: ex.restSec, kind: 'rest' });
    }
  }
  return segments;
}

/** Pause nach einem abgehakten Satz (Übungen mit Wiederholungen). */
export function restSegment(ex: Exercise, nextSet: number, totalSets: number): Segment | null {
  if (!ex.restSec) return null;
  return { label: `${ex.restNote ?? 'Pause'} → Satz ${nextSet}/${totalSets}`, seconds: ex.restSec, kind: 'rest' };
}
