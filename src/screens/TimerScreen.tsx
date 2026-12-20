import { useEffect, useRef, useState } from 'react';
import { Button, Card, PageHeader } from '../components/ui';
import { evaluateVisualization, sortResults } from '../logic/visualization';
import type { Plan } from '../plan/types';
import { useStore } from '../store/AppStore';
import { beep, formatClock, keepScreenOn, unlockAudio, useTimer, vibrate } from '../store/timer';

const PRESETS = [30, 45, 60, 90, 120, 180];

export function TimerScreen({ tool }: { tool?: 'atmung' | 'visualisierung' }) {
  const { plan } = useStore();
  const timer = useTimer();
  const [custom, setCustom] = useState('');

  if (tool === 'atmung') {
    return (
      <>
        <PageHeader title="Atemübung" sub={plan.mental.breathing.when} back={{ href: '#/timer', label: 'Timer' }} />
        <Breathing plan={plan} />
      </>
    );
  }
  if (tool === 'visualisierung') {
    return (
      <>
        <PageHeader title="Visualisierung" sub={`${plan.mental.visualization.durationMin} Minuten`} back={{ href: '#/timer', label: 'Timer' }} />
        <Visualization plan={plan} />
      </>
    );
  }

  const customSec = Number(custom);
  return (
    <>
      <PageHeader title="Timer" />
      <Card title="Pausen-Timer">
        <div className="presets">
          {PRESETS.map((s) => (
            <button key={s} type="button" className="preset" onClick={() => timer.start('Pausen-Timer', [{ label: 'Pause', seconds: s, kind: 'rest' }])}>
              {s < 120 ? `${s} s` : `${s / 60} Min.`}
            </button>
          ))}
        </div>
        <div className="row">
          <input
            className="input input--short"
            inputMode="numeric"
            placeholder="Sekunden"
            value={custom}
            onChange={(e) => setCustom(e.target.value.replace(/\D/g, ''))}
            aria-label="Eigene Pausenlänge in Sekunden"
          />
          <Button
            disabled={!customSec}
            onClick={() => timer.start('Pausen-Timer', [{ label: 'Pause', seconds: customSec, kind: 'rest' }])}
          >
            Starten
          </Button>
        </div>
        <p className="muted small">Der Timer läuft unten weiter, auch wenn du die Seite wechselst. Am Ende gibt es einen Ton und (auf Android) Vibration.</p>
      </Card>

      <Card title="🌬 Atemübung">
        <p>
          {plan.mental.breathing.cycles} Zyklen: {plan.mental.breathing.inhaleSec} s ein, {plan.mental.breathing.exhaleSec} s aus.{' '}
          {plan.mental.breathing.when}.
        </p>
        <a className="btn btn--primary" href="#/timer/atmung">
          Atemübung öffnen
        </a>
      </Card>

      <Card title="🧠 Visualisierung">
        <p>
          {plan.mental.visualization.durationMin} Minuten: {plan.mental.visualization.steps.map((s) => s.title).join(', dann ')}.
        </p>
        <a className="btn btn--primary" href="#/timer/visualisierung">
          Visualisierung öffnen
        </a>
      </Card>

      {plan.mental.visualizationTest && (
        <Card title={`📝 ${plan.mental.visualizationTest.title}`}>
          <p>Wie klar ist deine Vorstellung? {plan.mental.visualizationTest.items.length} kurze Szenen bewerten, danach bekommst du Tipps für deine schwächsten Bereiche.</p>
          <a className="btn btn--primary" href="#/visualisierungstest">
            Test öffnen
          </a>
        </Card>
      )}
    </>
  );
}

function useTicker(active: boolean, ms = 100) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setNow(Date.now()), ms);
    return () => window.clearInterval(id);
  }, [active, ms]);
  return now;
}

