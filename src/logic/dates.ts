// Datumsfunktionen auf Basis von "YYYY-MM-DD"-Strings.
// Gerechnet wird in UTC-Tagen, damit Sommer-/Winterzeit keine Rolle spielt.

export type ISODate = string;

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

export function isValidISO(value: string): boolean {
  const m = ISO_RE.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d;
}

export function toDayNumber(value: ISODate): number {
  const m = ISO_RE.exec(value);
  if (!m) throw new Error(`Ungültiges Datum: ${value}`);
  return Math.round(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / MS_PER_DAY);
}

export function fromDayNumber(n: number): ISODate {
  return new Date(n * MS_PER_DAY).toISOString().slice(0, 10);
}

export function addDays(value: ISODate, days: number): ISODate {
  return fromDayNumber(toDayNumber(value) + days);
}

/** Anzahl Tage von a nach b (b - a). */
export function diffDays(a: ISODate, b: ISODate): number {
  return toDayNumber(b) - toDayNumber(a);
}

/** 0 = Montag … 6 = Sonntag */
export function weekdayIndex(value: ISODate): number {
  // 1970-01-01 war ein Donnerstag (Index 3)
  return (((toDayNumber(value) + 3) % 7) + 7) % 7;
}

export function mondayOf(value: ISODate): ISODate {
  return addDays(value, -weekdayIndex(value));
}

/** Heutiges Datum in der lokalen Zeitzone des Geräts. */
export function todayISO(now: Date = new Date()): ISODate {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Nächster Montag ab dem Datum (das Datum selbst, wenn es ein Montag ist). */
export function nextMonday(value: ISODate): ISODate {
  const idx = weekdayIndex(value);
  return idx === 0 ? value : addDays(value, 7 - idx);
}

function asDate(value: ISODate): Date {
  return new Date(toDayNumber(value) * MS_PER_DAY);
}

const WEEKDAY_SHORT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const WEEKDAY_LONG = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

/** "21.12." */
export function formatShort(value: ISODate): string {
  const d = asDate(value);
  return `${String(d.getUTCDate()).padStart(2, '0')}.${String(d.getUTCMonth() + 1).padStart(2, '0')}.`;
}

/** "Mo, 21.12." */
export function formatDayShort(value: ISODate): string {
  return `${WEEKDAY_SHORT[weekdayIndex(value)]}, ${formatShort(value)}`;
}

/** "Montag, 21. Dezember 2026" */
export function formatLong(value: ISODate, withYear = true): string {
  const d = asDate(value);
  const base = `${WEEKDAY_LONG[weekdayIndex(value)]}, ${d.getUTCDate()}. ${MONTHS[d.getUTCMonth()]}`;
  return withYear ? `${base} ${d.getUTCFullYear()}` : base;
}

/** "21.12.2026" */
export function formatFull(value: ISODate): string {
  return `${formatShort(value)}${asDate(value).getUTCFullYear()}`;
}
