import { useEffect, useMemo, useState } from 'react';
import { GroinWarning } from '../components/GroinWarning';
import { RoutineCard } from '../components/RoutineCard';
import { Button, Card, PageHeader, Pill, Stat } from '../components/ui';
import { formatDayShort } from '../logic/dates';
import { groinStatus } from '../logic/groin';
import type { Shot } from '../logic/model';
import { challengePassed, challengeTarget, computeRates, formatPercent } from '../logic/quotes';
import { getPlanDay } from '../logic/schedule';
import { formatDose, shotTarget } from '../plan/plan';
import type { Exercise, TestSlot } from '../plan/types';
import { getNow, navigate, useToday } from '../router';
import { useStore } from '../store/AppStore';
import { vibrate } from '../store/sound';
import { useTimer } from '../store/timer';

type Answer = { routine?: boolean; zone?: boolean; goal?: boolean };
const FREE = '__frei__';

interface ShootingItem {
  ex: Exercise;
  testSlot?: TestSlot;
}

let idCounter = 0;
function newId() {
  idCounter += 1;
  return `${Date.now().toString(36)}-${idCounter}`;
}

export function ShotsScreen({ date, exerciseId }: { date: string; exerciseId?: string }) {
  const { plan, data, updateLog } = useStore();
  const timer = useTimer();
  const today = useToday();
  const planDay = getPlanDay(plan, data.settings, date);
  const log = data.logs[date];
  const shots = useMemo(() => log?.shots ?? [], [log]);

  const items: ShootingItem[] = useMemo(
    () =>
      planDay.status === 'active' && !log?.replacement
        ? planDay.session.blocks.flatMap((b) => b.exercises.filter((e) => e.shots !== undefined).map((ex) => ({ ex, testSlot: b.testSlot })))
        : [],
    [planDay, log?.replacement],
  );

  const countFor = (id: string) => shots.filter((s) => s.exerciseId === id).length;
  const firstOpen = items.find((i) => shotTarget(i.ex) === 0 || countFor(i.ex.id) < shotTarget(i.ex));
  const [selectedId, setSelectedId] = useState<string>(exerciseId ?? firstOpen?.ex.id ?? FREE);
  const selected = items.find((i) => i.ex.id === selectedId);
  const phase = planDay.status === 'active' ? planDay.phase : undefined;
  const defaultLevel = selected?.ex.pressureLevel ?? (planDay.status === 'active' ? planDay.week.pressureLevels[0] : 1) ?? 1;
  const [level, setLevel] = useState(defaultLevel);
  const [answer, setAnswer] = useState<Answer>({});
  const [resetUntil, setResetUntil] = useState<number | null>(null);
  const [message, setMessage] = useState<{ text: string; tone: 'good' | 'warn' } | null>(null);

  useEffect(() => {
    setLevel(defaultLevel);
    setAnswer({});
    setMessage(null);
  }, [selectedId]); // bewusst nur bei Wechsel der Serie

  if (planDay.status !== 'active') {
    return (
      <>
        <PageHeader title="Schüsse erfassen" back={{ href: '#/', label: 'Heute' }} />
        <Card>An diesem Tag gibt es keine Einheit im Plan.</Card>
      </>
    );
  }

  const groin = groinStatus(plan, data.logs, getNow());
  const blocked = groin.locked && date === today;

  const selectedShots = selected ? shots.filter((s) => s.exerciseId === selected.ex.id) : shots.filter((s) => !s.exerciseId);
  const perSeries = selected?.ex.shots ?? 0;
  const target = selected ? shotTarget(selected.ex) : 0;
  const seriesCount = selected?.ex.sets ?? 1;
  const currentSeries = perSeries > 0 ? Math.min(seriesCount, Math.floor(selectedShots.length / perSeries) + 1) : 1;
  const inSeries = perSeries > 0 ? (selectedShots.length % perSeries) + 1 : selectedShots.length + 1;
  const allDone = target > 0 && selectedShots.length >= target;
  const ladder = plan.pressureLadder;
  const levelInfo = ladder.levels.find((l) => l.level === level);
  const isChallenge = ladder.challenge.levels.includes(level) && perSeries > 0;

  function save(a: Required<Answer>) {
    const shot: Shot = {
      id: newId(),
      pressureLevel: level,
      routine: a.routine,
      zone: a.zone,
      goal: a.goal,
      at: getNow().toISOString(),
      ...(selected ? { exerciseId: selected.ex.id } : {}),
      ...(selected?.ex.weakFoot ? { weakFoot: true } : {}),
      ...(selected?.ex.testKey ? { test: selected.ex.testKey } : {}),
      ...(selected?.testSlot ? { testSlot: selected.testSlot } : {}),
    };
    updateLog(date, (l) => ({ ...l, shots: [...l.shots, shot] }));
    setAnswer({});
    vibrate(30);

    const newCount = selectedShots.length + 1;
    let msg: typeof message = null;
    if (perSeries > 0 && newCount % perSeries === 0) {
      const series = [...selectedShots, shot].slice(-perSeries);
      const seriesNo = newCount / perSeries;
      if (isChallenge) {
        const passed = challengePassed(series, ladder.challenge.hits, ladder.challenge.of);
        const hits = series.filter((s) => s.zone).length;
        const needed = challengeTarget(perSeries, ladder.challenge.hits, ladder.challenge.of);
        msg = passed
          ? { text: `Serie ${seriesNo}: ${hits}/${perSeries} in der Zielzone – Challenge geschafft ✓`, tone: 'good' }
          : { text: `Serie ${seriesNo}: ${hits}/${perSeries} in der Zielzone (nötig: ${needed}) → ${ladder.challenge.penalty}`, tone: 'warn' };
      } else {
        msg = { text: `Serie ${seriesNo} von ${seriesCount} fertig.`, tone: 'good' };
      }
      if (newCount < target && selected?.ex.restSec) {
        timer.start(selected.ex.name, [{ label: `Pause → Serie ${seriesNo + 1}/${seriesCount}`, seconds: selected.ex.restSec, kind: 'rest' }]);
      }
      if (newCount >= target) msg = { ...msg, text: `${msg.text} Übung komplett.` };
    }
    setMessage(msg);
    if (!a.goal) setResetUntil(Date.now() + plan.mental.reset.withinSec * 1000);
  }

  function choose(field: keyof Answer, value: boolean) {
    const next = { ...answer, [field]: value };
    setAnswer(next);
    if (next.routine !== undefined && next.zone !== undefined && next.goal !== undefined) {
      save(next as Required<Answer>);
    }
  }

  function undo() {
    const last = selectedShots[selectedShots.length - 1];
    if (!last) return;
    updateLog(date, (l) => ({ ...l, shots: l.shots.filter((s) => s.id !== last.id) }));
    setMessage(null);
  }

  const exRates = computeRates(selectedShots);
  const allRates = computeRates(shots);
  const nextItem = items.find((i) => i.ex.id !== selectedId && (shotTarget(i.ex) === 0 || countFor(i.ex.id) < shotTarget(i.ex)));

  return (
    <>
      <PageHeader
        title="Schüsse erfassen"
        sub={`${formatDayShort(date)} · ${planDay.session.title}`}
        back={{ href: `#/tag/${date}`, label: 'Einheit' }}
      />

      {blocked && <GroinWarning plan={plan} status={groin} compact />}

      <div className="chips" role="tablist" aria-label="Serie wählen">
        {items.map(({ ex }) => {
          const t = shotTarget(ex);
          const c = countFor(ex.id);
          return (
            <button
              key={ex.id}
              type="button"
              role="tab"
              aria-selected={ex.id === selectedId}
              className={`chip ${ex.id === selectedId ? 'chip--on' : ''} ${t > 0 && c >= t ? 'chip--done' : ''}`}
              onClick={() => setSelectedId(ex.id)}
            >
              {ex.name.split(' · ')[0].length <= 2 ? ex.name.split(' · ')[0] : shortName(ex.name)}
              <span className="chip__count">
                {c}
                {t > 0 ? `/${t}` : ''}
              </span>
            </button>
          );
        })}
        <button
          type="button"
          role="tab"
          aria-selected={selectedId === FREE}
          className={`chip ${selectedId === FREE ? 'chip--on' : ''}`}
          onClick={() => setSelectedId(FREE)}
        >
          Frei <span className="chip__count">{shots.filter((s) => !s.exerciseId).length}</span>
        </button>
      </div>

      <Card className="shot-card">
        <div className="shot-card__head">
          <div>
            <div className="shot-card__name">{selected ? selected.ex.name : 'Freie Schüsse'}</div>
            {selected && <div className="muted small">{formatDose(selected.ex)}{selected.ex.note ? ` · ${selected.ex.note}` : ''}</div>}
            {levelInfo && (
              <div className="shot-card__level">
                <Pill tone="warn">
                  Druckstufe {level} · {levelInfo.name}
                </Pill>
              </div>
            )}
          </div>
          {perSeries > 0 && !allDone && (
            <div className="shot-card__pos" aria-label="Position">
              Serie {currentSeries}/{seriesCount}
              <br />
              Schuss {inSeries}/{perSeries}
            </div>
          )}
          {allDone && <Pill tone="accent">komplett ✓</Pill>}
        </div>

        <RoutineCard plan={plan} phase={phase} inline />

        <div className="answers" aria-disabled={blocked}>
          {(
            [
              ['routine', 'Routine eingehalten?'],
              ['zone', 'Zielzone getroffen?'],
              ['goal', 'Tor?'],
            ] as const
          ).map(([field, label]) => (
            <div className="answer" key={field}>
              <span className="answer__label">{label}</span>
              <div className="answer__btns">
                <button
                  type="button"
                  disabled={blocked}
                  className={`answer__btn answer__btn--yes ${answer[field] === true ? 'answer__btn--on' : ''}`}
                  aria-pressed={answer[field] === true}
                  aria-label={`${label} Ja`}
                  onClick={() => choose(field, true)}
                >
                  Ja
                </button>
                <button
                  type="button"
                  disabled={blocked}
                  className={`answer__btn answer__btn--no ${answer[field] === false ? 'answer__btn--on' : ''}`}
                  aria-pressed={answer[field] === false}
                  aria-label={`${label} Nein`}
                  onClick={() => choose(field, false)}
                >
                  Nein
                </button>
              </div>
            </div>
          ))}
          <p className="muted small">Nach der dritten Antwort wird der Schuss automatisch gespeichert.</p>
        </div>

        {message && <div className={`toast toast--${message.tone}`} role="status">{message.text}</div>}

        <div className="level">
          <span className="level__label">Druckstufe ändern</span>
          <div className="level__btns" role="radiogroup" aria-label="Druckstufe">
            {ladder.levels.map((l) => (
              <button
                key={l.level}
                type="button"
                role="radio"
                aria-checked={l.level === level}
                className={`level__btn ${l.level === level ? 'level__btn--on' : ''}`}
                onClick={() => setLevel(l.level)}
              >
                {l.level}
              </button>
            ))}
          </div>
          {levelInfo && (
            <div className="level__desc">
              <strong>{levelInfo.name}:</strong> {levelInfo.description}
            </div>
          )}
        </div>

        <ShotDots shots={selectedShots} perSeries={perSeries} />

        <div className="row">
          <Button small variant="ghost" onClick={undo} disabled={selectedShots.length === 0}>
            ↶ Letzten Schuss löschen
          </Button>
          {allDone && nextItem && (
            <Button small variant="primary" onClick={() => setSelectedId(nextItem.ex.id)}>
              Weiter: {shortName(nextItem.ex.name)} ›
            </Button>
          )}
        </div>
      </Card>

      <Card title="Quoten">
        <div className="stats">
          <Stat label="Routine" value={formatPercent(exRates.routineRate)} sub={`${exRates.routine}/${exRates.count}`} />
          <Stat label="Zielzone" value={formatPercent(exRates.zoneRate)} sub={`${exRates.zone}/${exRates.count}`} muted={!phase?.zoneRateCounts} />
          <Stat label="Tore" value={formatPercent(exRates.goalRate)} sub={`${exRates.goal}/${exRates.count}`} />
        </div>
        <p className="muted small">
          Diese Serie oben, ganze Einheit: {allRates.count} Schüsse · Routine {formatPercent(allRates.routineRate)} · Zielzone{' '}
          {formatPercent(allRates.zoneRate)} · Tore {formatPercent(allRates.goalRate)}
        </p>
        {phase && !phase.zoneRateCounts && <p className="muted small">In {phase.name} zählt nur die Routine-Quote.</p>}
      </Card>

      <div className="footer-actions">
        <Button variant="primary" block onClick={() => navigate(`/tag/${date}`)}>
          Zurück zur Einheit
        </Button>
      </div>

      {resetUntil && <ResetOverlay plan={plan} until={resetUntil} onClose={() => setResetUntil(null)} />}
    </>
  );
}

