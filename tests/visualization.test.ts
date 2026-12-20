import { describe, expect, it } from 'vitest';
import { compareVisualization, evaluateVisualization, sortResults, visualizationByWeek } from '../src/logic/visualization';
import type { VisualizationResult } from '../src/logic/model';
import { validatePlan } from '../src/plan/plan';
import { DAY_KEYS, type Plan } from '../src/plan/types';
import { parseBackup } from '../src/store/storage';
import { emptyData } from '../src/store/storage';
import { plan, settings6 } from './helpers';

const test = plan.mental.visualizationTest!;
const ids = test.items.map((i) => i.id);

function result(values: number[], date = '2026-12-24', id = date): VisualizationResult {
  return { id, date, scores: Object.fromEntries(ids.map((k, i) => [k, values[i]])) };
}

describe('Visualisierungs-Test: Plan', () => {
  it('hat 6 Szenen mit Skala 1–5 und Tipps', () => {
    expect(ids).toEqual(['sehen', 'fuehlen', 'hoeren', 'kontrolle', 'ruhe', 'reset']);
    expect(test.scale).toMatchObject({ min: 1, max: 5 });
    expect(test.items.every((i) => i.tip.length > 20)).toBe(true);
  });

  it('steht im Starttest, im Endtest und freiwillig jeden Sonntag im Plan', () => {
    const hasTest = (weekId: string, day: (typeof DAY_KEYS)[number]) =>
      plan.weeks
        .find((w) => w.id === weekId)!
        .days[day].blocks.some((b) => b.exercises.some((e) => e.tool === 'visualizationTest'));
    expect(hasTest('W1', 'do')).toBe(true);
    expect(hasTest('W6', 'do')).toBe(true);
    for (const w of plan.weeks) expect(hasTest(w.id, 'so')).toBe(true);
    expect(hasTest('W2', 'do')).toBe(false);
  });

  it('meldet Fehler im Test-Teil des Plans', () => {
    const broken: Plan = JSON.parse(JSON.stringify(plan));
    broken.mental.visualizationTest!.items[1].id = 'sehen';
    broken.mental.visualizationTest!.scale.min = 5;
    const errors = validatePlan(broken);
    expect(errors).toContain('mental.visualizationTest: Szene "sehen" ist doppelt.');
    expect(errors).toContain('"mental.visualizationTest.scale" braucht min < max.');
  });

  it('funktioniert auch mit einem Plan ohne Visualisierungs-Test', () => {
    const without: Plan = JSON.parse(JSON.stringify(plan));
    delete without.mental.visualizationTest;
    expect(validatePlan(without)).toEqual([]);
  });
});

describe('Visualisierungs-Test: Auswertung', () => {
  it('wertet volle Punktzahl als „Sehr klar“ ohne Fokus-Bereich', () => {
    const ev = evaluateVisualization(test, result([5, 5, 5, 5, 5, 5]));
    expect(ev).toMatchObject({ complete: true, total: 30, max: 30, share: 1 });
    expect(ev.level.label).toBe('Sehr klar');
    expect(ev.focus).toEqual([]);
  });

  it('findet die schwächsten Bereiche und gibt deren Tipps', () => {
    const ev = evaluateVisualization(test, result([4, 2, 3, 2, 4, 3]));
    expect(ev.total).toBe(18);
    expect(ev.level.label).toBe('Ausbaufähig');
    expect(ev.focus.map((f) => f.dimension)).toEqual(['Bewegung fühlen', 'Kontrolle']);
    expect(ev.focus[0].tip).toContain('Bewegung');
  });

  it('zeigt höchstens zwei Fokus-Bereiche', () => {
    expect(evaluateVisualization(test, result([1, 1, 1, 1, 1, 1])).focus).toHaveLength(2);
  });

  it('ordnet die Stufen an den Grenzen richtig zu', () => {
    const label = (total: number) => {
      const v = [5, 5, 5, 5, 5, 5];
      let rest = 30 - total;
      for (let i = 0; rest > 0; i = (i + 1) % 6) {
        if (v[i] > 1) {
          v[i]--;
          rest--;
        }
      }
      return evaluateVisualization(test, result(v)).level.label;
    };
    expect(label(25)).toBe('Sehr klar');
    expect(label(24)).toBe('Gut');
    expect(label(19)).toBe('Gut');
    expect(label(18)).toBe('Ausbaufähig');
    expect(label(13)).toBe('Ausbaufähig');
    expect(label(12)).toBe('Am Anfang');
  });

  it('erkennt unvollständige Tests und ignoriert Werte außerhalb der Skala', () => {
    const ev = evaluateVisualization(test, { scores: { sehen: 4, fuehlen: 9, hoeren: 0 } });
    expect(ev.complete).toBe(false);
    expect(ev.total).toBe(4);
    expect(ev.dimensions.find((d) => d.id === 'fuehlen')!.score).toBeNull();
  });

  it('vergleicht ersten und letzten Test je Bereich', () => {
    const rows = compareVisualization(test, result([2, 2, 3, 2, 3, 2]), result([4, 3, 3, 4, 3, 4], '2027-01-28'));
    expect(rows.map((r) => r.delta)).toEqual([2, 1, 0, 2, 0, 2]);
  });

  it('baut den Wochenverlauf (letzter Test der Woche zählt)', () => {
    const results = [
      result([3, 3, 3, 3, 3, 3], '2026-12-20', 'a'), // vor dem Start → Woche 1
      result([4, 4, 4, 4, 4, 4], '2026-12-27', 'b'), // Woche 1, später
      result([5, 5, 5, 5, 5, 5], '2027-01-10', 'c'), // Woche 3
      { id: 'd', date: '2027-01-11', scores: { sehen: 5 } }, // unvollständig
    ];
    const weeks = visualizationByWeek(test, settings6, results, 6);
    expect(weeks[0]).toBeCloseTo(24 / 30);
    expect(weeks[1]).toBeNull();
    expect(weeks[2]).toBe(1);
    expect(weeks[3]).toBeNull();
    expect(sortResults(results).map((r) => r.id)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('übernimmt Testergebnisse aus einem Backup', () => {
    const data = { ...emptyData(), visualizationResults: [result([3, 3, 3, 3, 3, 3])] };
    const parsed = parseBackup(JSON.stringify(data));
    expect(parsed.ok && parsed.data.visualizationResults).toHaveLength(1);
    const old = parseBackup(JSON.stringify(emptyData()));
    expect(old.ok && old.data.visualizationResults).toBeUndefined();
  });
});
