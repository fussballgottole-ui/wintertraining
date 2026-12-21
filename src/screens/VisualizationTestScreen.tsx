import { useEffect, useRef, useState } from 'react';
import { Button, Card, LinkButton, PageHeader, ScaleInput } from '../components/ui';
import { formatDayShort } from '../logic/dates';
import type { VisualizationResult } from '../logic/model';
import { evaluateVisualization, newResultId, sortResults, type VisualizationEvaluation } from '../logic/visualization';
import type { VisualizationTest } from '../plan/types';
import { getToday } from '../router';
import { useStore } from '../store/AppStore';
import { playNow, vibrate } from '../store/sound';
import { useSoundHold } from '../store/timer';

type Step = 'intro' | number | 'perspective' | 'result';

export function VisualizationTestScreen() {
  const { plan, data, addVisualizationResult, deleteVisualizationResult } = useStore();
  const test = plan.mental.visualizationTest;
  const [step, setStep] = useState<Step>('intro');
  const [scores, setScores] = useState<Record<string, number>>({});
  const [perspective, setPerspective] = useState<string | undefined>();
  const [saved, setSaved] = useState<VisualizationResult | null>(null);

  if (!test) {
    return (
      <>
        <PageHeader title="Visualisierungs-Test" back={{ href: '#/timer', label: 'Timer' }} />
        <Card>Im aktuellen Plan ist kein Visualisierungs-Test hinterlegt (plan.json → mental.visualizationTest).</Card>
      </>
    );
  }

  const history = sortResults(data.visualizationResults);
  const previous = history.filter((r) => r.id !== saved?.id);

  function start() {
    setScores({});
    setPerspective(undefined);
    setSaved(null);
    setStep(0);
  }

  function finish() {
    const result: VisualizationResult = {
      id: newResultId(getToday()),
      date: getToday(),
      scores,
      ...(perspective ? { perspective } : {}),
    };
    addVisualizationResult(result);
    setSaved(result);
    setStep('result');
  }

  function next(index: number) {
    if (index + 1 < test!.items.length) setStep(index + 1);
    else if (test!.perspective) setStep('perspective');
    else finish();
  }

  const header = (
    <PageHeader
      title={test.title}
      sub={typeof step === 'number' ? `Szene ${step + 1} von ${test.items.length}` : undefined}
      back={{ href: '#/timer', label: 'Timer' }}
    />
  );

  if (typeof step === 'number') {
    const item = test.items[step];
    return (
      <>
        {header}
        <div className="progressline vt-progress" aria-hidden="true">
          <div className="progressline__bar">
            <div className="progressline__fill" style={{ width: `${(step / test.items.length) * 100}%` }} />
          </div>
        </div>
        <Card title={item.dimension} className="vt-scene">
          <p className="vt-scene__text">{item.scene}</p>
          <ImagineTimer key={item.id} seconds={test.imagineSec} />
        </Card>
        <Card>
          <ScaleInput
            label={item.question}
            min={test.scale.min}
            max={test.scale.max}
            value={scores[item.id]}
            onChange={(v) => setScores((s) => ({ ...s, [item.id]: v }))}
          />
          <div className="vt-anchors small muted" aria-hidden="true">
            <span>
              {test.scale.min} = {test.scale.minLabel}
            </span>
            <span>
              {test.scale.max} = {test.scale.maxLabel}
            </span>
          </div>
        </Card>
        <div className="footer-actions">
          <Button variant="primary" block disabled={scores[item.id] === undefined} onClick={() => next(step)}>
            {step + 1 < test.items.length ? 'Weiter' : test.perspective ? 'Weiter' : 'Auswerten'}
          </Button>
          <Button variant="ghost" block onClick={() => setStep(step === 0 ? 'intro' : step - 1)}>
            Zurück
          </Button>
        </div>
      </>
    );
  }

  if (step === 'perspective' && test.perspective) {
    return (
      <>
        {header}
        <Card title={test.perspective.question}>
          <div className="vt-options" role="radiogroup" aria-label={test.perspective.question}>
            {test.perspective.options.map((o) => (
              <button
                key={o}
                type="button"
                role="radio"
                aria-checked={perspective === o}
                className={`vt-option ${perspective === o ? 'vt-option--on' : ''}`}
                onClick={() => setPerspective(o)}
              >
                {o}
              </button>
            ))}
          </div>
          <p className="muted small">Beide Sichten sind gut. Für Bewegungsgefühl hilft oft die Innensicht, für Überblick die Außensicht.</p>
        </Card>
        <div className="footer-actions">
          <Button variant="primary" block onClick={finish}>
            Auswerten
          </Button>
          <Button variant="ghost" block onClick={() => setStep(test.items.length - 1)}>
            Zurück
          </Button>
        </div>
      </>
    );
  }

  if (step === 'result' && saved) {
    const ev = evaluateVisualization(test, saved);
    const last = previous[previous.length - 1];
    const lastEv = last ? evaluateVisualization(test, last) : null;
    return (
      <>
        {header}
        <ResultView test={test} ev={ev} previous={lastEv ? { date: last.date, ev: lastEv } : undefined} perspective={saved.perspective} />
        <div className="footer-actions">
          <LinkButton href="#/timer/visualisierung" variant="primary" block>
            🧠 Jetzt mit Fokus visualisieren
          </LinkButton>
          <LinkButton href="#/fortschritt" block>
            Verlauf ansehen
          </LinkButton>
        </div>
      </>
    );
  }

  // Start
  const latest = history[history.length - 1];
  const latestEv = latest ? evaluateVisualization(test, latest) : null;
  return (
    <>
      {header}
      <Card>
        <p>{test.intro}</p>
        <ol className="list small">
          <li>Szene lesen.</li>
          <li>Augen zu und {test.imagineSec} s vorstellen (der Timer piept am Ende).</li>
          <li>Ehrlich bewerten: {test.scale.min} = {test.scale.minLabel}, {test.scale.max} = {test.scale.maxLabel}.</li>
        </ol>
        <p className="muted small">
          {test.items.length} Szenen, ca. {Math.ceil((test.items.length * (test.imagineSec + 10)) / 60)} Minuten. Mach den Test regelmäßig (z. B. sonntags), dann siehst du, ob deine Vorstellung klarer wird.
        </p>
        <div className="row">
          <Button variant="primary" onClick={start}>
            Test starten
          </Button>
        </div>
      </Card>

      {latest && latestEv && (
        <Card title={`Letzter Test · ${formatDayShort(latest.date)}`}>
          <p>
            <strong>
              {latestEv.total}/{latestEv.max} · {latestEv.level.label}
            </strong>
          </p>
          {latestEv.focus.length > 0 && (
            <p className="small">
              <strong>Dein Fokus:</strong> {latestEv.focus.map((f) => f.dimension).join(' und ')}
            </p>
          )}
        </Card>
      )}

      {history.length > 0 && (
        <Card title="Bisherige Tests">
          <ul className="vt-history">
            {[...history].reverse().map((r) => {
              const ev = evaluateVisualization(test, r);
              return (
                <li key={r.id}>
                  <span>{formatDayShort(r.date)}</span>
                  <span className="num">
                    {ev.total}/{ev.max}
                  </span>
                  <span className="muted small">{ev.level.label}</span>
                  <button
                    type="button"
                    className="linkish"
                    aria-label={`Test vom ${formatDayShort(r.date)} löschen`}
                    onClick={() => window.confirm('Diesen Test löschen?') && deleteVisualizationResult(r.id)}
                  >
                    löschen
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </>
  );
}

function ResultView({
  test,
  ev,
  previous,
  perspective,
}: {
  test: VisualizationTest;
  ev: VisualizationEvaluation;
  previous?: { date: string; ev: VisualizationEvaluation };
  perspective?: string;
}) {
  const diff = previous ? ev.total - previous.ev.total : null;
  return (
    <>
      <Card tone="accent" title="Dein Ergebnis">
        <div className="vt-score">
          <span className="vt-score__value">
            {ev.total}
            <span className="vt-score__max">/{ev.max}</span>
          </span>
          <span className="vt-score__label">{ev.level.label}</span>
        </div>
        <p>{ev.level.text}</p>
        {previous && diff !== null && (
          <p className="small">
            Seit dem letzten Test ({formatDayShort(previous.date)}):{' '}
            <strong className={diff > 0 ? 'text-good' : diff < 0 ? 'text-danger' : ''}>
              {diff > 0 ? `+${diff}` : diff} Punkte
            </strong>
          </p>
        )}
        {perspective && <p className="muted small">Sicht: {perspective}</p>}
      </Card>

      <Card title="Nach Bereichen">
        <ul className="vt-bars">
          {ev.dimensions.map((d) => {
            const prev = previous?.ev.dimensions.find((p) => p.id === d.id)?.score ?? null;
            const delta = prev !== null && d.score !== null ? d.score - prev : null;
            return (
              <li key={d.id} className={ev.focus.some((f) => f.id === d.id) ? 'is-focus' : ''}>
                <span className="vt-bars__label">{d.dimension}</span>
                <span className="vt-bars__track" aria-hidden="true">
                  <span className="vt-bars__fill" style={{ width: `${((d.score ?? 0) / test.scale.max) * 100}%` }} />
                </span>
                <span className="vt-bars__value">
                  {d.score ?? '–'}/{test.scale.max}
                  {delta !== null && delta !== 0 && (
                    <span className={delta > 0 ? 'text-good' : 'text-danger'}> {delta > 0 ? `+${delta}` : delta}</span>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      </Card>

      {ev.focus.length > 0 && (
        <Card title="So visualisierst du besser">
          {ev.focus.map((f) => (
            <div key={f.id} className="vt-tip">
              <strong>{f.dimension}:</strong> {f.tip}
            </div>
          ))}
          <p className="muted small">Nimm dir das bei den nächsten Visualisierungen (Mi, Fr, So) gezielt vor.</p>
        </Card>
      )}
    </>
  );
}

/** Countdown fürs Vorstellen mit geschlossenen Augen. Piept am Ende. */
function ImagineTimer({ seconds }: { seconds: number }) {
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const done = useRef(false);
  const hold = useSoundHold();
  const left = startedAt === null ? seconds : Math.max(0, seconds - (now - startedAt) / 1000);

  useEffect(() => {
    if (startedAt === null) return;
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, [startedAt]);

  useEffect(() => {
    if (startedAt !== null && left <= 0 && !done.current) {
      done.current = true;
      playNow('done');
      vibrate([150, 80, 150]);
      hold(false);
      setStartedAt(null);
    }
  }, [left, startedAt, hold]);

  if (startedAt === null) {
    return (
      <Button
        onClick={() => {
          hold(true);
          done.current = false;
          const t = Date.now();
          setNow(t);
          setStartedAt(t);
        }}
      >
        {done.current ? '↻ Nochmal vorstellen' : `▶ ${seconds} s Augen zu`}
      </Button>
    );
  }
  return (
    <div className="vt-imagine" role="timer" aria-label={`Noch ${Math.ceil(left)} Sekunden`}>
      <span className="vt-imagine__count">{Math.ceil(left)}</span>
      <span className="muted small">Augen zu – stell dir die Szene vor. Am Ende kommt ein Ton.</span>
      <button
        type="button"
        className="linkish"
        onClick={() => {
          setStartedAt(null);
          hold(false);
        }}
      >
        abbrechen
      </button>
    </div>
  );
}
