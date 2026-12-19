import { useState } from 'react';
import { Button, Card, PageHeader } from '../components/ui';
import { formatDayShort, isValidISO } from '../logic/dates';
import { emptyTestResult, type TestResult } from '../logic/model';
import { testDates } from '../logic/schedule';
import { formatNumber, parseNumber, repeatSprintStats, scoreFromShots } from '../logic/testresults';
import type { TestKey, TestSlot } from '../plan/types';
import { navigate, useToday } from '../router';
import { useStore } from '../store/AppStore';

type Form = Record<string, string>;

const SHOT_TESTS: { key: 'shotStatic' | 'shotDribble' | 'shotDirect'; label: string }[] = [
  { key: 'shotStatic', label: '10 vom ruhenden Ball aus 16 m' },
  { key: 'shotDribble', label: '10 nach Dribbling' },
  { key: 'shotDirect', label: '10 direkt nach Zuspiel' },
];

const str = (v: number | null | undefined) => (v === null || v === undefined ? '' : String(v).replace('.', ','));

function toForm(r: TestResult): Form {
  const f: Form = { date: r.date ?? '', note: r.note ?? '' };
  for (const { key } of SHOT_TESTS) {
    f[`${key}.zone`] = str(r[key].zone);
    f[`${key}.routine`] = str(r[key].routine);
    f[`${key}.goals`] = str(r[key].goals);
  }
  f['shotPressure.routine'] = str(r.shotPressure.routine);
  f['shotPressure.zone'] = str(r.shotPressure.zone);
  f.sprint10m = str(r.sprint10m);
  f.agility5105 = str(r.agility5105);
  f.standingJump = str(r.standingJump);
  r.repeatSprints.forEach((t, i) => (f[`rs${i}`] = str(t)));
  return f;
}

function fromForm(f: Form): TestResult {
  const n = (k: string) => parseNumber(f[k] ?? '');
  const r = emptyTestResult();
  for (const { key } of SHOT_TESTS) {
    r[key] = { zone: n(`${key}.zone`), routine: n(`${key}.routine`), goals: n(`${key}.goals`) };
  }
  r.shotPressure = { routine: n('shotPressure.routine'), zone: n('shotPressure.zone') };
  r.sprint10m = n('sprint10m');
  r.agility5105 = n('agility5105');
  r.standingJump = n('standingJump');
  r.repeatSprints = [0, 1, 2, 3, 4, 5].map((i) => n(`rs${i}`));
  if (f.date && isValidISO(f.date)) r.date = f.date;
  if (f.note?.trim()) r.note = f.note.trim();
  return r;
}

function NumField({ form, name, label, unit, set, max }: { form: Form; name: string; label: string; unit?: string; set: (k: string, v: string) => void; max?: number }) {
  const value = form[name] ?? '';
  const parsed = parseNumber(value);
  const invalid = value !== '' && (parsed === null || parsed < 0 || (max !== undefined && parsed > max));
  return (
    <label className={`numfield ${invalid ? 'numfield--invalid' : ''}`}>
      <span className="numfield__label">{label}</span>
      <span className="numfield__input">
        <input className="input" inputMode="decimal" value={value} onChange={(e) => set(name, e.target.value)} aria-invalid={invalid} aria-label={label} />
        {unit && <span className="numfield__unit">{unit}</span>}
      </span>
    </label>
  );
}

