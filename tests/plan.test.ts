import { describe, expect, it } from 'vitest';
import { formatDose, formatRest, validatePlan } from '../src/plan/plan';
import { DAY_KEYS, type Plan } from '../src/plan/types';
import { plan } from './helpers';

const clone = (): Plan => JSON.parse(JSON.stringify(plan));

describe('plan.json', () => {
  it('ist gültig', () => {
    expect(validatePlan(plan)).toEqual([]);
  });

  it('hat für 4 und 6 Wochen eine Zuordnung und jede Woche alle 7 Tage', () => {
    expect(Object.keys(plan.schedules).sort()).toEqual(['4', '6']);
    for (const week of plan.weeks) {
      expect(Object.keys(week.days).sort()).toEqual([...DAY_KEYS].sort());
    }
  });

  it('hat die Trainingstage Mo, Di, Do, Sa und Erholung Mi, Fr, So', () => {
    for (const week of plan.weeks) {
      const types = DAY_KEYS.map((d) => week.days[d].type);
      expect(types).toEqual(['training', 'training', 'recovery', 'training', 'recovery', 'training', 'recovery']);
    }
  });

  it('hält am Dienstag die Regeln des Plans ein (Copenhagen immer, Sprünge nur Woche 3–5, Woche 6 nur 2 Sätze)', () => {
    const jumps = ['weitsprung', 'hops'];
    for (const week of plan.weeks) {
      const exercises = week.days.di.blocks.flatMap((b) => b.exercises);
      const ids = exercises.map((e) => e.id);
      expect(ids).toContain('copenhagen');
      expect(ids.some((id) => jumps.includes(id))).toBe(['W3', 'W4', 'W5'].includes(week.id));
      if (week.id === 'W6') {
        for (const e of exercises.filter((e) => e.sets !== undefined && e.id !== 'copenhagen')) expect(e.sets).toBeLessThanOrEqual(2);
      }
    }
  });

  it('findet Fehler in einem geänderten Plan', () => {
    const broken = clone();
    broken.schedules['6'][5] = 'W9';
    broken.weeks[0].days.mo.blocks[1].exercises[1].id = 'wandpass';
    broken.weeks[0].days.mo.blocks[2].exercises[1].pressureLevel = 7;
    const errors = validatePlan(broken);
    expect(errors).toContain('schedules.6: Woche "W9" gibt es nicht.');
    expect(errors.some((e) => e.includes('"wandpass" ist doppelt'))).toBe(true);
    expect(errors.some((e) => e.includes('Druckstufe 7'))).toBe(true);
    expect(validatePlan('kein plan')).toEqual(['Der Plan ist kein JSON-Objekt.']);
  });

  it('formatiert Sätze, Wiederholungen und Pausen', () => {
    expect(formatDose({ id: 'x', name: 'x', sets: 3, reps: 8, perSide: 'pro Bein' })).toBe('3 × 8 pro Bein');
    expect(formatDose({ id: 'x', name: 'x', sets: 4, durationSec: 45 })).toBe('4 × 45 s');
    expect(formatDose({ id: 'x', name: 'x', sets: 3, durationSec: 240 })).toBe('3 × 4 Min.');
    expect(formatDose({ id: 'x', name: 'x', sets: 2, shots: 6 })).toBe('2 × 6 Schüsse');
    expect(formatDose({ id: 'x', name: 'x', sets: 1, shots: 10 })).toBe('10 Schüsse');
    expect(formatDose({ id: 'x', name: 'x', sets: 6, setLabel: 'Durchgänge' })).toBe('6 Durchgänge');
    expect(formatDose({ id: 'x', name: 'x', sets: 6, distance: '10 m' })).toBe('6 × 10 m');
    expect(formatRest({ id: 'x', name: 'x', restSec: 90 })).toBe('Pause 90 s');
    expect(formatRest({ id: 'x', name: 'x', restSec: 180, restNote: '3 Min. traben' })).toBe('Pause 3 Min. (3 Min. traben)');
  });
});
