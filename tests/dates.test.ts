import { describe, expect, it } from 'vitest';
import { addDays, diffDays, formatDayShort, formatLong, isValidISO, mondayOf, nextMonday, todayISO, weekdayIndex } from '../src/logic/dates';

describe('Datumsfunktionen', () => {
  it('erkennt den Wochentag (0 = Montag)', () => {
    expect(weekdayIndex('2026-12-21')).toBe(0); // Montag
    expect(weekdayIndex('2026-12-24')).toBe(3); // Donnerstag
    expect(weekdayIndex('2026-12-27')).toBe(6); // Sonntag
    expect(weekdayIndex('1970-01-01')).toBe(3);
  });

  it('rechnet über Monats-, Jahres- und Zeitumstellungsgrenzen', () => {
    expect(addDays('2026-12-28', 7)).toBe('2027-01-04');
    expect(diffDays('2026-12-21', '2027-01-31')).toBe(41);
    expect(addDays('2027-03-27', 2)).toBe('2027-03-29'); // Sommerzeit-Umstellung
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29'); // Schaltjahr
  });

  it('findet Montag der Woche und den nächsten Montag', () => {
    expect(mondayOf('2026-12-24')).toBe('2026-12-21');
    expect(mondayOf('2026-12-21')).toBe('2026-12-21');
    expect(nextMonday('2026-12-19')).toBe('2026-12-21');
    expect(nextMonday('2026-12-21')).toBe('2026-12-21');
  });

  it('prüft Datumsangaben', () => {
    expect(isValidISO('2026-12-21')).toBe(true);
    expect(isValidISO('2026-02-30')).toBe(false);
    expect(isValidISO('21.12.2026')).toBe(false);
  });

  it('formatiert auf Deutsch und nimmt das lokale heutige Datum', () => {
    expect(formatDayShort('2026-12-24')).toBe('Do, 24.12.');
    expect(formatLong('2026-12-21')).toBe('Montag, 21. Dezember 2026');
    expect(todayISO(new Date(2026, 11, 19, 23, 30))).toBe('2026-12-19');
  });
});
