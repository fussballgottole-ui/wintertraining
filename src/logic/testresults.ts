// Auswertung der Tests (Start vs. Ende).
import type { TestKey, TestSlot } from '../plan/types';
import type { SessionLog, ShotTestScore, TestResult } from './model';

export interface RepeatSprintStats {
  count: number;
  average: number;
  first: number;
  last: number;
  /** Abfall vom ersten zum letzten Sprint in Sekunden (positiv = langsamer geworden) */
  drop: number;
  /** Abfall in Prozent des ersten Sprints */
  dropPercent: number;
}

export function repeatSprintStats(times: (number | null)[]): RepeatSprintStats | null {
  const valid = times.filter((t): t is number => typeof t === 'number' && t > 0);
  if (valid.length < 2) return null;
  const first = valid[0];
  const last = valid[valid.length - 1];
  const average = valid.reduce((a, b) => a + b, 0) / valid.length;
  return {
    count: valid.length,
    average,
    first,
    last,
    drop: last - first,
    dropPercent: ((last - first) / first) * 100,
  };
}

type ShotScoreKey = 'shotStatic' | 'shotDribble' | 'shotDirect';

/** Zählt Treffer der Schuss-Erfassung für einen Test (z. B. 7 von 10 in der Zielzone). */
export function scoreFromShots(logs: SessionLog[], slot: TestSlot, key: TestKey): ShotTestScore & { count: number } {
  const shots = logs.flatMap((l) => l.shots).filter((s) => s.testSlot === slot && s.test === key);
  return {
    count: shots.length,
    zone: shots.filter((s) => s.zone).length,
    routine: shots.filter((s) => s.routine).length,
    goals: shots.filter((s) => s.goal).length,
  };
}

export function sumShotScores(result: TestResult, field: keyof ShotTestScore): number | null {
  const keys: ShotScoreKey[] = ['shotStatic', 'shotDribble', 'shotDirect'];
  const values = keys.map((k) => result[k][field]);
  if (values.every((v) => v === null)) return null;
  return values.reduce<number>((a, b) => a + (b ?? 0), 0);
}

export interface ComparisonRow {
  section: string;
  label: string;
  unit: string;
  start: number | null;
  end: number | null;
  /** end - start */
  delta: number | null;
  /** true = besser geworden, false = schlechter, null = gleich/unbekannt */
  improved: boolean | null;
  decimals: number;
}

type Getter = (r: TestResult) => number | null;

interface RowDef {
  section: string;
  label: string;
  unit: string;
  better: 'higher' | 'lower';
  decimals: number;
  get: Getter;
}

const shotRows = (section: string, key: ShotScoreKey): RowDef[] => [
  { section, label: 'Zielzone', unit: '/10', better: 'higher', decimals: 0, get: (r) => r[key].zone },
  { section, label: 'Routine', unit: '/10', better: 'higher', decimals: 0, get: (r) => r[key].routine },
  { section, label: 'Tore', unit: '/10', better: 'higher', decimals: 0, get: (r) => r[key].goals },
];

const ROWS: RowDef[] = [
  ...shotRows('Schusstest: ruhender Ball (16 m)', 'shotStatic'),
  ...shotRows('Schusstest: nach Dribbling', 'shotDribble'),
  ...shotRows('Schusstest: direkt nach Zuspiel', 'shotDirect'),
  { section: 'Schusstest gesamt', label: 'Zielzone', unit: '/30', better: 'higher', decimals: 0, get: (r) => sumShotScores(r, 'zone') },
  { section: 'Schusstest gesamt', label: 'Routine', unit: '/30', better: 'higher', decimals: 0, get: (r) => sumShotScores(r, 'routine') },
  { section: 'Schusstest gesamt', label: 'Tore', unit: '/30', better: 'higher', decimals: 0, get: (r) => sumShotScores(r, 'goals') },
  { section: 'Schusstest mit Druck (Stufe 4)', label: 'Routine', unit: '/10', better: 'higher', decimals: 0, get: (r) => r.shotPressure.routine },
  { section: 'Schusstest mit Druck (Stufe 4)', label: 'Zielzone', unit: '/10', better: 'higher', decimals: 0, get: (r) => r.shotPressure.zone },
  { section: 'Athletik', label: '10-m-Sprint', unit: 's', better: 'lower', decimals: 2, get: (r) => r.sprint10m },
  { section: 'Athletik', label: '5-10-5', unit: 's', better: 'lower', decimals: 2, get: (r) => r.agility5105 },
  { section: 'Athletik', label: 'Standsprung (Reichhöhe)', unit: 'cm', better: 'higher', decimals: 0, get: (r) => r.standingJump },
  { section: 'Wiederholsprints 6 × 30 m', label: 'Durchschnitt', unit: 's', better: 'lower', decimals: 2, get: (r) => repeatSprintStats(r.repeatSprints)?.average ?? null },
  { section: 'Wiederholsprints 6 × 30 m', label: 'Abfall 1. → 6. Sprint', unit: 's', better: 'lower', decimals: 2, get: (r) => repeatSprintStats(r.repeatSprints)?.drop ?? null },
];

export function compareTests(start: TestResult | undefined, end: TestResult | undefined): ComparisonRow[] {
  return ROWS.map((row) => {
    const a = start ? row.get(start) : null;
    const b = end ? row.get(end) : null;
    const delta = a !== null && b !== null ? b - a : null;
    let improved: boolean | null = null;
    if (delta !== null && Math.abs(delta) > 1e-9) {
      improved = row.better === 'higher' ? delta > 0 : delta < 0;
    }
    return {
      section: row.section,
      label: row.label,
      unit: row.unit,
      start: a,
      end: b,
      delta,
      improved,
      decimals: row.decimals,
    };
  });
}

/** Zahl im deutschen Format: 1,85 */
export function formatNumber(value: number | null | undefined, decimals = 0): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '–';
  return value.toFixed(decimals).replace('.', ',');
}

/** Liest "1,85" oder "1.85". Leer → null. */
export function parseNumber(input: string): number | null {
  const cleaned = input.trim().replace(',', '.');
  if (cleaned === '') return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}
