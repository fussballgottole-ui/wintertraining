// Auswertung des Visualisierungs-Tests.
import type { VisualizationTest } from '../plan/types';
import type { ISODate } from './dates';
import type { Settings, VisualizationResult } from './model';
import { calendarWeekOf } from './schedule';

export interface DimensionScore {
  id: string;
  dimension: string;
  score: number | null;
  tip: string;
}

export interface VisualizationEvaluation {
  /** Alle Szenen bewertet */
  complete: boolean;
  total: number;
  max: number;
  /** Anteil am Höchstwert (0–1) */
  share: number;
  level: { label: string; text: string };
  dimensions: DimensionScore[];
  /** Schwächste Bereiche (höchstens zwei) – hier lohnt sich das Üben am meisten */
  focus: DimensionScore[];
}

export function evaluateVisualization(test: VisualizationTest, result: Pick<VisualizationResult, 'scores'>): VisualizationEvaluation {
  const dimensions = test.items.map((item) => {
    const raw = result.scores[item.id];
    const valid = typeof raw === 'number' && raw >= test.scale.min && raw <= test.scale.max;
    return { id: item.id, dimension: item.dimension, score: valid ? raw : null, tip: item.tip };
  });
  const scored = dimensions.filter((d): d is DimensionScore & { score: number } => d.score !== null);
  const total = scored.reduce((sum, d) => sum + d.score, 0);
  const max = test.items.length * test.scale.max;
  const share = max > 0 ? total / max : 0;
  const level = [...test.levels].sort((a, b) => b.min - a.min).find((l) => share >= l.min) ?? test.levels[test.levels.length - 1];

  let focus: DimensionScore[] = [];
  if (scored.length > 0) {
    const lowest = Math.min(...scored.map((d) => d.score));
    if (lowest < test.scale.max) focus = scored.filter((d) => d.score === lowest).slice(0, 2);
  }

  return {
    complete: scored.length === test.items.length,
    total,
    max,
    share,
    level: { label: level.label, text: level.text },
    dimensions,
    focus,
  };
}

/** Ergebnisse nach Datum sortiert (älteste zuerst). */
export function sortResults(results: VisualizationResult[] = []): VisualizationResult[] {
  return [...results].sort((a, b) => (a.date === b.date ? a.id.localeCompare(b.id) : a.date < b.date ? -1 : 1));
}

export interface DimensionComparison {
  id: string;
  dimension: string;
  first: number | null;
  latest: number | null;
  delta: number | null;
}

/** Erster gegen letzten Test, Bereich für Bereich. */
export function compareVisualization(test: VisualizationTest, first: VisualizationResult, latest: VisualizationResult): DimensionComparison[] {
  return test.items.map((item) => {
    const a = typeof first.scores[item.id] === 'number' ? first.scores[item.id] : null;
    const b = typeof latest.scores[item.id] === 'number' ? latest.scores[item.id] : null;
    return { id: item.id, dimension: item.dimension, first: a, latest: b, delta: a !== null && b !== null ? b - a : null };
  });
}

/**
 * Anteil am Höchstwert je Kalenderwoche (letzter Test der Woche) für das Verlaufsdiagramm.
 * Tests vor dem Start zählen zu Woche 1.
 */
export function visualizationByWeek(
  test: VisualizationTest,
  settings: Settings,
  results: VisualizationResult[] = [],
  totalWeeks: number,
): (number | null)[] {
  const weeks: (number | null)[] = Array.from({ length: totalWeeks }, () => null);
  for (const r of sortResults(results)) {
    const ev = evaluateVisualization(test, r);
    if (!ev.complete) continue;
    const cw = Math.max(0, calendarWeekOf(settings, r.date));
    if (cw < totalWeeks) weeks[cw] = ev.share;
  }
  return weeks;
}

export function newResultId(date: ISODate): string {
  return `${date}-${Date.now().toString(36)}`;
}
