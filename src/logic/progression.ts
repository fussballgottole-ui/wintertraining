// Steigerungsregel und Druck-Leiter.
import { DAY_KEYS, DAY_NAMES, type DayKey, type Plan } from '../plan/types';
import type { ISODate } from './dates';
import type { SessionLog, Settings } from './model';
import { computeRates, ratesByPressure, type LevelRates, type Rates } from './quotes';
import { datesOfWeek, dayKeyOf, getPlanDay, getPlanWeek, sessionDate, type PlanWeek } from './schedule';

export interface Check {
  ok: boolean;
  detail: string;
}

export interface RequiredDay {
  dayKey: DayKey;
  date: ISODate;
  done: boolean;
}

export interface PressureCheck extends LevelRates {
  /** Routine-Quote unter Schwelle → eine Woche auf dieser Stufe bleiben */
  hold: boolean;
}

export type Verdict = 'progress' | 'repeat' | 'pending';

export interface WeekEvaluation {
  info: PlanWeek;
  /** Woche ist vorbei (heute liegt nach Sonntag) */
  finished: boolean;
  required: RequiredDay[];
  sessions: Check;
  rpe: Check;
  groin: Check;
  verdict: Verdict;
  pressure: PressureCheck[];
  rates: Rates;
  /** Schüsse ohne Testschüsse (für das Wochenziel) */
  trainingShots: number;
  logs: SessionLog[];
}

export function isDone(log: SessionLog | undefined): boolean {
  return Boolean(log?.finishedAt);
}

/** Wurde für den Tag schon etwas eingetragen (Häkchen, Schüsse, Abschluss, Ersatz)? */
export function hasLogData(log: SessionLog | undefined): boolean {
  if (!log) return false;
  return Boolean(log.finishedAt || log.replacement || log.shots.length > 0 || Object.values(log.doneSets).some((n) => n > 0));
}

export function logsOfWeek(settings: Settings, calendarWeek: number, logs: Record<ISODate, SessionLog>): SessionLog[] {
  return datesOfWeek(settings, calendarWeek)
    .map((d) => logs[d])
    .filter((l): l is SessionLog => Boolean(l));
}

