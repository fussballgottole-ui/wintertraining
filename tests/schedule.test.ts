import { describe, expect, it } from 'vitest';
import { getPlanDay, planEnd, testDates, weekSequence } from '../src/logic/schedule';
import { addDays } from '../src/logic/dates';
import { plan, settings4, settings6 } from './helpers';

const START = '2026-12-21'; // Montag

function active(date: string, settings = settings6) {
  const day = getPlanDay(plan, settings, date);
  if (day.status !== 'active') throw new Error(`${date} ist nicht aktiv, sondern ${day.status}`);
  return day;
}

describe('Phase und Einheit nach Datum', () => {
  it('zeigt vor dem Start einen Countdown', () => {
    const day = getPlanDay(plan, settings6, '2026-12-19');
    expect(day).toMatchObject({ status: 'before', daysUntilStart: 2, startDate: START });
  });

  it('beginnt am Startdatum mit Woche 1, Phase 1, Montag', () => {
    const day = active(START);
    expect(day.week.id).toBe('W1');
    expect(day.phase.id).toBe(1);
    expect(day.dayKey).toBe('mo');
    expect(day.planWeekNumber).toBe(1);
    expect(day.session.title).toContain('Technik und Dribbling');
  });

  it('ordnet jedem Wochentag die richtige Einheit zu', () => {
    expect(active('2026-12-22').session.title).toContain('Fitnessstudio');
    expect(active('2026-12-23').session.type).toBe('recovery');
    expect(active('2026-12-24').session.title).toContain('Zehner- und Stürmertraining');
    expect(active('2026-12-25').session.type).toBe('recovery');
    expect(active('2026-12-26').session.title).toContain('Schnelligkeit');
    expect(active('2026-12-27').session.title).toBe('Regeneration');
  });

  it('hat den Starttest am Donnerstag von Woche 1', () => {
    const blocks = active('2026-12-24').session.blocks;
    expect(blocks.some((b) => b.testSlot === 'start')).toBe(true);
    expect(active('2026-12-31').session.blocks.some((b) => b.testSlot)).toBe(false);
  });

  it('verteilt 6 Wochen auf die Phasen 1-1-2-2-3-3', () => {
    const weeks = [0, 1, 2, 3, 4, 5].map((w) => active(addDays(START, w * 7)));
    expect(weeks.map((d) => d.week.id)).toEqual(['W1', 'W2', 'W3', 'W4', 'W5', 'W6']);
    expect(weeks.map((d) => d.phase.id)).toEqual([1, 1, 2, 2, 3, 3]);
    expect(weeks.map((d) => d.phase.rpe)).toEqual([
      { min: 6, max: 7 },
      { min: 6, max: 7 },
      { min: 7, max: 8 },
      { min: 7, max: 8 },
      { min: 7, max: 8 },
      { min: 7, max: 8 },
    ]);
  });

  it('zeigt die Unterschiede zwischen Woche 1 und 2', () => {
    const shotW1 = active('2026-12-21').session.blocks.flatMap((b) => b.exercises).find((e) => e.id === 'ruhend');
    const shotW2 = active('2026-12-28').session.blocks.flatMap((b) => b.exercises).find((e) => e.id === 'ruhend');
    expect(shotW1?.intensity).toBe('ca. 80 % Kraft');
    expect(shotW2?.intensity).toBe('volle Kraft');
    const codW1 = active('2026-12-21').session.blocks.flatMap((b) => b.exercises).find((e) => e.id === 'slalom');
    const codW2 = active('2026-12-28').session.blocks.flatMap((b) => b.exercises).find((e) => e.id === 'slalom');
    expect(codW1?.intensity).toBe('75–80 %');
    expect(codW2?.intensity).toBe('80–85 %');
  });

  it('endet nach 6 Wochen am Sonntag', () => {
    expect(active('2027-01-31').week.id).toBe('W6');
    expect(getPlanDay(plan, settings6, '2027-02-01')).toMatchObject({ status: 'after', endDate: '2027-01-31' });
    expect(planEnd(plan, settings6)).toBe('2027-01-31');
  });

  it('nutzt bei 4 Wochen die Zuordnung 1 = Phase 1, 2–3 = Phase 2, 4 = Phase 3 mit Test', () => {
    const weeks = [0, 1, 2, 3].map((w) => active(addDays(START, w * 7), settings4));
    expect(weeks.map((d) => d.week.id)).toEqual(['W1', 'W3', 'W4', 'W6']);
    expect(weeks.map((d) => d.phase.id)).toEqual([1, 2, 2, 3]);
    expect(weeks[3].week.testWeek).toBe(true);
    expect(weeks.map((d) => d.planWeekNumber)).toEqual([1, 2, 3, 4]);
    expect(getPlanDay(plan, settings4, addDays(START, 28)).status).toBe('after');
  });

  it('legt ein Startdatum mitten in der Woche auf den Montag', () => {
    const settings = { ...settings6, startDate: '2026-12-23' };
    expect(active(START, settings).dayKey).toBe('mo');
    expect(getPlanDay(plan, settings, '2026-12-20').status).toBe('before');
  });

  it('kennt die Testtage für 6 und 4 Wochen', () => {
    expect(testDates(plan, settings6, 'start')).toEqual(['2026-12-24']);
    expect(testDates(plan, settings6, 'end')).toEqual(['2027-01-28', '2027-01-30']);
    expect(testDates(plan, settings4, 'end')).toEqual(['2027-01-14', '2027-01-16']);
  });
});

