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

  it('hat am Dienstag 6 Übungen mit Copenhagen-Plank und Ball Curl und hält die Steigerung ein', () => {
    const main = (id: string) => plan.weeks.find((w) => w.id === id)!.days.di.blocks.filter((b) => b.kind === 'main').flatMap((b) => b.exercises);
    for (const week of plan.weeks) {
      const exercises = main(week.id);
      expect(exercises).toHaveLength(6);
      expect(exercises.map((e) => e.id)).toContain('copenhagen'); // Leiste
      expect(exercises.map((e) => e.id)).toContain('ballcurl'); // Oberschenkel-Rückseite für die Sprints
      if (week.id === 'W6') {
        for (const e of exercises.filter((e) => e.id !== 'copenhagen')) expect(e.sets).toBeLessThanOrEqual(2);
      }
    }
    // Phase 2 mehr Wiederholungen als Phase 1, Woche 5 weniger Sätze als Phase 2
    const reps = (id: string) => main(id).find((e) => e.id === 'pullthrough')!;
    expect(Number(reps('W3').reps)).toBeGreaterThan(Number(reps('W1').reps));
    expect(reps('W5').sets!).toBeLessThan(reps('W3').sets!);
  });

  it('hat den Copenhagen-Plank 2× pro Woche (Montag und Dienstag)', () => {
    for (const week of plan.weeks) {
      for (const day of ['mo', 'di'] as const) {
        expect(week.days[day].blocks.flatMap((b) => b.exercises).some((e) => e.id === 'copenhagen')).toBe(true);
      }
    }
  });

  it('hat für jede Übung eine Anleitung „So geht\'s“ (außer Werkzeugen wie Atemübung)', () => {
    const missing = new Set<string>();
    for (const week of plan.weeks) {
      for (const day of DAY_KEYS) {
        for (const ex of week.days[day].blocks.flatMap((b) => b.exercises)) {
          if (!ex.tool && !plan.guides?.[ex.guideId ?? ex.id]) missing.add(ex.id);
        }
      }
    }
    expect([...missing]).toEqual([]);
  });

  it('findet kaputte Anleitungen', () => {
    const broken = clone();
    broken.guides = { ...broken.guides, slalom: { steps: [] } };
    expect(validatePlan(broken)).toContain('guides.slalom: "steps" braucht mindestens einen Schritt (Text).');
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
