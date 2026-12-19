// Warnzeichen-Regel Leiste.
import type { Plan } from '../plan/types';
import { diffDays, type ISODate } from './dates';
import type { SessionLog } from './model';

export interface GroinStatus {
  /** Sperre für Schüsse und Richtungswechsel aktiv */
  locked: boolean;
  lockedUntil?: Date;
  lastPain?: { date: ISODate; value: number };
  /** Erster Tag der aktuellen Schmerzphase */
  episodeStart?: ISODate;
  /** Schmerz hält seit mindestens doctorAfterDays Tagen an */
  seeDoctor: boolean;
}

/** Zeitpunkt, an dem der Leistenwert eingetragen wurde (Ende der Einheit). */
function loggedAt(log: SessionLog): Date {
  if (log.finishedAt) return new Date(log.finishedAt);
  // Ohne Zeitstempel: Ende des Tages
  return new Date(`${log.date}T23:59:59`);
}

export function groinStatus(plan: Plan, logs: SessionLog[] | Record<ISODate, SessionLog>, now: Date): GroinStatus {
  const list = (Array.isArray(logs) ? logs : Object.values(logs))
    .filter((l) => typeof l.groin === 'number')
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const rule = plan.groinRule;

  let lastPainIdx = -1;
  for (let i = list.length - 1; i >= 0; i--) {
    if ((list[i].groin as number) > 0) {
      lastPainIdx = i;
      break;
    }
  }
  if (lastPainIdx === -1) return { locked: false, seeDoctor: false };

  const lastPainLog = list[lastPainIdx];
  const lockedUntil = new Date(loggedAt(lastPainLog).getTime() + rule.lockHours * 3_600_000);
  const locked = now.getTime() < lockedUntil.getTime();

  // Schmerzphase: zusammenhängende Einträge > 0 bis zum letzten Schmerz
  let startIdx = lastPainIdx;
  while (startIdx > 0 && (list[startIdx - 1].groin as number) > 0) startIdx--;
  const episodeStart = list[startIdx].date;
  // Nur relevant, wenn der letzte Eintrag überhaupt noch Schmerz zeigt
  const stillPain = lastPainIdx === list.length - 1;
  const seeDoctor = stillPain && diffDays(episodeStart, lastPainLog.date) >= rule.doctorAfterDays;

  return {
    locked,
    lockedUntil,
    lastPain: { date: lastPainLog.date, value: lastPainLog.groin as number },
    episodeStart,
    seeDoctor,
  };
}
