// Gespeicherte Daten (Protokoll, Einstellungen, Tests).
import type { DayKey, Plan, SessionType, TestKey, TestSlot } from '../plan/types';
import type { ISODate } from './dates';

export interface Settings {
  /** Montag von Woche 1 */
  startDate: ISODate;
  /** Länge der Winterpause: Schlüssel in plan.schedules, z. B. 6 oder 4 */
  breakWeeks: number;
  /**
   * Kalenderwochen (0 = erste Woche), deren Inhalt in der jeweils
   * folgenden Woche wiederholt wird.
   */
  repeatWeeks: number[];
  /**
   * always = Pieptöne immer hörbar, auch im Lautlos-Modus (Musik anderer Apps pausiert);
   * mix = Töne über die Musik, iPhone darf nicht lautlos sein. Fehlt = always.
   */
  soundMode?: 'always' | 'mix';
  /**
   * Getauschte Tage innerhalb einer Woche, z. B. ["2026-12-23", "2026-12-24"]:
   * Die Einheit vom 24. findet am 23. statt und umgekehrt.
   */
  swaps?: [ISODate, ISODate][];
  /**
   * Starttest an einem anderen Tag nachholen (z. B. weil er auf Heiligabend fiel).
   * Er ersetzt an diesem Tag die geplante Einheit.
   */
  startTestDate?: ISODate;
}

export interface Shot {
  id: string;
  /** Übung, zu der der Schuss gehört. Fehlt bei freien Schüssen. */
  exerciseId?: string;
  pressureLevel: number;
  routine: boolean;
  zone: boolean;
  goal: boolean;
  weakFoot?: boolean;
  test?: TestKey;
  testSlot?: TestSlot;
  /** Zeitpunkt (ISO) */
  at: string;
}

export interface SessionLog {
  /** Geplanter Tag der Einheit (Schlüssel) */
  date: ISODate;
  weekId: string;
  dayKey: DayKey;
  calendarWeek: number;
  sessionTitle: string;
  sessionType: SessionType;
  startedAt?: string;
  finishedAt?: string;
  /** Einheit wegen Ziehen in der Leiste beendet */
  aborted?: boolean;
  /**
   * Statt der geplanten Einheit etwas anderes gemacht (z. B. Mannschaftstraining).
   * Gilt nur für diesen Tag. Zählt als erledigt, der RPE aber nicht für den Zielbereich.
   */
  replacement?: { title: string; note?: string };
  /** Erledigte Sätze je Übungs-ID */
  doneSets: Record<string, number>;
  shots: Shot[];
  rpe?: number;
  groin?: number;
  nervousNote?: string;
  /** Antworten auf die Fragen in plan.mental.journal (gleiche Reihenfolge) */
  journal: string[];
}

export interface ShotTestScore {
  zone: number | null;
  routine: number | null;
  goals: number | null;
}

export interface TestResult {
  date?: ISODate;
  shotStatic: ShotTestScore;
  shotDribble: ShotTestScore;
  shotDirect: ShotTestScore;
  shotPressure: { routine: number | null; zone: number | null };
  sprint10m: number | null;
  agility5105: number | null;
  standingJump: number | null;
  /** 6 Zeiten in Sekunden */
  repeatSprints: (number | null)[];
  note?: string;
}

export interface VisualizationResult {
  id: string;
  date: ISODate;
  /** Bewertung je Szene (ID aus plan.mental.visualizationTest.items) */
  scores: Record<string, number>;
  perspective?: string;
}

export interface AppData {
  version: 1;
  settings: Settings;
  logs: Record<ISODate, SessionLog>;
  tests: Partial<Record<TestSlot, TestResult>>;
  /** Ergebnisse des Visualisierungs-Tests (ältere Backups haben das Feld nicht) */
  visualizationResults?: VisualizationResult[];
  /** Eigener Plan (überschreibt src/data/plan.json) */
  customPlan?: Plan;
}

export function emptyTestResult(): TestResult {
  const score = (): ShotTestScore => ({ zone: null, routine: null, goals: null });
  return {
    shotStatic: score(),
    shotDribble: score(),
    shotDirect: score(),
    shotPressure: { routine: null, zone: null },
    sprint10m: null,
    agility5105: null,
    standingJump: null,
    repeatSprints: [null, null, null, null, null, null],
  };
}
