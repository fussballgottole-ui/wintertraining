import { describe, expect, it } from 'vitest';
import { emptyTestResult } from '../src/logic/model';
import { compareTests, formatNumber, parseNumber, repeatSprintStats, scoreFromShots } from '../src/logic/testresults';
import { log, shot } from './helpers';

describe('Tests: Start vs. Ende', () => {
  it('berechnet Durchschnitt und Abfall der Wiederholsprints', () => {
    const stats = repeatSprintStats([4.5, 4.6, 4.7, 4.8, 4.9, 5.0])!;
    expect(stats.average).toBeCloseTo(4.75);
    expect(stats.drop).toBeCloseTo(0.5);
    expect(stats.dropPercent).toBeCloseTo(11.11, 1);
    expect(repeatSprintStats([4.5, null, null, null, null, null])).toBeNull();
  });

  it('vergleicht Start und Ende mit der richtigen Richtung (Zeit: weniger ist besser)', () => {
    const start = { ...emptyTestResult(), sprint10m: 1.9, standingJump: 40, shotStatic: { zone: 4, routine: 6, goals: 3 } };
    const end = { ...emptyTestResult(), sprint10m: 1.82, standingJump: 44, shotStatic: { zone: 7, routine: 9, goals: 5 } };
    const rows = compareTests(start, end);
    const sprint = rows.find((r) => r.label === '10-m-Sprint')!;
    expect(sprint.delta).toBeCloseTo(-0.08);
    expect(sprint.improved).toBe(true);
    expect(rows.find((r) => r.label.startsWith('Standsprung'))!.improved).toBe(true);
    const zoneTotal = rows.find((r) => r.section === 'Schusstest gesamt' && r.label === 'Zielzone')!;
    expect([zoneTotal.start, zoneTotal.end, zoneTotal.delta]).toEqual([4, 7, 3]);
    expect(rows.find((r) => r.label === '5-10-5')!.improved).toBeNull();
  });

  it('übernimmt Testergebnisse aus der Schuss-Erfassung', () => {
    const shots = [
      shot(true, true, true, { test: 'shotStatic', testSlot: 'start' }),
      shot(true, false, false, { test: 'shotStatic', testSlot: 'start' }),
      shot(false, true, false, { test: 'shotStatic', testSlot: 'start' }),
      shot(true, true, true, { test: 'shotDirect', testSlot: 'start' }),
      shot(true, true, true),
    ];
    expect(scoreFromShots([log('2026-12-24', { shots })], 'start', 'shotStatic')).toEqual({ count: 3, zone: 2, routine: 2, goals: 1 });
  });

  it('liest und schreibt Zahlen im deutschen Format', () => {
    expect(parseNumber('1,85')).toBe(1.85);
    expect(parseNumber(' 44 ')).toBe(44);
    expect(parseNumber('')).toBeNull();
    expect(parseNumber('abc')).toBeNull();
    expect(formatNumber(1.8, 2)).toBe('1,80');
    expect(formatNumber(null)).toBe('–');
  });
});
