import { useState } from 'react';
import { formatDose, formatRest, formatSeconds, guideFor, setCount, shotTarget } from '../plan/plan';
import type { Exercise, Plan, TestSlot } from '../plan/types';
import { restSegment, timedSetSegments } from '../logic/timerEngine';
import { useTimer } from '../store/timer';
import { Pill } from './ui';

interface Props {
  plan: Plan;
  exercise: Exercise;
  date: string;
  doneSets: number;
  onSetsChange: (n: number) => void;
  shotsLogged: number;
  locked: boolean;
  testSlot?: TestSlot;
}

export function ExerciseItem({ plan, exercise: ex, date, doneSets, onSetsChange, shotsLogged, locked, testSlot }: Props) {
  const timer = useTimer();
  const [showSteps, setShowSteps] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const guide = guideFor(plan, ex);
  const sets = setCount(ex);
  const rest = formatRest(ex);
  const target = shotTarget(ex);
  const isShooting = ex.shots !== undefined;
  const complete = isShooting ? target > 0 && shotsLogged >= target : sets > 0 && doneSets >= sets;
  function tickSet(index: number) {
    // Tippen auf einen erledigten letzten Satz nimmt ihn zurück
    const next = index + 1 === doneSets ? index : index + 1;
    onSetsChange(next);
    // Pause startet automatisch und piept am Ende ("Los!")
    if (next > doneSets && next < sets && !ex.durationSec) {
      const seg = restSegment(ex, next + 1, sets);
      if (seg) timer.start(ex.name, [seg]);
    }
  }

  /** Alle offenen Sätze am Stück: Satz → Piep → Pause → Piep → nächster Satz … */
  function startTimedSets() {
    const segments = timedSetSegments(ex, doneSets);
    timer.start(ex.name, segments, {
      onSegmentEnd: (s) => {
        if (s.kind === 'work' && s.setNumber) onSetsChange(s.setNumber);
      },
    });
  }

  const timerRunsHere = Boolean(timer.timer && !timer.timer.done && timer.timer.title === ex.name);

  const meta = [formatDose(ex), rest, ex.intensity].filter(Boolean) as string[];

  return (
    <li className={`exercise ${complete ? 'exercise--done' : ''} ${locked ? 'exercise--locked' : ''}`}>
      <div className="exercise__head">
        <div className="exercise__name">{ex.name}</div>
        <div className="exercise__tags">
          {locked && <Pill tone="danger">🔒 Leisten-Sperre</Pill>}
          {ex.weakFoot && <Pill tone="info">schwacher Fuß</Pill>}
          {ex.pressureLevel !== undefined && isShooting && <Pill tone="warn">Druckstufe {ex.pressureLevel}</Pill>}
        </div>
      </div>
      {meta.length > 0 && (
        <div className="exercise__meta">
          {meta.map((m, i) => (
            <span key={i} className={i === 0 ? 'exercise__dose' : ''}>
              {m}
            </span>
          ))}
        </div>
      )}
      {ex.note && <div className="exercise__note">{ex.note}</div>}

      {guide && (
        <>
          <button type="button" className="linkish" onClick={() => setShowGuide((s) => !s)} aria-expanded={showGuide}>
            {showGuide ? 'So geht\'s ausblenden' : 'So geht\'s'}
          </button>
          {showGuide && (
            <div className="guide">
              {guide.setup && (
                <p className="guide__setup">
                  <strong>Aufbau:</strong> {guide.setup}
                </p>
              )}
              <ol className="list list--steps">
                {guide.steps.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ol>
              {guide.tips && guide.tips.length > 0 && (
                <ul className="guide__tips">
                  {guide.tips.map((t) => (
                    <li key={t}>💡 {t}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </>
      )}

      {ex.tool === 'warmup' && (
        <>
          <button type="button" className="linkish" onClick={() => setShowSteps((s) => !s)} aria-expanded={showSteps}>
            {showSteps ? 'Ablauf ausblenden' : 'Ablauf anzeigen'}
          </button>
          {showSteps && (
            <ol className="list list--steps">
              {plan.warmup.steps.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
          )}
        </>
      )}

      <div className="exercise__actions">
        {sets > 0 && !locked && ex.sets === undefined && (
          <button
            type="button"
            className={`btn btn--small ${doneSets >= 1 ? 'btn--primary' : 'btn--secondary'}`}
            aria-pressed={doneSets >= 1}
            aria-label={`${ex.name} erledigt`}
            onClick={() => onSetsChange(doneSets >= 1 ? 0 : 1)}
          >
            {doneSets >= 1 ? '✓ Erledigt' : 'Erledigt'}
          </button>
        )}
        {sets > 0 && !locked && ex.sets !== undefined && (
          <div className="sets" role="group" aria-label={`Sätze ${ex.name}`}>
            {Array.from({ length: sets }, (_, i) => (
              <button
                key={i}
                type="button"
                className={`sets__dot ${i < doneSets ? 'sets__dot--on' : ''}`}
                aria-pressed={i < doneSets}
                aria-label={`${ex.name} Satz ${i + 1}`}
                onClick={() => tickSet(i)}
              >
                {i < doneSets ? '✓' : i + 1}
              </button>
            ))}
          </div>
        )}
        {Boolean(ex.durationSec) && !ex.tool && sets > 0 && !locked && doneSets < sets && !timerRunsHere && (
          <button type="button" className="btn btn--small btn--primary" onClick={startTimedSets}>
            {ex.restSec && sets - doneSets > 1
              ? `▶ ${doneSets === 0 ? 'Start' : `Weiter ab Satz ${doneSets + 1}`} · ${sets - doneSets} × ${formatSeconds(ex.durationSec ?? 0)}`
              : `▶ Satz ${doneSets + 1} · ${formatSeconds(ex.durationSec ?? 0)}${ex.perSide ? ` ${ex.perSide}` : ''}`}
          </button>
        )}
        {timerRunsHere && <span className="exercise__running">⏱ läuft …</span>}
        {Boolean(ex.restSec) && sets > 0 && !locked && !ex.durationSec && (
          <button
            type="button"
            className="btn btn--small btn--ghost"
            onClick={() => timer.start(ex.name, [{ label: 'Pause', seconds: ex.restSec!, kind: 'rest' }])}
            aria-label={`Pause ${ex.name} starten`}
          >
            ⏱ Pause
          </button>
        )}
        {ex.tool === 'breathing' && (
          <a className="btn btn--small btn--secondary" href="#/timer/atmung">
            🌬 Atemübung starten
          </a>
        )}
        {ex.tool === 'visualizationTest' && (
          <a className="btn btn--small btn--secondary" href="#/visualisierungstest">
            📝 Test starten
          </a>
        )}
        {ex.tool === 'visualization' && (
          <a className="btn btn--small btn--secondary" href="#/timer/visualisierung">
            🧠 Visualisierung starten
          </a>
        )}
        {isShooting && !locked && (
          <a className="btn btn--small btn--primary" href={`#/tag/${date}/schuesse?uebung=${encodeURIComponent(ex.id)}`}>
            🎯 Schüsse erfassen · {shotsLogged}
            {target > 0 ? `/${target}` : ''}
          </a>
        )}
        {ex.testKey && !isShooting && testSlot && (
          <a className="btn btn--small btn--secondary" href={`#/tests/${testSlot}`}>
            📝 Ergebnis eintragen
          </a>
        )}
      </div>
    </li>
  );
}
