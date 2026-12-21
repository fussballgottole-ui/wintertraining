import { describe, expect, it } from 'vitest';
import {
  addTime,
  advanceTimer,
  endSound,
  pauseTimer,
  remainingSeconds,
  resumeTimer,
  skipSegment,
  soundEvents,
  startTimer,
  timedSetSegments,
  type Segment,
} from '../src/logic/timerEngine';
import type { Exercise } from '../src/plan/types';

const wandpass: Exercise = { id: 'wandpass', name: 'Wandpässe', sets: 4, durationSec: 45, restSec: 30 };
const ausdauer: Exercise = { id: 'ausdauer', name: 'Ausdauerlauf', sets: 3, durationSec: 240, restSec: 180, restNote: '3 Min. traben' };
const plank: Exercise = { id: 'plank', name: 'Plank', sets: 3, durationSec: 30 };
const copenhagen: Exercise = { id: 'copenhagen', name: 'Copenhagen', sets: 3, durationSec: 20, perSide: 'pro Seite', restSec: 45 };

describe('Sätze laufen automatisch weiter', () => {
  it('reiht alle offenen Sätze mit Pausen aneinander', () => {
    const segs = timedSetSegments(wandpass, 0);
    expect(segs.map((s) => [s.kind, s.seconds, s.setNumber ?? null])).toEqual([
      ['work', 45, 1],
      ['rest', 30, null],
      ['work', 45, 2],
      ['rest', 30, null],
      ['work', 45, 3],
      ['rest', 30, null],
      ['work', 45, 4],
    ]);
    expect(segs[0].label).toBe('Satz 1/4 · 45 s');
    expect(segs[1].label).toBe('Pause → Satz 2/4');
  });

  it('macht ab dem nächsten offenen Satz weiter', () => {
    expect(timedSetSegments(wandpass, 2).map((s) => s.setNumber ?? '-')).toEqual([3, '-', 4]);
    expect(timedSetSegments(wandpass, 4)).toEqual([]);
  });

  it('nutzt den Pausentext aus dem Plan (z. B. traben)', () => {
    const segs = timedSetSegments(ausdauer, 0);
    expect(segs[0].label).toBe('Satz 1/3 · 4 Min.');
    expect(segs[1]).toMatchObject({ label: '3 Min. traben → Satz 2/3', seconds: 180 });
  });

  it('startet ohne Pausenangabe nur den nächsten Satz (keine Sätze ohne Erholung)', () => {
    expect(timedSetSegments(plank, 1)).toEqual([{ label: 'Satz 2/3 · 30 s', seconds: 30, kind: 'work', setNumber: 2 }]);
  });

  it('teilt „pro Seite“-Sätze in Seite 1, Wechsel, Seite 2', () => {
    const segs = timedSetSegments(copenhagen, 2);
    expect(segs.map((s) => [s.label, s.kind, s.seconds, s.setNumber ?? null])).toEqual([
      ['Satz 3/3 · Seite 1 · 20 s', 'work', 20, null],
      ['Seite wechseln', 'rest', 5, null],
      ['Satz 3/3 · Seite 2 · 20 s', 'work', 20, 3],
    ]);
  });
});

describe('Timer-Ablauf', () => {
  const segs = timedSetSegments(wandpass, 0);

  it('schaltet genau am Ende jedes Abschnitts weiter – auch nach längerer Zeit im Hintergrund', () => {
    const t0 = 1_000_000;
    let state = startTimer('Wandpässe', segs, t0);
    let r = advanceTimer(state, t0 + 44_999);
    expect(r.ended).toEqual([]);
    r = advanceTimer(state, t0 + 45_000);
    expect(r.ended.map((e) => e.segment.setNumber)).toEqual([1]);
    expect(r.state.index).toBe(1);
    expect(r.state.endsAt).toBe(t0 + 75_000);
    // 3 Minuten später: alle verpassten Abschnitte werden nachgeholt
    state = r.state;
    r = advanceTimer(state, t0 + 200_000);
    expect(r.ended.map((e) => e.segment.label)).toEqual(['Pause → Satz 2/4', 'Satz 2/4 · 45 s', 'Pause → Satz 3/4', 'Satz 3/4 · 45 s']);
    expect(r.state.endsAt).toBe(t0 + 225_000); // Ende von Pause 3 – exakt verkettet
    r = advanceTimer(r.state, t0 + 270_000);
    expect(r.state.done).toBe(true);
    expect(r.ended.at(-1)!.segment.setNumber).toBe(4);
  });

  it('pausiert, setzt fort und verlängert', () => {
    const t0 = 0;
    let s = startTimer('x', segs, t0);
    s = pauseTimer(s, 10_000);
    expect(remainingSeconds(s, 99_999)).toBe(35);
    s = addTime(s, 15);
    s = resumeTimer(s, 100_000);
    expect(s.endsAt).toBe(150_000);
  });

  it('überspringt den aktuellen Abschnitt und zählt den Satz als erledigt', () => {
    const s = startTimer('x', segs, 0);
    const r = skipSegment(s, 20_000);
    expect(r.ended[0].segment.setNumber).toBe(1);
    expect(r.state.index).toBe(1);
    expect(r.state.endsAt).toBe(50_000);
  });
});

describe('Pieptöne', () => {
  const rest: Segment = { label: 'Pause', seconds: 30, kind: 'rest' };

  it('piept „Pause“ nach einem Satz, „Los“ nach einer Pause und „Fertig“ am Schluss', () => {
    const segs = timedSetSegments(wandpass, 2); // Satz 3, Pause, Satz 4
    expect([0, 1, 2].map((i) => endSound(segs, i))).toEqual(['pause', 'go', 'done']);
    expect(endSound([rest], 0)).toBe('go'); // Pause nach abgehaktem Satz → los
  });

  it('plant Countdown (3-2-1) und Endton für jeden kommenden Abschnitt', () => {
    const segs = timedSetSegments(wandpass, 2);
    const events = soundEvents(startTimer('x', segs, 0), 0);
    expect(events).toEqual([
      { at: 42_000, kind: 'tick' },
      { at: 43_000, kind: 'tick' },
      { at: 44_000, kind: 'tick' },
      { at: 45_000, kind: 'pause' },
      { at: 72_000, kind: 'tick' },
      { at: 73_000, kind: 'tick' },
      { at: 74_000, kind: 'tick' },
      { at: 75_000, kind: 'go' },
      { at: 117_000, kind: 'tick' },
      { at: 118_000, kind: 'tick' },
      { at: 119_000, kind: 'tick' },
      { at: 120_000, kind: 'done' },
    ]);
  });

  it('lässt vergangene Töne weg, piept bei kurzen Abschnitten ohne Countdown und schweigt in der Pause', () => {
    const s = startTimer('x', timedSetSegments(wandpass, 2), 0);
    expect(soundEvents(s, 43_500)[0]).toEqual({ at: 44_000, kind: 'tick' });
    const sides = soundEvents(startTimer('x', timedSetSegments(copenhagen, 2), 0), 0);
    expect(sides.filter((e) => e.at > 20_000 && e.at <= 25_000)).toEqual([{ at: 25_000, kind: 'go' }]);
    expect(soundEvents(pauseTimer(s, 1_000), 1_000)).toEqual([]);
  });
});
