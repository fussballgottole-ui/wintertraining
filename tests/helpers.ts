import { defaultPlan } from '../src/plan/plan';
import type { DayKey } from '../src/plan/types';
import type { SessionLog, Settings, Shot } from '../src/logic/model';
import { calendarWeekOf, dayKeyOf, getPlanDay } from '../src/logic/schedule';

export const plan = defaultPlan;

export const settings6: Settings = { startDate: '2026-12-21', breakWeeks: 6, repeatWeeks: [] };
export const settings4: Settings = { startDate: '2026-12-21', breakWeeks: 4, repeatWeeks: [] };

let shotId = 0;
export function shot(routine: boolean, zone: boolean, goal: boolean, extra: Partial<Shot> = {}): Shot {
  shotId += 1;
  return { id: `s${shotId}`, pressureLevel: 1, routine, zone, goal, at: '2026-12-21T10:00:00.000Z', ...extra };
}

/** Erzeugt eine abgeschlossene Einheit für ein Datum. */
export function log(date: string, extra: Partial<SessionLog> = {}, settings: Settings = settings6): SessionLog {
  const day = getPlanDay(plan, settings, date);
  const dayKey: DayKey = dayKeyOf(date);
  return {
    date,
    weekId: day.status === 'active' ? day.week.id : 'W?',
    dayKey,
    calendarWeek: calendarWeekOf(settings, date),
    sessionTitle: day.status === 'active' ? day.session.title : '',
    sessionType: day.status === 'active' ? day.session.type : 'training',
    startedAt: `${date}T09:00:00.000Z`,
    finishedAt: `${date}T10:00:00.000Z`,
    doneSets: {},
    shots: [],
    groin: 0,
    journal: [],
    ...extra,
  };
}

export function toRecord(logs: SessionLog[]): Record<string, SessionLog> {
  return Object.fromEntries(logs.map((l) => [l.date, l]));
}