export function TestsScreen({ slot }: { slot: TestSlot }) {
  const { plan, data, setTest } = useStore();
  const today = useToday();
  const dates = testDates(plan, data.settings, slot);
  const [form, setForm] = useState<Form>(() => {
    const f = toForm(data.tests[slot] ?? emptyTestResult());
    if (!f.date) f.date = dates[0] && dates[0] <= today ? dates[0] : today;
    return f;
  });
  const [info, setInfo] = useState<string | null>(null);
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const logs = Object.values(data.logs);
  const fromShots = (key: TestKey) => scoreFromShots(logs, slot, key);
  const anyShots = (['shotStatic', 'shotDribble', 'shotDirect', 'shotPressure'] as TestKey[]).some((k) => fromShots(k).count > 0);

  function importShots() {
    const next = { ...form };
    let filled = 0;
    for (const { key } of SHOT_TESTS) {
      const s = fromShots(key);
      if (s.count > 0) {
        next[`${key}.zone`] = String(s.zone);
        next[`${key}.routine`] = String(s.routine);
        next[`${key}.goals`] = String(s.goals);
        filled++;
      }
    }
    const p = fromShots('shotPressure');
    if (p.count > 0) {
      next['shotPressure.routine'] = String(p.routine);
      next['shotPressure.zone'] = String(p.zone);
      filled++;
    }
    setForm(next);
    setInfo(`${filled} Schusstest(s) aus der Erfassung übernommen.`);
  }

  function save() {
    setTest(slot, fromForm(form));
    navigate('/fortschritt');
  }

  const rs = repeatSprintStats([0, 1, 2, 3, 4, 5].map((i) => parseNumber(form[`rs${i}`] ?? '')));

  return (
    <>
      <PageHeader
        title={slot === 'start' ? 'Starttest' : 'Endtest'}
        sub={dates.length ? `Geplant: ${dates.map(formatDayShort).join(' und ')}` : undefined}
        back={{ href: '#/fortschritt', label: 'Fortschritt' }}
      />
      <Card>
        <ul className="list small">
          {plan.tests.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
        <label className="field">
          <span className="field__label">Datum</span>
          <input className="input" type="date" value={form.date ?? ''} onChange={(e) => set('date', e.target.value)} />
        </label>
      </Card>

      <Card title="Schusstest (je 10 Schüsse)">
        {anyShots && (
          <div className="row">
            <Button small onClick={importShots}>
              Aus Schuss-Erfassung übernehmen
            </Button>
          </div>
        )}
        {info && <p className="toast toast--good">{info}</p>}
        {SHOT_TESTS.map(({ key, label }) => (
          <fieldset key={key} className="testgroup">
            <legend>{label}</legend>
            <div className="numgrid">
              <NumField form={form} name={`${key}.zone`} label="Zielzone" unit="/10" set={set} max={10} />
              <NumField form={form} name={`${key}.routine`} label="Routine" unit="/10" set={set} max={10} />
              <NumField form={form} name={`${key}.goals`} label="Tore" unit="/10" set={set} max={10} />
            </div>
          </fieldset>
        ))}
        <fieldset className="testgroup">
          <legend>Mit Druck: 10 Direktschüsse bei Stufe 4</legend>
          <div className="numgrid">
            <NumField form={form} name="shotPressure.routine" label="Routine" unit="/10" set={set} max={10} />
            <NumField form={form} name="shotPressure.zone" label="Zielzone" unit="/10" set={set} max={10} />
          </div>
        </fieldset>
      </Card>

      <Card title="Sprint und Sprung">
        <div className="numgrid">
          <NumField form={form} name="sprint10m" label="10-m-Sprint" unit="s" set={set} />
          <NumField form={form} name="agility5105" label="5-10-5" unit="s" set={set} />
          <NumField form={form} name="standingJump" label="Standsprung (Reichhöhe)" unit="cm" set={set} />
        </div>
      </Card>

      <Card title="Wiederholsprints 6 × 30 m">
        <div className="numgrid numgrid--6">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <NumField key={i} form={form} name={`rs${i}`} label={`${i + 1}.`} unit="s" set={set} />
          ))}
        </div>
        <p className="muted small">
          {rs
            ? `Durchschnitt ${formatNumber(rs.average, 2)} s · Abfall vom 1. zum letzten Sprint ${rs.drop >= 0 ? '+' : ''}${formatNumber(rs.drop, 2)} s (${formatNumber(rs.dropPercent, 1)} %)`
            : 'Durchschnitt und Abfall werden berechnet, sobald mindestens zwei Zeiten eingetragen sind.'}
        </p>
      </Card>

      <Card title="Notiz">
        <textarea className="input" rows={2} value={form.note ?? ''} onChange={(e) => set('note', e.target.value)} aria-label="Notiz zum Test" />
      </Card>

      <div className="footer-actions">
        <Button variant="primary" block onClick={save}>
          Testergebnisse speichern
        </Button>
      </div>
    </>
  );
}
