// Welche Einheit ist an welchem Tag dran?
import { DAY_KEYS, type DayKey, type Phase, type Plan, type Session, type WeekTemplate } from '../plan/types';
import { addDays, diffDays, mondayOf, weekdayIndex, type ISODate } from './dates';
import type { Settings } from './model';

/** Wochenzuordnung für die gewählte Länge der Winterpause, z. B. ["W1","W3","W4","W6"]. */
export function getSchedule(plan: Plan, breakWeeks: number): string[] {
  const schedule = plan.schedules[String(breakWeeks)];
  if (!schedule) {
    throw new Error(`Keine Wochenzuordnung für ${breakWeeks} Wochen in plan.json`);
  }
  return schedule;
}

/**
 * Liefert für jede Kalenderwoche den Index in der Wochenzuordnung.
 * Steht Kalenderwoche k in repeatWeeks, wird ihr Inhalt in Woche k+1 wiederholt.
 */
export function weekSequence(scheduleLength: number, repeatWeeks: number[]): number[] {
  const repeats = new Set(repeatWeeks);
  const seq: number[] = [];
  let slot = 0;
  let week = 0;
  const limit = scheduleLength + repeats.size + 1;
  while (slot < scheduleLength && week < limit) {
    seq.push(slot);
    if (!repeats.has(week)) slot++;
    week++;
  }
  return seq;
}

/** Erster Tag (Montag) von Woche 1. Ein anderes Startdatum wird auf seinen Montag gelegt. */
export function planStart(settings: Settings): ISODate {
  return mondayOf(settings.startDate);
}

/** Kalenderwoche (0-basiert) eines Datums relativ zum Start. Negativ = vor dem Start. */
export function calendarWeekOf(settings: Settings, date: ISODate): number {
  return Math.floor(diffDays(planStart(settings), date) / 7);
}

export function weekStartDate(settings: Settings, calendarWeek: number): ISODate {
  return addDays(planStart(settings), calendarWeek * 7);
}

export function datesOfWeek(settings: Settings, calendarWeek: number): ISODate[] {
  const start = weekStartDate(settings, calendarWeek);
  return DAY_KEYS.map((_, i) => addDays(start, i));
}

export function dayKeyOf(date: ISODate): DayKey {
  return DAY_KEYS[weekdayIndex(date)];
}

/**
 * Partnerdatum, wenn dieser Tag mit einem anderen Tag derselben Woche getauscht wurde.
 * Tausch über Wochengrenzen hinweg wird ignoriert.
 */
export function swapPartner(settings: Settings, date: ISODate): ISODate | null {
  for (const [a, b] of settings.swaps ?? []) {
    if (a === b || calendarWeekOf(settings, a) !== calendarWeekOf(settings, b)) continue;
    if (a === date) return b;
    if (b === date) return a;
  }
  return null;
}

/** Welche Einheit (Wochentag im Plan) an diesem Datum dran ist. */
export function sessionKeyOf(settings: Settings, date: ISODate): DayKey {
  return dayKeyOf(swapPartner(settings, date) ?? date);
}

/** An welchem Datum die Einheit eines Plan-Wochentags in dieser Woche stattfindet. */
export function sessionDate(settings: Settings, calendarWeek: number, key: DayKey): ISODate {
  const base = addDays(weekStartDate(settings, calendarWeek), DAY_KEYS.indexOf(key));
  return swapPartner(settings, base) ?? base;
}

export interface PlanWeek {
  calendarWeek: number;
  /** 1-basiert, so wie im Kalender gezählt (inkl. Wiederholungen) */
  weekNumber: number;
  /** Index in der Wochenzuordnung */
  slot: number;
  /** 1-basiert: "Woche 2 von 6" im Plan */
  planWeekNumber: number;
  totalPlanWeeks: number;
  /** Gesamtzahl Kalenderwochen inkl. Wiederholungen */
  totalWeeks: number;
  week: WeekTemplate;
  phase: Phase;
  isRepeat: boolean;
  isLast: boolean;
  start: ISODate;
  end: ISODate;
}

export function getPlanWeek(plan: Plan, settings: Settings, calendarWeek: number): PlanWeek | null {
  const schedule = getSchedule(plan, settings.breakWeeks);
  const seq = weekSequence(schedule.length, settings.repeatWeeks);
  if (calendarWeek < 0 || calendarWeek >= seq.length) return null;
  const slot = seq[calendarWeek];
  const week = findWeek(plan, schedule[slot]);
  const phase = findPhase(plan, week.phase);
  const start = weekStartDate(settings, calendarWeek);
  return {
    calendarWeek,
    weekNumber: calendarWeek + 1,
    slot,
    planWeekNumber: slot + 1,
    totalPlanWeeks: schedule.length,
    totalWeeks: seq.length,
    week,
    phase,
    isRepeat: calendarWeek > 0 && seq[calendarWeek - 1] === slot,
    isLast: calendarWeek === seq.length - 1,
    start,
    end: addDays(start, 6),
  };
}

