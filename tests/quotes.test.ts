import { describe, expect, it } from 'vitest';
import { challengePassed, challengeTarget, computeRates, formatPercent, ratesByPressure } from '../src/logic/quotes';
import { shot } from './helpers';

describe('Quoten', () => {
  it('gibt ohne Schüsse keine Quote', () => {
    const r = computeRates([]);
    expect(r).toMatchObject({ count: 0, routineRate: null, zoneRate: null, goalRate: null });
    expect(formatPercent(r.routineRate)).toBe('–');
  });

  it('berechnet Routine-, Zielzonen- und Torquote', () => {
    const r = computeRates([shot(true, true, true), shot(true, true, false), shot(true, false, false), shot(false, false, false)]);
    expect(r).toMatchObject({ count: 4, routine: 3, zone: 2, goal: 1 });
    expect(r.routineRate).toBe(0.75);
    expect(r.zoneRate).toBe(0.5);
    expect(r.goalRate).toBe(0.25);
    expect(formatPercent(r.routineRate)).toBe('75 %');
    expect(formatPercent(2 / 3)).toBe('67 %');
  });

  it('trennt nach Druckstufe', () => {
    const rates = ratesByPressure([
      shot(true, false, false, { pressureLevel: 3 }),
      shot(false, false, false, { pressureLevel: 1 }),
      shot(true, true, true, { pressureLevel: 3 }),
    ]);
    expect(rates.map((r) => [r.level, r.count, r.routineRate])).toEqual([
      [1, 1, 0],
      [3, 2, 1],
    ]);
  });

  it('rechnet die Challenge (3 von 5) auf andere Seriengrößen um', () => {
    expect(challengeTarget(5, 3, 5)).toBe(3);
    expect(challengeTarget(6, 3, 5)).toBe(4);
    expect(challengeTarget(10, 3, 5)).toBe(6);
    expect(challengeTarget(4, 3, 5)).toBe(3);
    const series = [shot(true, true, false), shot(true, true, false), shot(true, false, false), shot(true, true, true), shot(true, false, false)];
    expect(challengePassed(series, 3, 5)).toBe(true);
    expect(challengePassed(series.slice(1), 3, 5)).toBe(false);
  });
});
