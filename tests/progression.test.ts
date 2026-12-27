import { describe, expect, it } from 'vitest';
import { evaluateWeek, hasLogData, verdictText } from '../src/logic/progression';
import type { Plan } from '../src/plan/types';
import { log, plan, settings6, shot, toRecord } from './helpers';

// Woche 1: Mo 21.12. … So 27.12. Trainingstage: Mo, Di, Do, Sa
const W1_TRAINING = ['2026-12-21', '2026-12-22', '2026-12-24', '2026-12-26'];
const AFTER_W1 = '2026-12-28';

function fullWeek(rpe = [6, 7, 7, 6]) {
  return W1_TRAINING.map((d, i) => log(d, { rpe: rpe[i], groin: 0 }));
}

describe('Steigerungsregel', () => {
  it('steigert, wenn alles erledigt, RPE im Zielbereich und Leiste bei 0 ist', () => {
    const ev = evaluateWeek(plan, settings6, 0, toRecord(fullWeek()), AFTER_W1)!;
    expect(ev.sessions.ok).toBe(true);
    expect(ev.rpe.ok).toBe(true);
    expect(ev.groin.ok).toBe(true);
    expect(ev.verdict).toBe('progress');
    expect(verdictText(ev, plan, settings6)).toBe('Steigern: weiter mit Woche 2 (Phase 1)');
  });

  it('zählt nur Trainingstage als Pflicht-Einheiten', () => {
    const ev = evaluateWeek(plan, settings6, 0, toRecord(fullWeek()), AFTER_W1)!;
    expect(ev.required.map((r) => r.dayKey)).toEqual(['mo', 'di', 'do', 'sa']);
  });

  it('wiederholt die Woche, wenn eine Einheit fehlt', () => {
    const logs = fullWeek().filter((l) => l.date !== '2026-12-26');
    const ev = evaluateWeek(plan, settings6, 0, toRecord(logs), AFTER_W1)!;
    expect(ev.sessions.ok).toBe(false);
    expect(ev.sessions.detail).toContain('Samstag');
    expect(ev.verdict).toBe('repeat');
    expect(verdictText(ev, plan, settings6)).toBe('Woche wiederholen (Woche 1)');
  });

  it('wartet ab, solange die Woche läuft und nur Einheiten offen sind', () => {
    const logs = fullWeek().slice(0, 2);
    const ev = evaluateWeek(plan, settings6, 0, toRecord(logs), '2026-12-23')!;
    expect(ev.finished).toBe(false);
    expect(ev.verdict).toBe('pending');
  });

  it('wertet eine nicht abgeschlossene Einheit nicht als erledigt', () => {
    const logs = fullWeek();
    logs[3] = { ...logs[3], finishedAt: undefined };
    const ev = evaluateWeek(plan, settings6, 0, toRecord(logs), AFTER_W1)!;
    expect(ev.sessions.ok).toBe(false);
    expect(ev.verdict).toBe('repeat');
  });

  it('wiederholt bei RPE über dem Zielbereich – auch mitten in der Woche', () => {
    const logs = fullWeek([6, 9]).slice(0, 2);
    const ev = evaluateWeek(plan, settings6, 0, toRecord(logs), '2026-12-23')!;
    expect(ev.rpe.ok).toBe(false);
    expect(ev.rpe.detail).toContain('Dienstag 9');
    expect(ev.verdict).toBe('repeat');
  });

  it('wiederholt bei RPE unter dem Zielbereich', () => {
    const ev = evaluateWeek(plan, settings6, 0, toRecord(fullWeek([5, 6, 7, 6])), AFTER_W1)!;
    expect(ev.rpe.ok).toBe(false);
    expect(ev.verdict).toBe('repeat');
  });

  it('nimmt in Phase 2 den Zielbereich 7–8', () => {
    // Woche 3 = Kalenderwoche 2: Mo 04.01.2027
    const dates = ['2027-01-04', '2027-01-05', '2027-01-07', '2027-01-09'];
    const okLogs = dates.map((d) => log(d, { rpe: 7 }));
    expect(evaluateWeek(plan, settings6, 2, toRecord(okLogs), '2027-01-11')!.verdict).toBe('progress');
    const lowLogs = dates.map((d) => log(d, { rpe: 6 }));
    expect(evaluateWeek(plan, settings6, 2, toRecord(lowLogs), '2027-01-11')!.verdict).toBe('repeat');
  });

  it('wiederholt, wenn die Leiste an irgendeinem Tag über 0 war (auch am Ruhetag)', () => {
    const logs = [...fullWeek(), log('2026-12-23', { groin: 2 })];
    const ev = evaluateWeek(plan, settings6, 0, toRecord(logs), AFTER_W1)!;
    expect(ev.groin.ok).toBe(false);
    expect(ev.groin.detail).toContain('Mittwoch 2/10');
    expect(ev.verdict).toBe('repeat');
  });

  it('kann den RPE auch als Wochendurchschnitt prüfen', () => {
    const avgPlan: Plan = { ...plan, progressionRule: { ...plan.progressionRule, rpeCheck: 'average' } };
    const ev = evaluateWeek(avgPlan, settings6, 0, toRecord(fullWeek([5, 8, 7, 7])), AFTER_W1)!;
    expect(ev.rpe.ok).toBe(true);
    expect(ev.verdict).toBe('progress');
  });

  it('meldet „Plan geschafft“ nach der letzten Woche', () => {
    const dates = ['2027-01-25', '2027-01-26', '2027-01-28', '2027-01-30'];
    const ev = evaluateWeek(plan, settings6, 5, toRecord(dates.map((d) => log(d, { rpe: 7 }))), '2027-02-01')!;
    expect(ev.info.isLast).toBe(true);
    expect(verdictText(ev, plan, settings6)).toBe('Plan geschafft');
  });
});

