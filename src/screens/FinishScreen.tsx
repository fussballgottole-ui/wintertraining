import { useState } from 'react';
import { GroinWarning } from '../components/GroinWarning';
import { Button, Card, PageHeader, ScaleInput, Stat } from '../components/ui';
import { formatDayShort } from '../logic/dates';
import { groinStatus } from '../logic/groin';
import { computeRates, formatPercent } from '../logic/quotes';
import { getPlanDay } from '../logic/schedule';
import { setCount } from '../plan/plan';
import { getNow, navigate } from '../router';
import { useStore } from '../store/AppStore';

export function FinishScreen({ date, abort }: { date: string; abort: boolean }) {
  const { plan, data, updateLog, deleteLog } = useStore();
  const planDay = getPlanDay(plan, data.settings, date);
  const log = data.logs[date];

  const [rpe, setRpe] = useState<number | undefined>(log?.rpe);
  const [groin, setGroin] = useState<number | undefined>(log?.groin);
  const [nervous, setNervous] = useState(log?.nervousNote ?? '');
  const [journal, setJournal] = useState<string[]>(() => plan.mental.journal.map((_, i) => log?.journal[i] ?? ''));
  const [error, setError] = useState<string | null>(null);

  if (planDay.status !== 'active') {
    return (
      <>
        <PageHeader title="Einheit abschließen" back={{ href: '#/', label: 'Heute' }} />
        <Card>An diesem Tag gibt es keine Einheit im Plan.</Card>
      </>
    );
  }

  const { session, phase } = planDay;
  const training = session.type === 'training';
  const replaced = log?.replacement;
  const rates = computeRates(log?.shots ?? []);
  const exercises = session.blocks.flatMap((b) => b.exercises).filter((e) => setCount(e) > 0);
  const setsTotal = exercises.reduce((a, e) => a + setCount(e), 0);
  const setsDone = exercises.reduce((a, e) => a + Math.min(setCount(e), log?.doneSets[e.id] ?? 0), 0);

  // Vorschau der Leistenregel mit dem gerade gewählten Wert
  const previewLogs = { ...data.logs };
  if (groin !== undefined) {
    previewLogs[date] = {
      ...(log ?? { date, weekId: planDay.week.id, dayKey: planDay.dayKey, calendarWeek: planDay.calendarWeek, sessionTitle: session.title, sessionType: session.type, doneSets: {}, shots: [], journal: [] }),
      groin,
      finishedAt: log?.finishedAt ?? getNow().toISOString(),
    };
  }
  const preview = groinStatus(plan, previewLogs, getNow());

  function save() {
    if (training && rpe === undefined) {
      setError('Bitte gib deinen RPE an.');
      return;
    }
    if (groin === undefined) {
      setError('Bitte gib deinen Leistenwert an (0 = nichts zu spüren).');
      return;
    }
    updateLog(date, (l) => ({
      ...l,
      rpe: training || replaced ? rpe : l.rpe,
      groin,
      nervousNote: nervous.trim(),
      journal: journal.map((j) => j.trim()),
      aborted: abort ? true : l.aborted,
      finishedAt: l.finishedAt ?? getNow().toISOString(),
    }));
    navigate(`/tag/${date}`);
  }

  function removeLog() {
    if (window.confirm('Protokoll dieser Einheit löschen (Häkchen, Schüsse, Notizen)?')) {
      deleteLog(date);
      navigate(`/tag/${date}`);
    }
  }

  return (
    <>
      <PageHeader
        title={abort ? 'Einheit beenden' : replaced ? `${replaced.title} abschließen` : training ? 'Einheit abschließen' : 'Erholungstag abschließen'}
        sub={replaced ? `${formatDayShort(date)} · ${replaced.title} (statt „${session.title}“)` : `${formatDayShort(date)} · ${session.title}`}
        back={{ href: `#/tag/${date}`, label: 'Einheit' }}
      />

      {abort && <GroinWarning plan={plan} />}

      <Card title="Zusammenfassung">
        <div className="stats">
          {setsTotal > 0 && !replaced && <Stat label="Sätze" value={`${setsDone}/${setsTotal}`} />}
          <Stat label="Schüsse" value={rates.count} />
          <Stat label="Routine" value={formatPercent(rates.routineRate)} />
          <Stat label="Zielzone" value={formatPercent(rates.zoneRate)} muted={!phase.zoneRateCounts} />
          <Stat label="Tore" value={formatPercent(rates.goalRate)} />
        </div>
        {rates.count === 0 && session.blocks.some((b) => b.kind === 'shooting') && (
          <p className="muted small">
            Noch keine Schüsse erfasst. <a href={`#/tag/${date}/schuesse`}>Jetzt erfassen ›</a>
          </p>
        )}
      </Card>

      <Card>
        {(training || replaced) && (
          <ScaleInput
            label="RPE (Anstrengung)"
            hint={
              replaced ? (
                <>1 = sehr leicht, 10 = maximal. {replaced.title} wird gespeichert, zählt aber nicht für den RPE-Zielbereich.</>
              ) : (
                <>
                  1 = sehr leicht, 10 = maximal. Ziel in {phase.name}: <strong>{phase.rpe.min}–{phase.rpe.max}</strong> (grün markiert).
                </>
              )
            }
            min={1}
            max={10}
            value={rpe}
            onChange={setRpe}
            highlight={replaced ? undefined : phase.rpe}
          />
        )}
        {training && !replaced && rpe !== undefined && (rpe < phase.rpe.min || rpe > phase.rpe.max) && (
          <p className="toast toast--warn">
            RPE {rpe} liegt außerhalb von {phase.rpe.min}–{phase.rpe.max}. Laut Steigerungsregel wird die Woche dann wiederholt.
          </p>
        )}
        <ScaleInput
          label="Leiste (0–10)"
          hint="0 = nichts zu spüren. Alles über 0 löst die Warnzeichen-Regel aus."
          min={0}
          max={10}
          value={groin}
          onChange={setGroin}
          highlight={{ min: 0, max: 0 }}
          danger={(v) => v > 0}
        />
      </Card>

      {groin !== undefined && groin > 0 && !abort && <GroinWarning plan={plan} status={preview} />}
      {groin !== undefined && groin > 0 && abort && preview.seeDoctor && (
        <Card tone="danger">🩺 {plan.groinRule.doctorText}</Card>
      )}

      <Card title="Nervosität">
        <label className="field">
          <span className="field__label">Kurze Notiz für das Wochenlog</span>
          <input
            className="input"
            value={nervous}
            onChange={(e) => setNervous(e.target.value)}
            placeholder="z. B. beim Challenge-Schuss Herzklopfen, Routine hat geholfen"
          />
        </label>
      </Card>

      <Card title="Lernjournal">
        {plan.mental.journal.map((q, i) => (
          <label className="field" key={q}>
            <span className="field__label">{q}</span>
            <textarea
              className="input"
              rows={2}
              value={journal[i] ?? ''}
              onChange={(e) => setJournal((j) => j.map((v, k) => (k === i ? e.target.value : v)))}
            />
          </label>
        ))}
      </Card>

      {error && (
        <div className="toast toast--warn" role="alert">
          {error}
        </div>
      )}

      <div className="footer-actions">
        <Button variant="primary" block onClick={save}>
          {abort ? 'Einheit beenden und speichern' : 'Speichern'}
        </Button>
        {log && (
          <button type="button" className="danger-link" onClick={removeLog}>
            Protokoll dieser Einheit löschen
          </button>
        )}
      </div>
    </>
  );
}
