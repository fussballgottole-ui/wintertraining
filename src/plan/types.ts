// Typen für src/data/plan.json. Wer den Plan ändert, findet hier,
// welche Felder es gibt und was sie bedeuten.

export type DayKey = 'mo' | 'di' | 'mi' | 'do' | 'fr' | 'sa' | 'so';
export const DAY_KEYS: DayKey[] = ['mo', 'di', 'mi', 'do', 'fr', 'sa', 'so'];
export const DAY_NAMES: Record<DayKey, string> = {
  mo: 'Montag',
  di: 'Dienstag',
  mi: 'Mittwoch',
  do: 'Donnerstag',
  fr: 'Freitag',
  sa: 'Samstag',
  so: 'Sonntag',
};
export const DAY_SHORT: Record<DayKey, string> = {
  mo: 'Mo',
  di: 'Di',
  mi: 'Mi',
  do: 'Do',
  fr: 'Fr',
  sa: 'Sa',
  so: 'So',
};

/** Werkzeug, das die App direkt an der Übung anbietet. */
export type Tool = 'breathing' | 'visualization' | 'warmup' | 'visualizationTest';
/** Belastungsart. Bei Leistenwarnung sind diese Übungen 48 h gesperrt. */
export type LoadTag = 'schuss' | 'richtungswechsel';
export type TestSlot = 'start' | 'end';
export type TestKey =
  | 'shotStatic'
  | 'shotDribble'
  | 'shotDirect'
  | 'shotPressure'
  | 'sprint10m'
  | 'agility5105'
  | 'standingJump'
  | 'repeatSprints';

/** Anleitung „So geht's“ zu einer Übung */
export interface ExerciseGuide {
  /** Aufbau: was du brauchst, wie du es aufstellst */
  setup?: string;
  /** Ablauf Schritt für Schritt */
  steps: string[];
  /** Worauf du achten solltest */
  tips?: string[];
}

export interface Exercise {
  /** Eindeutig innerhalb einer Einheit. Wird zum Speichern der Häkchen genutzt. */
  id: string;
  name: string;
  /** Freier Text statt automatisch gebauter Mengenangabe, z. B. "10–15 Min." */
  dose?: string;
  sets?: number;
  /** Bezeichnung, wenn es keine Wiederholungen gibt, z. B. "Durchgänge" */
  setLabel?: string;
  reps?: number | string;
  /** Dauer pro Satz in Sekunden */
  durationSec?: number;
  distance?: string;
  /** z. B. "pro Bein", "pro Seite", "pro Fuß" */
  perSide?: string;
  /** Schüsse pro Serie. Vorhanden = Schuss-Erfassung. 0 = freie Anzahl. */
  shots?: number;
  restSec?: number;
  /** Text zur Pause, z. B. "3 Min. traben" */
  restNote?: string;
  intensity?: string;
  /** Druckstufe 1–5 (siehe pressureLadder) */
  pressureLevel?: number;
  weakFoot?: boolean;
  tool?: Tool;
  load?: LoadTag[];
  testKey?: TestKey;
  note?: string;
  /** Andere Anleitung als die zur Übungs-ID (Schlüssel in plan.guides) */
  guideId?: string;
}

export type BlockKind = 'prep' | 'main' | 'shooting' | 'cooldown' | 'mental' | 'test';

export interface Block {
  title: string;
  kind?: BlockKind;
  note?: string;
  testSlot?: TestSlot;
  exercises: Exercise[];
}

/** training = zählt für die Steigerungsregel; recovery = Erholungstag */
export type SessionType = 'training' | 'recovery';

export interface Session {
  title: string;
  type: SessionType;
  durationMin?: string;
  notes?: string[];
  blocks: Block[];
}

export interface Range {
  min: number;
  max: number;
}

export interface WeekTemplate {
  id: string;
  phase: number;
  label: string;
  testWeek?: boolean;
  pressureLevels: number[];
  /** Überschreibt das Schussziel der Phase (z. B. Testwoche) */
  shotsPerWeek?: Range;
  notes?: string[];
  days: Record<DayKey, Session>;
}

export interface Phase {
  id: number;
  name: string;
  rpe: Range;
  pressure: string;
  shotsPerWeek: Range;
  routineShortForm: boolean;
  /** false = Zielzonen-Quote wird angezeigt, zählt aber nicht (Phase 1) */
  zoneRateCounts: boolean;
  notes: string[];
}

export interface VisualizationTestItem {
  id: string;
  /** Bereich, z. B. "Sehen" */
  dimension: string;
  /** Szene, die man sich vorstellt */
  scene: string;
  /** Frage für die Bewertung */
  question: string;
  /** Tipp, wenn der Bereich schwach ist */
  tip: string;
}

export interface VisualizationTest {
  title: string;
  intro: string;
  /** Sekunden zum Vorstellen pro Szene */
  imagineSec: number;
  scale: { min: number; max: number; minLabel: string; maxLabel: string };
  items: VisualizationTestItem[];
  perspective?: { question: string; options: string[] };
  /** Bewertung nach Anteil am Höchstwert (0–1), absteigend sortiert */
  levels: { min: number; label: string; text: string }[];
}

export interface PressureLevel {
  level: number;
  name: string;
  description: string;
}

export interface Plan {
  version: number;
  title: string;
  profile: {
    role: string;
    goal: string;
    strengths: string[];
    weaknesses: string[];
    notes: string[];
  };
  weekStructure: Record<DayKey, string>;
  phases: Phase[];
  /** Wochenzuordnung je Länge der Winterpause, z. B. { "6": ["W1",...], "4": [...] } */
  schedules: Record<string, string[]>;
  weeks: WeekTemplate[];
  warmup: { title: string; duration: string; steps: string[] };
  mental: {
    routine: { title: string; full: string[]; short: string[] };
    processGoals: string[];
    reset: { withinSec: number; steps: string[] };
    breathing: { cycles: number; inhaleSec: number; exhaleSec: number; when: string };
    visualization: { durationMin: number; steps: { title: string; text: string }[] };
    /** Optional: Selbsttest, wie klar die Vorstellung ist */
    visualizationTest?: VisualizationTest;
    journal: string[];
    matchGoals: string[];
  };
  pressureLadder: {
    minRoutineRate: number;
    rule: string;
    /** Challenge mit Einsatz: hits von of in die Zielzone, sonst penalty */
    challenge: { levels: number[]; hits: number; of: number; penalty: string };
    levels: PressureLevel[];
  };
  progressionRule: {
    text: string;
    requiredSessionType: SessionType;
    /** every = jede Einheit im Zielbereich; average = Wochendurchschnitt */
    rpeCheck: 'every' | 'average';
    maxGroin: number;
  };
  groinRule: {
    title: string;
    warning: string;
    actions: string[];
    lockHours: number;
    doctorAfterDays: number;
    doctorText: string;
  };
  recovery: { rules: string[] };
  tests: { notes: string[]; items: string[] };
  /** Anleitungen „So geht's“, Schlüssel = Übungs-ID */
  guides?: Record<string, ExerciseGuide>;
}