function shortName(name: string): string {
  return name.length > 28 ? `${name.slice(0, 26)}…` : name;
}

function ShotDots({ shots, perSeries }: { shots: Shot[]; perSeries: number }) {
  if (shots.length === 0) return null;
  const groups: Shot[][] = [];
  const size = perSeries > 0 ? perSeries : shots.length;
  for (let i = 0; i < shots.length; i += size) groups.push(shots.slice(i, i + size));
  return (
    <div className="shotdots" aria-label="Erfasste Schüsse">
      {groups.map((g, gi) => (
        <div key={gi} className="shotdots__group">
          {g.map((s) => (
            <span
              key={s.id}
              className={`shotdot ${s.goal ? 'shotdot--goal' : s.zone ? 'shotdot--zone' : 'shotdot--miss'} ${s.routine ? '' : 'shotdot--noroutine'}`}
              title={`Routine ${s.routine ? 'ja' : 'nein'}, Zielzone ${s.zone ? 'ja' : 'nein'}, Tor ${s.goal ? 'ja' : 'nein'}`}
            >
              {s.goal ? '⚽' : s.zone ? '◎' : '·'}
            </span>
          ))}
        </div>
      ))}
      <div className="shotdots__legend muted small">⚽ Tor · ◎ Zielzone · gestrichelt = ohne Routine</div>
    </div>
  );
}

function ResetOverlay({ plan, until, onClose }: { plan: ReturnType<typeof useStore>['plan']; until: number; onClose: () => void }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, []);
  useEffect(() => {
    if (now >= until) onClose();
  }, [now, until, onClose]);
  const left = Math.max(0, Math.ceil((until - now) / 1000));
  return (
    <div className="overlay" role="dialog" aria-label="Reset nach Fehlschuss" onClick={onClose}>
      <div className="overlay__box">
        <div className="overlay__count">{left}</div>
        <div className="overlay__title">Reset</div>
        <ol className="overlay__steps">
          {plan.mental.reset.steps.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
        <div className="muted small">Tippen zum Schließen</div>
      </div>
    </div>
  );
}
