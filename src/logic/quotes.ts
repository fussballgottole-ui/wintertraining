// Quoten aus der Schuss-für-Schuss-Erfassung.
import type { Shot } from './model';

export interface Rates {
  count: number;
  routine: number;
  zone: number;
  goal: number;
  routineRate: number | null;
  zoneRate: number | null;
  goalRate: number | null;
}

export function computeRates(shots: Shot[]): Rates {
  const count = shots.length;
  const routine = shots.filter((s) => s.routine).length;
  const zone = shots.filter((s) => s.zone).length;
  const goal = shots.filter((s) => s.goal).length;
  const rate = (n: number) => (count === 0 ? null : n / count);
  return {
    count,
    routine,
    zone,
    goal,
    routineRate: rate(routine),
    zoneRate: rate(zone),
    goalRate: rate(goal),
  };
}

export interface LevelRates extends Rates {
  level: number;
}

/** Quoten je Druckstufe, aufsteigend sortiert. */
export function ratesByPressure(shots: Shot[]): LevelRates[] {
  const levels = [...new Set(shots.map((s) => s.pressureLevel))].sort((a, b) => a - b);
  return levels.map((level) => ({
    level,
    ...computeRates(shots.filter((s) => s.pressureLevel === level)),
  }));
}

/** "73 %" oder "–" */
export function formatPercent(rate: number | null | undefined): string {
  if (rate === null || rate === undefined || Number.isNaN(rate)) return '–';
  return `${Math.round(rate * 100)} %`;
}

/**
 * Challenge mit Einsatz (Druck-Leiter Stufe 3): z. B. 3 von 5 in die Zielzone.
 * Für andere Seriengrößen wird die Quote übertragen (6 Schüsse → 4 nötig).
 */
export function challengeTarget(seriesSize: number, hits: number, of: number): number {
  return Math.ceil((hits / of) * seriesSize - 1e-9);
}

export function challengePassed(series: Shot[], hits: number, of: number): boolean {
  const needed = challengeTarget(series.length, hits, of);
  return series.filter((s) => s.zone).length >= needed;
}