export function Breathing({ plan }: { plan: Plan }) {
  const { cycles, inhaleSec, exhaleSec } = plan.mental.breathing;
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const now = useTicker(startedAt !== null);
  const lastPhase = useRef<string>('');
  const cycleLen = inhaleSec + exhaleSec;

  const elapsed = startedAt ? (now - startedAt) / 1000 : 0;
  const cycle = Math.floor(elapsed / cycleLen);
  const within = elapsed - cycle * cycleLen;
  const finished = startedAt !== null && cycle >= cycles;
  const inhale = within < inhaleSec;
  const phaseKey = startedAt === null || finished ? 'idle' : `${cycle}-${inhale ? 'in' : 'out'}`;

  useEffect(() => {
    if (phaseKey === lastPhase.current) return;
    lastPhase.current = phaseKey;
    if (phaseKey === 'idle') {
      if (finished) {
        beep(990, 0.3);
        vibrate([150, 80, 150]);
        void keepScreenOn(false);
      }
      return;
    }
    beep(inhale ? 520 : 390, 0.12);
    vibrate(inhale ? 60 : 30);
  }, [phaseKey, inhale, finished]);

  useEffect(() => () => void keepScreenOn(false), []);

  let scale = 0.55;
  let countdown = 0;
  if (startedAt !== null && !finished) {
    if (inhale) {
      scale = 0.55 + 0.45 * (within / inhaleSec);
      countdown = Math.ceil(inhaleSec - within);
    } else {
      scale = 1 - 0.45 * ((within - inhaleSec) / exhaleSec);
      countdown = Math.ceil(cycleLen - within);
    }
  }

  function start() {
    unlockAudio();
    void keepScreenOn(true);
    lastPhase.current = '';
    setStartedAt(Date.now());
  }

  return (
    <Card className="breathing">
      <div className="breathing__stage" aria-live="polite">
        <div className={`breathing__circle ${inhale ? 'is-in' : 'is-out'}`} style={{ transform: `scale(${scale})` }} />
        <div className="breathing__text">
          {startedAt === null ? (
            <span>Bereit?</span>
          ) : finished ? (
            <span>Fertig ✓</span>
          ) : (
            <>
              <span className="breathing__phase">{inhale ? 'Einatmen' : 'Ausatmen'}</span>
              <span className="breathing__count">{countdown}</span>
            </>
          )}
        </div>
      </div>
      <div className="breathing__info">
        {startedAt !== null && !finished ? `Zyklus ${cycle + 1} von ${cycles}` : `${cycles} Zyklen · ${inhaleSec} s ein · ${exhaleSec} s aus`}
      </div>
      <div className="row row--center">
        {startedAt === null || finished ? (
          <Button variant="primary" onClick={start}>
            {finished ? 'Nochmal' : 'Start'}
          </Button>
        ) : (
          <Button onClick={() => setStartedAt(null)}>Stopp</Button>
        )}
      </div>
    </Card>
  );
}

export function Visualization({ plan }: { plan: Plan }) {
  const { data } = useStore();
  const { durationMin, steps } = plan.mental.visualization;
  const vt = plan.mental.visualizationTest;
  const latest = sortResults(data.visualizationResults).at(-1);
  const focus = vt && latest ? evaluateVisualization(vt, latest).focus : [];
  const total = durationMin * 60;
  const per = total / steps.length;
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const now = useTicker(startedAt !== null, 250);
  const lastStep = useRef(-1);

  const elapsed = startedAt ? (now - startedAt) / 1000 : 0;
  const finished = startedAt !== null && elapsed >= total;
  const stepIdx = startedAt === null ? 0 : Math.min(steps.length - 1, Math.floor(elapsed / per));

  useEffect(() => {
    if (startedAt === null) return;
    if (finished) {
      if (lastStep.current !== steps.length) {
        lastStep.current = steps.length;
        beep(990, 0.3);
        beep(990, 0.3, 0.35);
        vibrate([200, 100, 200]);
        void keepScreenOn(false);
      }
      return;
    }
    if (stepIdx !== lastStep.current) {
      if (lastStep.current !== -1) {
        beep(660, 0.2);
        vibrate(120);
      }
      lastStep.current = stepIdx;
    }
  }, [stepIdx, finished, startedAt, steps.length]);

  useEffect(() => () => void keepScreenOn(false), []);

  function start() {
    unlockAudio();
    void keepScreenOn(true);
    lastStep.current = -1;
    setStartedAt(Date.now());
  }

  return (
    <Card className="visual">
      <div className="visual__clock" aria-live="off">
        {finished ? 'Fertig ✓' : formatClock(startedAt === null ? total : total - elapsed)}
      </div>
      <div className="progressline__bar">
        <div className="progressline__fill" style={{ width: `${Math.min(100, (elapsed / total) * 100)}%` }} />
      </div>
      <ol className="visual__steps">
        {steps.map((s, i) => (
          <li key={s.title} className={startedAt !== null && !finished && i === stepIdx ? 'is-active' : ''}>
            <div className="visual__step-title">
              {i + 1}. {s.title} <span className="muted small">({formatClock(per)})</span>
            </div>
            <div className="visual__step-text">{s.text}</div>
          </li>
        ))}
      </ol>
      {focus.length > 0 && (
        <div className="vt-tip">
          <strong>Dein Fokus aus dem letzten Test:</strong>
          {focus.map((f) => (
            <div key={f.id} className="small">
              <strong>{f.dimension}:</strong> {f.tip}
            </div>
          ))}
        </div>
      )}
      <p className="muted small">Augen zu, ruhig atmen. Bei jedem neuen Abschnitt kommt ein Ton.</p>
      <div className="row row--center">
        {startedAt === null || finished ? (
          <Button variant="primary" onClick={start}>
            {finished ? 'Nochmal' : 'Start'}
          </Button>
        ) : (
          <Button onClick={() => setStartedAt(null)}>Stopp</Button>
        )}
        {finished && vt && (
          <a className="btn btn--secondary" href="#/visualisierungstest">
            📝 Visualisierungs-Test
          </a>
        )}
      </div>
    </Card>
  );
}