describe('Woche wiederholen', () => {
  it('baut die Wochenfolge mit Wiederholungen', () => {
    expect(weekSequence(6, [])).toEqual([0, 1, 2, 3, 4, 5]);
    expect(weekSequence(6, [0])).toEqual([0, 0, 1, 2, 3, 4, 5]);
    expect(weekSequence(6, [0, 1])).toEqual([0, 0, 0, 1, 2, 3, 4, 5]);
    expect(weekSequence(4, [2])).toEqual([0, 1, 2, 2, 3]);
  });

  it('verschiebt alle folgenden Wochen um eine Woche', () => {
    const settings = { ...settings6, repeatWeeks: [0] };
    const week2 = active('2026-12-28', settings);
    expect(week2.week.id).toBe('W1');
    expect(week2.isRepeat).toBe(true);
    expect(week2.weekNumber).toBe(2);
    expect(week2.planWeekNumber).toBe(1);
    expect(active('2027-01-04', settings).week.id).toBe('W2');
    expect(active('2027-02-07', settings).week.id).toBe('W6');
    expect(planEnd(plan, settings)).toBe('2027-02-07');
    expect(testDates(plan, settings, 'end')).toEqual(['2027-02-04', '2027-02-06']);
  });
});

describe('Einheit verschieben (Tage tauschen)', () => {
  const swapped = { ...settings6, swaps: [['2026-12-24', '2026-12-23']] as [string, string][] };

  it('legt die Donnerstag-Einheit (Starttest) auf Mittwoch und die Erholung auf Donnerstag', () => {
    const mi = active('2026-12-23', swapped);
    expect(mi.dayKey).toBe('mi');
    expect(mi.sessionKey).toBe('do');
    expect(mi.swappedWith).toBe('2026-12-24');
    expect(mi.session.blocks.some((b) => b.testSlot === 'start')).toBe(true);
    const doTag = active('2026-12-24', swapped);
    expect(doTag.session.type).toBe('recovery');
    expect(testDates(plan, swapped, 'start')).toEqual(['2026-12-23']);
  });

  it('ignoriert Tausch über Wochengrenzen', () => {
    const cross = { ...settings6, swaps: [['2026-12-27', '2026-12-28']] as [string, string][] };
    expect(active('2026-12-27', cross).session.title).toBe('Regeneration');
    expect(active('2026-12-28', cross).swappedWith).toBeUndefined();
  });
});

describe('Starttest nachholen', () => {
  const moved = { ...settings6, startTestDate: '2026-12-28' };

  it('legt den Starttest auf Montag von Woche 2 und ersetzt dort die geplante Einheit', () => {
    const mo = active('2026-12-28', moved);
    expect(mo.session.title).toBe('Starttest');
    expect(mo.session.type).toBe('training');
    expect(mo.movedTestFrom).toBe('2026-12-24');
    expect(mo.replacedByTest).toContain('Technik und Dribbling');
    expect(mo.session.blocks.map((b) => b.kind)).toEqual(['prep', 'test']);
    expect(testDates(plan, moved, 'start')).toEqual(['2026-12-28']);
  });

  it('nimmt den Test aus dem ursprünglichen Donnerstag heraus', () => {
    const doTag = active('2026-12-24', moved);
    expect(doTag.testMovedTo).toBe('2026-12-28');
    expect(doTag.session.blocks.some((b) => b.testSlot === 'start')).toBe(false);
    expect(doTag.session.notes ?? []).toEqual([]);
    expect(doTag.session.title).toContain('Zehner- und Stürmertraining');
  });

  it('ändert nichts, wenn der Termin dem geplanten entspricht', () => {
    const same = { ...settings6, startTestDate: '2026-12-24' };
    expect(active('2026-12-24', same).session.blocks.some((b) => b.testSlot === 'start')).toBe(true);
    expect(testDates(plan, same, 'start')).toEqual(['2026-12-24']);
  });
});