export type PlanDay =
  | { status: 'before'; date: ISODate; startDate: ISODate; daysUntilStart: number }
  | { status: 'after'; date: ISODate; endDate: ISODate }
  | ({
      status: 'active';
      date: ISODate;
      /** Echter Wochentag des Datums */
      dayKey: DayKey;
      /** Wochentag im Plan, dessen Einheit heute dran ist (anders bei getauschten Tagen) */
      sessionKey: DayKey;
      /** Getauscht mit diesem Datum */
      swappedWith?: ISODate;
      /** Heute wird der Starttest nachgeholt (geplant war er an diesem Datum) */
      movedTestFrom?: ISODate;
      /** Titel der Einheit, die der nachgeholte Starttest heute ersetzt */
      replacedByTest?: string;
      /** Der Starttest dieses Tages wurde auf dieses Datum verschoben */
      testMovedTo?: ISODate;
      session: Session;
    } & PlanWeek);

export function getPlanDay(plan: Plan, settings: Settings, date: ISODate): PlanDay {
  const start = planStart(settings);
  const offset = diffDays(start, date);
  if (offset < 0) {
    return { status: 'before', date, startDate: start, daysUntilStart: -offset };
  }
  const info = getPlanWeek(plan, settings, Math.floor(offset / 7));
  if (!info) {
    return { status: 'after', date, endDate: planEnd(plan, settings) };
  }
  const dayKey = dayKeyOf(date);
  const partner = swapPartner(settings, date);
  const sessionKey = partner ? dayKeyOf(partner) : dayKey;
  const base = {
    status: 'active' as const,
    date,
    dayKey,
    sessionKey,
    ...(partner ? { swappedWith: partner } : {}),
    session: info.week.days[sessionKey],
    ...info,
  };

  // Starttest nachholen: an startTestDate ersetzt er die Einheit, am ursprünglichen Tag fällt er weg
  const moved = settings.startTestDate;
  if (!moved) return base;
  const original = plannedTestDates(plan, settings, 'start');
  if (original.length === 0 || original.includes(moved)) return base;
  if (date === moved) {
    const src = getPlanDay(plan, { ...settings, startTestDate: undefined }, original[0]);
    if (src.status !== 'active') return base;
    const prep = src.session.blocks.find((b) => b.kind === 'prep');
    const tests = src.session.blocks.filter((b) => b.testSlot === 'start');
    return {
      ...base,
      movedTestFrom: original[0],
      replacedByTest: base.session.title,
      session: {
        title: 'Starttest',
        type: 'training',
        notes: (src.session.notes ?? []).filter((n) => n.includes('Starttest')),
        blocks: [...(prep ? [prep] : []), ...tests],
      },
    };
  }
  if (original.includes(date)) {
    return {
      ...base,
      testMovedTo: moved,
      session: {
        ...base.session,
        notes: (base.session.notes ?? []).filter((n) => !n.includes('Starttest')),
        blocks: base.session.blocks.filter((b) => b.testSlot !== 'start'),
      },
    };
  }
  return base;
}

/** Letzter Tag des Plans (Sonntag der letzten Woche, inkl. Wiederholungen). */
export function planEnd(plan: Plan, settings: Settings): ISODate {
  const schedule = getSchedule(plan, settings.breakWeeks);
  const total = weekSequence(schedule.length, settings.repeatWeeks).length;
  return addDays(planStart(settings), total * 7 - 1);
}

export function findWeek(plan: Plan, id: string): WeekTemplate {
  const week = plan.weeks.find((w) => w.id === id);
  if (!week) throw new Error(`Woche ${id} fehlt in plan.json`);
  return week;
}

export function findPhase(plan: Plan, id: number): Phase {
  const phase = plan.phases.find((p) => p.id === id);
  if (!phase) throw new Error(`Phase ${id} fehlt in plan.json`);
  return phase;
}

/** Wöchentliches Schussziel (Woche überschreibt Phase). */
export function shotTarget(week: WeekTemplate, phase: Phase) {
  return week.shotsPerWeek ?? phase.shotsPerWeek;
}

/** Testtage – mit nachgeholtem Starttest, falls eingestellt. */
export function testDates(plan: Plan, settings: Settings, slot: 'start' | 'end'): ISODate[] {
  if (slot === 'start' && settings.startTestDate) {
    const original = plannedTestDates(plan, settings, 'start');
    if (original.length > 0 && !original.includes(settings.startTestDate)) return [settings.startTestDate];
  }
  return plannedTestDates(plan, settings, slot);
}

/** Datum, an dem laut Plan ein Testblock liegt (z. B. Starttest am Do von Woche 1). */
export function plannedTestDates(plan: Plan, settings: Settings, slot: 'start' | 'end'): ISODate[] {
  const schedule = getSchedule(plan, settings.breakWeeks);
  const seq = weekSequence(schedule.length, settings.repeatWeeks);
  const result: ISODate[] = [];
  seq.forEach((s, calendarWeek) => {
    const week = findWeek(plan, schedule[s]);
    DAY_KEYS.forEach((key) => {
      if (week.days[key].blocks.some((b) => b.testSlot === slot)) {
        result.push(sessionDate(settings, calendarWeek, key));
      }
    });
  });
  return result.sort();
}