export function evaluateWeek(
  plan: Plan,
  settings: Settings,
  calendarWeek: number,
  logs: Record<ISODate, SessionLog>,
  today: ISODate,
): WeekEvaluation | null {
  const info = getPlanWeek(plan, settings, calendarWeek);
  if (!info) return null;
  const rule = plan.progressionRule;
  const dates = datesOfWeek(settings, calendarWeek);
  const finished = today > info.end;

  // 1. Alle Einheiten gemacht?
  // Getauschte Tage: Die Einheit zählt an dem Tag, an dem sie stattfindet
  const required: RequiredDay[] = DAY_KEYS.flatMap((key) => {
    if (info.week.days[key].type !== rule.requiredSessionType) return [];
    const date = sessionDate(settings, calendarWeek, key);
    return [{ dayKey: dayKeyOf(date), date, done: isDone(logs[date]) }];
  });
  const missing = required.filter((r) => !r.done);
  const sessions: Check = {
    ok: missing.length === 0,
    detail:
      missing.length === 0
        ? `Alle ${required.length} Einheiten erledigt`
        : `${required.length - missing.length} von ${required.length} erledigt, offen: ${missing
            .map((m) => DAY_NAMES[m.dayKey])
            .join(', ')}`,
  };

  // 2. RPE im Zielbereich?
  const { min, max } = info.phase.rpe;
  const doneWithRpe = required
    .map((r) => logs[r.date])
    .filter((l): l is SessionLog => isDone(l) && typeof l.rpe === 'number');
  // Ersatz-Einheiten (z. B. Mannschaftstraining) und Testtage (voller Einsatz) zählen nicht für den Zielbereich
  const isTestDay = (d: ISODate) => {
    const pd = getPlanDay(plan, settings, d);
    return pd.status === 'active' && pd.session.blocks.some((b) => b.testSlot);
  };
  const testCount = doneWithRpe.filter((l) => !l.replacement && isTestDay(l.date)).length;
  const doneRequired = doneWithRpe.filter((l) => !l.replacement && !isTestDay(l.date));
  const replacedCount = doneWithRpe.length - doneRequired.length - testCount;
  const rpeValues = doneRequired.map((l) => l.rpe as number);
  let rpe: Check;
  if (rpeValues.length === 0 && replacedCount + testCount > 0) {
    rpe = { ok: true, detail: 'Nur Ersatz-Einheiten oder Tests – kein RPE aus dem Plan zu prüfen' };
  } else if (rpeValues.length === 0) {
    rpe = { ok: false, detail: `Noch kein RPE eingetragen (Ziel ${min}–${max})` };
  } else if (rule.rpeCheck === 'average') {
    const avg = rpeValues.reduce((a, b) => a + b, 0) / rpeValues.length;
    const ok = avg >= min && avg <= max;
    rpe = {
      ok,
      detail: `Durchschnitt ${avg.toFixed(1).replace('.', ',')} (Ziel ${min}–${max})`,
    };
  } else {
    const outside = doneRequired.filter((l) => (l.rpe as number) < min || (l.rpe as number) > max);
    rpe = {
      ok: outside.length === 0,
      detail:
        outside.length === 0
          ? `Alle RPE-Werte zwischen ${min} und ${max}`
          : `Außerhalb von ${min}–${max}: ${outside
              .map((l) => `${DAY_NAMES[l.dayKey]} ${l.rpe}`)
              .join(', ')}`,
    };
  }

  if (replacedCount > 0 && rpeValues.length > 0) {
    rpe = { ...rpe, detail: `${rpe.detail} (Ersatz-Einheiten wie Mannschaftstraining zählen hier nicht)` };
  }
  if (testCount > 0 && rpeValues.length > 0) {
    rpe = { ...rpe, detail: `${rpe.detail} (Testtage zählen hier nicht)` };
  }

  // 3. Leiste bei 0?
  const weekLogs = dates.map((d) => logs[d]).filter((l): l is SessionLog => Boolean(l));
  const groinLogs = weekLogs.filter((l) => typeof l.groin === 'number');
  const painful = groinLogs.filter((l) => (l.groin as number) > rule.maxGroin);
  const groin: Check = {
    ok: painful.length === 0,
    detail:
      painful.length === 0
        ? groinLogs.length === 0
          ? 'Noch keine Leistenwerte'
          : `Leiste immer bei ${rule.maxGroin} von 10`
        : `Leiste über ${rule.maxGroin}: ${painful
            .map((l) => `${DAY_NAMES[l.dayKey]} ${l.groin}/10`)
            .join(', ')}`,
  };

  // Ergebnis
  let verdict: Verdict;
  if (sessions.ok && rpe.ok && groin.ok) {
    verdict = 'progress';
  } else if (!groin.ok || (rpeValues.length > 0 && !rpe.ok) || finished) {
    // Leiste oder RPE kann man nicht mehr "nachholen"
    verdict = 'repeat';
  } else {
    verdict = 'pending';
  }

  const shots = weekLogs.flatMap((l) => l.shots);
  const pressure = ratesByPressure(shots).map((r) => ({
    ...r,
    hold: r.routineRate !== null && r.routineRate < plan.pressureLadder.minRoutineRate,
  }));

  return {
    info,
    finished,
    required,
    sessions,
    rpe,
    groin,
    verdict,
    pressure,
    rates: computeRates(shots),
    trainingShots: shots.filter((s) => !s.test).length,
    logs: weekLogs,
  };
}

/** Kurztext für das Ergebnis der Steigerungsregel. */
export function verdictText(evaluation: WeekEvaluation, plan: Plan, settings: Settings): string {
  const { info, verdict } = evaluation;
  if (verdict === 'pending') return 'Woche läuft noch';
  if (verdict === 'repeat') return `Woche wiederholen (${info.week.label})`;
  if (info.isLast) return 'Plan geschafft';
  const next = getPlanWeek(plan, { ...settings, repeatWeeks: settings.repeatWeeks.filter((w) => w !== info.calendarWeek) }, info.calendarWeek + 1);
  return next ? `Steigern: weiter mit ${next.week.label} (${next.phase.name})` : 'Steigern';
}
