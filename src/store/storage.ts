// Speichern im Browser (localStorage) sowie Backup-Export/-Import.
import type { AppData, Settings } from '../logic/model';
import { isValidISO } from '../logic/dates';
import { validatePlan } from '../plan/plan';
import type { Plan } from '../plan/types';

export const STORAGE_KEY = 'wintertraining:v1';
/** Startdatum Woche 1 (in den Einstellungen änderbar) */
export const DEFAULT_START = '2026-12-21';

export function defaultSettings(): Settings {
  return { startDate: DEFAULT_START, breakWeeks: 6, repeatWeeks: [] };
}

export function emptyData(): AppData {
  return { version: 1, settings: defaultSettings(), logs: {}, tests: {} };
}

export function loadData(storage: Storage = localStorage): AppData {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return emptyData();
    const result = parseBackup(raw);
    return result.ok ? result.data : emptyData();
  } catch {
    return emptyData();
  }
}

export function saveData(data: AppData, storage: Storage = localStorage): void {
  storage.setItem(STORAGE_KEY, JSON.stringify(data));
}

export type ParseResult = { ok: true; data: AppData } | { ok: false; error: string };

/** Prüft eine Backup-Datei. */
export function parseBackup(text: string): ParseResult {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return { ok: false, error: 'Die Datei ist kein gültiges JSON.' };
  }
  if (typeof value !== 'object' || value === null) return { ok: false, error: 'Unbekanntes Dateiformat.' };
  const v = value as Partial<AppData>;
  if (v.version !== 1) return { ok: false, error: 'Unbekannte Backup-Version.' };
  const s = v.settings as Partial<Settings> | undefined;
  if (!s || typeof s.startDate !== 'string' || !isValidISO(s.startDate) || typeof s.breakWeeks !== 'number') {
    return { ok: false, error: 'Einstellungen im Backup fehlen oder sind ungültig.' };
  }
  if (typeof v.logs !== 'object' || v.logs === null) return { ok: false, error: 'Protokoll im Backup fehlt.' };
  if (v.customPlan !== undefined) {
    const errors = validatePlan(v.customPlan);
    if (errors.length > 0) return { ok: false, error: `Eigener Plan im Backup ist ungültig: ${errors[0]}` };
  }
  return {
    ok: true,
    data: {
      version: 1,
      settings: {
        startDate: s.startDate,
        breakWeeks: s.breakWeeks,
        repeatWeeks: Array.isArray(s.repeatWeeks) ? s.repeatWeeks.filter((n) => typeof n === 'number') : [],
        ...(s.soundMode === 'always' || s.soundMode === 'mix' ? { soundMode: s.soundMode } : {}),
        ...(typeof s.startTestDate === 'string' && isValidISO(s.startTestDate) ? { startTestDate: s.startTestDate } : {}),
        ...(Array.isArray(s.swaps)
          ? {
              swaps: s.swaps.filter(
                (p): p is [string, string] => Array.isArray(p) && p.length === 2 && p.every((d) => typeof d === 'string' && isValidISO(d)),
              ),
            }
          : {}),
      },
      logs: v.logs,
      tests: typeof v.tests === 'object' && v.tests !== null ? v.tests : {},
      ...(Array.isArray(v.visualizationResults) ? { visualizationResults: v.visualizationResults } : {}),
      ...(v.customPlan ? { customPlan: v.customPlan as Plan } : {}),
    },
  };
}

export function downloadJson(filename: string, value: unknown): void {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function readFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  });
}