describe('Einheit ersetzt (z. B. Mannschaftstraining)', () => {
  it('zählt als erledigt, der RPE aber nicht für den Zielbereich', () => {
    const logs = fullWeek([6, 9, 7, 6]);
    logs[1] = { ...logs[1], replacement: { title: 'Mannschaftstraining', note: 'Halle' } };
    const ev = evaluateWeek(plan, settings6, 0, toRecord(logs), AFTER_W1)!;
    expect(ev.sessions.ok).toBe(true);
    expect(ev.rpe.ok).toBe(true);
    expect(ev.rpe.detail).toContain('Mannschaftstraining zählen hier nicht');
    expect(ev.verdict).toBe('progress');
  });

  it('prüft die Leiste auch beim Ersatz', () => {
    const logs = fullWeek();
    logs[1] = { ...logs[1], replacement: { title: 'Mannschaftstraining' }, groin: 2 };
    const ev = evaluateWeek(plan, settings6, 0, toRecord(logs), AFTER_W1)!;
    expect(ev.groin.ok).toBe(false);
    expect(ev.verdict).toBe('repeat');
  });

  it('gilt nur für den einen Tag – die nächste Woche ist wieder normal geplant', () => {
    const logs = fullWeek();
    logs[1] = { ...logs[1], replacement: { title: 'Mannschaftstraining' } };
    const week2 = evaluateWeek(plan, settings6, 1, toRecord(logs), '2027-01-04')!;
    expect(week2.required.map((r) => r.dayKey)).toEqual(['mo', 'di', 'do', 'sa']);
    expect(week2.sessions.ok).toBe(false);
  });
});

describe('Getauschte Tage', () => {
  it('zählt die Einheit an dem Tag, an dem sie stattfindet', () => {
    const swapped = { ...settings6, swaps: [['2026-12-24', '2026-12-23']] as [string, string][] };
    const logs = ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-26'].map((d) => log(d, { rpe: 7 }, swapped));
    const ev = evaluateWeek(plan, swapped, 0, toRecord(logs), AFTER_W1)!;
    expect(ev.required.map((r) => [r.dayKey, r.date])).toEqual([
      ['mo', '2026-12-21'],
      ['di', '2026-12-22'],
      ['mi', '2026-12-23'],
      ['sa', '2026-12-26'],
    ]);
    expect(ev.verdict).toBe('progress');
  });

  it('erkennt, ob für einen Tag schon etwas eingetragen ist', () => {
    expect(hasLogData(undefined)).toBe(false);
    expect(hasLogData(log('2026-12-21', { finishedAt: undefined, doneSets: { a: 0 } }))).toBe(false);
    expect(hasLogData(log('2026-12-21', { finishedAt: undefined, doneSets: { a: 1 } }))).toBe(true);
    expect(hasLogData(log('2026-12-21'))).toBe(true);
  });
});

describe('Nachgeholter Starttest', () => {
  it('zählt als Montags-Einheit, der RPE (voller Einsatz) aber nicht für den Zielbereich', () => {
    const moved = { ...settings6, startTestDate: '2026-12-28' };
    const w2 = ['2026-12-28', '2026-12-29', '2026-12-31', '2027-01-02'];
    const logs = w2.map((d, i) => log(d, { rpe: i === 0 ? 9 : 7 }, moved));
    const ev = evaluateWeek(plan, moved, 1, toRecord(logs), '2027-01-04')!;
    expect(ev.sessions.ok).toBe(true);
    expect(ev.rpe.ok).toBe(true);
    expect(ev.rpe.detail).toContain('Testtage zählen hier nicht');
    expect(ev.verdict).toBe('progress');
  });
});

describe('Druck-Leiter', () => {
  it('hält eine Stufe, wenn die Routine-Quote unter 70 % liegt', () => {
    const shots = [
      ...Array.from({ length: 10 }, (_, i) => shot(i < 6, false, false, { pressureLevel: 1 })),
      ...Array.from({ length: 10 }, (_, i) => shot(i < 7, false, false, { pressureLevel: 2 })),
    ];
    const logs = [log('2026-12-21', { rpe: 6, shots })];
    const ev = evaluateWeek(plan, settings6, 0, toRecord(logs), AFTER_W1)!;
    expect(ev.pressure.map((p) => [p.level, p.hold])).toEqual([
      [1, true],
      [2, false],
    ]);
  });

  it('zählt Testschüsse nicht zum Wochenvolumen', () => {
    const shots = [shot(true, true, true), shot(true, true, true, { test: 'shotStatic', testSlot: 'start' })];
    const ev = evaluateWeek(plan, settings6, 0, toRecord([log('2026-12-24', { rpe: 7, shots })]), AFTER_W1)!;
    expect(ev.rates.count).toBe(2);
    expect(ev.trainingShots).toBe(1);
  });
});
