import { useState } from 'react';
import { formatDose, formatRest, formatSeconds, setCount, shotTarget } from '../plan/plan';
import type { Exercise, Plan, TestSlot } from '../plan/types';
import { useTimer, type Segment } from '../store/timer';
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
  const sets = setCount(ex);
  const rest = formatRest(ex);
  const target = shotTarget(ex);
  const isShooting = ex.shots !== undefined;
  const complete = isShooting ? target > 0 && shotsLogged >= target : sets > 0 && doneSets >= sets;
  const restSegment = (label: string): Segment | null =>
    ex.restSec ? { label: `${ex.restNote ?? 'Pause'} → ${label}`, seconds: ex.restSec, kind: 'rest' } : null;

  function tickSet(index: number) {
    // Tippen auf einen erledigten letzten Satz nimmt ihn zurück
    const next = index + 1 === doneSets ? index : index + 1;
    onSetsChange(next);
    if (next > doneSets && next < sets) {
      const seg = restSegment(`Satz ${next + 1}/${sets}`);
      if (seg) timer.start(ex.name, [seg]);
    }
  }

  function startTimedSet() {
    if (!ex.durationSec) return;
    const setNo = Math.min(doneSets + 1, sets);
    const segments: Segment[] = [{ label: `Satz ${setNo}/${sets}`, seconds: ex.durationSec, kind: 'work' }];
    const seg = setNo < sets ? restSegment(`Satz ${setNo + 1}/${sets}`) : null;
    if (seg) segments.push(seg);
    const base = doneSets;
    timer.start(ex.name, segments, {
      onSegmentEnd: (s) => {
        if (s.kind === 'work') onSetsChange(Math.min(sets, base + 1));
      },
    });
  }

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
        {Boolean(ex.durationSec) && sets > 0 && !locked && doneSets < sets && (
          <button type="button" className="btn btn--small btn--secondary" onClick={startTimedSet}>
            ▶ Satz {doneSets + 1} ({formatSeconds(ex.durationSec ?? 0)})
          </button>
        )}
        {Boolean(ex.restSec) && sets > 0 && !locked && !ex.durationSec && (
          <button
            type="button"
            className="btn btn--small btn--ghost"
            onClick={() => timer.start(ex.name, [{ label: 'Pause', seconds: ex.restSec!, kind: 'rest' }])}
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
