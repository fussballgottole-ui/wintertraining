import { useRef, useState } from 'react';
import { Button, Card, PageHeader, Segmented } from '../components/ui';
import { formatFull, formatLong, isValidISO, mondayOf, weekdayIndex } from '../logic/dates';
import { planEnd, planStart, weekStartDate } from '../logic/schedule';
import { availableBreakLengths, defaultPlan, validatePlan } from '../plan/plan';
import type { Plan } from '../plan/types';
import { useStore } from '../store/AppStore';
import { downloadJson, parseBackup, readFile } from '../store/storage';

export function SettingsScreen() {
  const { plan, data, updateSettings, replaceData, resetAll, setCustomPlan } = useStore();
  const settings = data.settings;
  const [message, setMessage] = useState<{ text: string; tone: 'good' | 'warn' } | null>(null);
  const backupInput = useRef<HTMLInputElement>(null);
  const planInput = useRef<HTMLInputElement>(null);
  const lengths = availableBreakLengths(plan);

  function changeStart(value: string) {
    if (!isValidISO(value)) return;
    updateSettings({ startDate: mondayOf(value) });
    setMessage(
      weekdayIndex(value) === 0
        ? null
        : { text: `Woche 1 beginnt immer an einem Montag – gesetzt auf ${formatLong(mondayOf(value))}.`, tone: 'warn' },
    );
  }

  async function importBackup(file: File | undefined) {
    if (!file) return;
    const result = parseBackup(await readFile(file));
    if (!result.ok) {
      setMessage({ text: result.error, tone: 'warn' });
      return;
    }
    if (window.confirm('Backup laden? Deine aktuellen Daten auf diesem Gerät werden ersetzt.')) {
      replaceData(result.data);
      setMessage({ text: 'Backup geladen.', tone: 'good' });
    }
  }

  async function importPlan(file: File | undefined) {
    if (!file) return;
    let parsed: unknown;
    try {
      parsed = JSON.parse(await readFile(file));
    } catch {
      setMessage({ text: 'Die Datei ist kein gültiges JSON.', tone: 'warn' });
      return;
    }
    const errors = validatePlan(parsed);
    if (errors.length > 0) {
      setMessage({ text: `Plan nicht geladen: ${errors.slice(0, 3).join(' ')}`, tone: 'warn' });
      return;
    }
    const next = parsed as Plan;
    if (!next.schedules[String(settings.breakWeeks)]) {
      updateSettings({ breakWeeks: availableBreakLengths(next)[0] });
    }
    setCustomPlan(next);
    setMessage({ text: `Eigener Plan „${next.title}“ geladen.`, tone: 'good' });
  }

  const stamp = new Date().toISOString().slice(0, 10);

  return (
    <>
      <PageHeader title="Einstellungen" />

      {message && (
        <div className={`toast toast--${message.tone}`} role="status">
          {message.text}
        </div>
      )}

      <Card title="Plan">
        <label className="field">
          <span className="field__label">Startdatum Woche 1 (Montag)</span>
          <input className="input" type="date" value={settings.startDate} onChange={(e) => changeStart(e.target.value)} />
        </label>
        <div className="field">
          <span className="field__label">Länge der Winterpause</span>
          <Segmented
            label="Länge der Winterpause"
            value={settings.breakWeeks}
            onChange={(v) => updateSettings({ breakWeeks: v })}
            options={lengths.map((l) => ({ value: l, label: `${l} Wochen` }))}
          />
        </div>
        <p className="muted small">
          Plan läuft vom {formatFull(planStart(settings))} bis {formatFull(planEnd(plan, settings))}. Zuordnung:{' '}
          {plan.schedules[String(settings.breakWeeks)]
            .map((id, i) => `${i + 1} → ${plan.weeks.find((w) => w.id === id)?.label ?? id}`)
            .join(', ')}
          .
        </p>
        {settings.repeatWeeks.length > 0 && (
          <div className="field">
            <span className="field__label">Wiederholte Wochen</span>
            <ul className="list">
              {settings.repeatWeeks.map((w) => (
                <li key={w}>
                  Woche {w + 1} wird in Woche {w + 2} wiederholt (ab {formatFull(weekStartDate(settings, w + 1))}){' '}
                  <button
                    type="button"
                    className="linkish"
                    onClick={() => updateSettings({ repeatWeeks: settings.repeatWeeks.filter((x) => x !== w) })}
                  >
                    entfernen
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Card>

      <Card title="Regeln und Wissen">
        <p>Routine, Druck-Leiter, Aufwärmen, Warnzeichen, Tests und mehr.</p>
        <a className="btn btn--secondary" href="#/regeln">
          Regeln ansehen
        </a>
      </Card>

      <Card title="Backup">
        <p className="muted small">
          Deine Daten liegen nur auf diesem Gerät im Browser. Mach ab und zu ein Backup, z. B. bevor du den Browser-Verlauf löschst oder das Handy wechselst.
        </p>
        <div className="row">
          <Button variant="primary" onClick={() => downloadJson(`wintertraining-backup-${stamp}.json`, data)}>
            Backup herunterladen
          </Button>
          <Button onClick={() => backupInput.current?.click()}>Backup laden</Button>
          <input ref={backupInput} type="file" accept="application/json,.json" hidden onChange={(e) => void importBackup(e.target.files?.[0])} />
        </div>
      </Card>

      <Card title="Trainingsplan anpassen">
        <p className="muted small">
          Aktiv: <strong>{plan.title}</strong> {data.customPlan ? '(eigener Plan)' : '(Standardplan)'}. Plan als JSON herunterladen, ändern und wieder laden – oder direkt{' '}
          <code>src/data/plan.json</code> im Code bearbeiten.
        </p>
        <div className="row">
          <Button onClick={() => downloadJson(`trainingsplan-${stamp}.json`, plan)}>Plan herunterladen</Button>
          <Button onClick={() => planInput.current?.click()}>Eigenen Plan laden</Button>
          <input ref={planInput} type="file" accept="application/json,.json" hidden onChange={(e) => void importPlan(e.target.files?.[0])} />
          {data.customPlan && (
            <Button variant="ghost" onClick={() => setCustomPlan(undefined)}>
              Standardplan wiederherstellen
            </Button>
          )}
        </div>
        {data.customPlan && defaultPlan.version !== data.customPlan.version && (
          <p className="muted small">Hinweis: Der Standardplan hat eine andere Version.</p>
        )}
      </Card>

      <Card title="Alles zurücksetzen" tone="danger">
        <p className="muted small">Löscht Protokoll, Tests und Einstellungen auf diesem Gerät.</p>
        <Button
          variant="danger"
          onClick={() => {
            if (window.confirm('Wirklich alle Daten löschen? Das kann nicht rückgängig gemacht werden.')) {
              resetAll();
              setMessage({ text: 'Alle Daten gelöscht.', tone: 'good' });
            }
          }}
        >
          Alle Daten löschen
        </Button>
      </Card>
    </>
  );
}
