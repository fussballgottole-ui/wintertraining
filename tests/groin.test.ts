import { describe, expect, it } from 'vitest';
import { groinStatus } from '../src/logic/groin';
import { log, plan } from './helpers';

describe('Warnzeichen Leiste', () => {
  it('sperrt nichts ohne Schmerz', () => {
    const status = groinStatus(plan, [log('2026-12-21', { groin: 0 })], new Date('2026-12-21T12:00:00Z'));
    expect(status.locked).toBe(false);
    expect(status.seeDoctor).toBe(false);
  });

  it('sperrt Schüsse und Richtungswechsel für 48 h ab dem Eintrag', () => {
    const logs = [log('2026-12-21', { groin: 3, finishedAt: '2026-12-21T10:00:00.000Z' })];
    const status = groinStatus(plan, logs, new Date('2026-12-23T09:59:00Z'));
    expect(status.locked).toBe(true);
    expect(status.lockedUntil?.toISOString()).toBe('2026-12-23T10:00:00.000Z');
    expect(status.lastPain).toEqual({ date: '2026-12-21', value: 3 });
    expect(groinStatus(plan, logs, new Date('2026-12-23T10:01:00Z')).locked).toBe(false);
  });

  it('empfiehlt nach 3 Tagen anhaltendem Schmerz Arzt oder Physio', () => {
    const logs = [log('2026-12-21', { groin: 2 }), log('2026-12-22', { groin: 2 }), log('2026-12-24', { groin: 1 })];
    expect(groinStatus(plan, logs, new Date('2026-12-24T12:00:00Z')).seeDoctor).toBe(true);
    expect(groinStatus(plan, logs.slice(0, 2), new Date('2026-12-22T12:00:00Z')).seeDoctor).toBe(false);
  });

  it('startet die Zählung neu, wenn zwischendurch 0 eingetragen wurde', () => {
    const logs = [log('2026-12-21', { groin: 2 }), log('2026-12-22', { groin: 0 }), log('2026-12-25', { groin: 1 })];
    const status = groinStatus(plan, logs, new Date('2026-12-25T12:00:00Z'));
    expect(status.episodeStart).toBe('2026-12-25');
    expect(status.seeDoctor).toBe(false);
  });

  it('empfiehlt keinen Arzt mehr, wenn der letzte Eintrag wieder 0 ist', () => {
    const logs = [log('2026-12-21', { groin: 2 }), log('2026-12-24', { groin: 2 }), log('2026-12-26', { groin: 0 })];
    expect(groinStatus(plan, logs, new Date('2026-12-28T12:00:00Z')).seeDoctor).toBe(false);
  });
});
