import { useState } from 'react';
import { ExerciseItem } from '../components/ExerciseItem';
import { GroinWarning } from '../components/GroinWarning';
import { RoutineCard } from '../components/RoutineCard';
import { Button, Card, LinkButton, PageHeader, Pill, Stat } from '../components/ui';
import { addDays, diffDays, formatDayShort, formatFull, formatLong } from '../logic/dates';
import { groinStatus } from '../logic/groin';
import { hasLogData, isDone } from '../logic/progression';
import { computeRates, formatPercent } from '../logic/quotes';
import { datesOfWeek, getPlanDay, plannedTestDates, sessionKeyOf, swapPartner } from '../logic/schedule';
import { setCount, shotTarget } from '../plan/plan';
import type { Exercise } from '../plan/types';
import type { Settings } from '../logic/model';
import type { WeekTemplate } from '../plan/types';
import { getNow, navigate, useToday } from '../router';
import { useStore } from '../store/AppStore';

export function DayScreen({ date }: { date?: string }) {
  const { plan, data, updateLog, updateSettings } = useStore();
  const today = useToday();
  const day = date ?? today;
  const isToday = day === today;
  const planDay = getPlanDay(plan, data.settings, day);
  const [showPlanned, setShowPlanned] = useState(false);
  const log = data.logs[day];
  const groin = groinStatus(plan, data.logs, getNow());

  const nav = (
    <div className="daynav">
      <a href={`#/tag/${addDays(day, -1)}`} aria-label="Vorheriger Tag">
        ‹ {formatDayShort(addDays(day, -1))}
      </a>
      {!isToday && <a href="#/">Heute</a>}
      <a href={`#/tag/${addDays(day, 1)}`} aria-label="Nächster Tag">
        {formatDayShort(addDays(day, 1))} ›
      </a>
    </div>
  );

  const title = isToday ? 'Heute' : formatDayShort(day);
  const sub = formatLong(day);

  if (planDay.status === 'before') {
    return (
      <>
        <PageHeader title={title} sub={sub} />
        {nav}
        <Card tone="accent" title={`Start in ${planDay.daysUntilStart} ${planDay.daysUntilStart === 1 ? 'Tag' : 'Tagen'}`}>
          <p>
            Woche 1 beginnt am <strong>{formatLong(planDay.startDate)}</strong>.
          </p>
          <div className="row">
            <LinkButton href={`#/tag/${planDay.startDate}`} variant="primary">
              Erste Einheit ansehen
            </LinkButton>
            <LinkButton href="#/mehr">Startdatum ändern</LinkButton>
          </div>
        </Card>
        <Card title="Bis dahin">
          <p>Atemübung und Visualisierung kannst du schon jetzt üben.</p>
          <div className="row">
            <LinkButton href="#/timer/atmung">🌬 Atemübung</LinkButton>
            <LinkButton href="#/timer/visualisierung">🧠 Visualisierung</LinkButton>
          </div>
        </Card>
      </>
    );
  }

  if (planDay.status === 'after') {
    return (
      <>
        <PageHeader title={title} sub={sub} />
        {nav}
        <Card tone="good" title="Plan abgeschlossen 🏁">
          <p>Der Plan endete am {formatFull(planDay.endDate)}. Vergleiche jetzt deine Tests von Anfang und Ende.</p>
          <div className="row">
            <LinkButton href="#/fortschritt" variant="primary">
              Fortschritt ansehen
            </LinkButton>
            <LinkButton href="#/regeln/spielziele">Spielziele Rückrunde</LinkButton>
          </div>
        </Card>
      </>
    );
  }

  const { session, phase, week } = planDay;
  const training = session.type === 'training';
  const done = isDone(log);
  const shots = log?.shots ?? [];
  const rates = computeRates(shots);

  const isLocked = (ex: Exercise) =>
    groin.locked && (ex.load ?? []).some((l) => l === 'schuss' || l === 'richtungswechsel');

  // Fortschritt: Übungen mit Sätzen oder fester Schusszahl
  const countable = session.blocks.flatMap((b) => b.exercises).filter((e) => setCount(e) > 0 || shotTarget(e) > 0);
  const completed = countable.filter((e) =>
    e.shots !== undefined
      ? shots.filter((s) => s.exerciseId === e.id).length >= shotTarget(e)
      : (log?.doneSets[e.id] ?? 0) >= setCount(e),
  ).length;
  const hasShooting = session.blocks.some((b) => b.exercises.some((e) => e.shots !== undefined));
  const replaced = log?.replacement;
  const showBlocks = !replaced || showPlanned;

  // Starttest verpasst? Dann an diesem Tag nachholen (bis 2 Wochen nach dem geplanten Termin)
  const plannedStart = plannedTestDates(plan, data.settings, 'start')[0];
  const startTestMissing =
    !data.tests.start && !Object.values(data.logs).some((l) => l.shots.some((s) => s.testSlot === 'start'));
  const canCatchUpTest =
    Boolean(plannedStart) &&
    !data.settings.startTestDate &&
    startTestMissing &&
    day > plannedStart &&
    diffDays(plannedStart, day) <= 14 &&
    day >= today &&
    !hasLogData(log);

  return (
    <>
      <PageHeader title={title} sub={sub} />
      {nav}

      <div className="context">
        <Pill tone="accent">{phase.name}</Pill>
        <Pill>
          Woche {planDay.planWeekNumber} von {planDay.totalPlanWeeks}
          {planDay.isRepeat ? ' · Wiederholung' : ''}
        </Pill>
        {training && <Pill>Ziel-RPE {phase.rpe.min}–{phase.rpe.max}</Pill>}
        {training && <Pill tone="warn">Druckstufe {phase.pressure}</Pill>}
      </div>

      {groin.locked && <GroinWarning plan={plan} status={groin} compact />}

      {canCatchUpTest && (
        <Card tone="warn" title="📏 Starttest nachholen?">
          <p className="small">
            Dein Starttest (geplant am {formatDayShort(plannedStart)}) fehlt noch. Du brauchst ihn für den Vergleich mit dem Endtest. Machst du ihn an
            diesem Tag, ersetzt er die geplante Einheit „{session.title}“.
          </p>
          <Button variant="primary" onClick={() => updateSettings({ startTestDate: day })}>
            Starttest an diesem Tag machen
          </Button>
        </Card>
      )}
      {planDay.movedTestFrom && (
        <Card tone="accent" title="📏 Heute: Starttest nachholen">
          <p className="small">
            Geplant war er am {formatDayShort(planDay.movedTestFrom)} – heute ersetzt er „{planDay.replacedByTest}“ und zählt als erledigte Einheit.
            Der RPE zählt an Testtagen nicht für den Zielbereich.
          </p>
          {!hasLogData(log) && (
            <Button small variant="ghost" onClick={() => updateSettings({ startTestDate: undefined })}>
              Rückgängig
            </Button>
          )}
        </Card>
      )}
      {planDay.testMovedTo && (
        <Card>
          <p className="small">📏 Der Starttest wurde auf {formatDayShort(planDay.testMovedTo)} verschoben.</p>
        </Card>
      )}

      <Card
        className="session"
        title={
          <>
            {session.title}
            {session.durationMin && <span className="session__dur"> · {session.durationMin} Min.</span>}
          </>
        }
      >
        {(week.notes?.length ?? 0) > 0 && (
          <div className="session__weeknotes">
            <strong>{week.label}:</strong> {week.notes!.join(' ')}
          </div>
        )}
        {session.notes?.map((n) => (
          <p key={n} className="session__note">
            ℹ️ {n}
          </p>
        ))}
        {countable.length > 0 && !replaced && (
          <div className="progressline" aria-label={`${completed} von ${countable.length} Übungen erledigt`}>
            <div className="progressline__bar">
              <div className="progressline__fill" style={{ width: `${(completed / countable.length) * 100}%` }} />
            </div>
            <span>
              {completed}/{countable.length} Übungen
            </span>
          </div>
        )}
      </Card>

      {replaced && (
        <Card tone="accent" title={`🔁 Heute: ${replaced.title}${replaced.note ? ` (${replaced.note})` : ''}`}>
          <p className="small">
            {training
              ? `Statt „${session.title}“ – gilt nur für diesen Tag. Zählt für die Steigerungsregel als erledigte Einheit, der RPE aber nicht für den Zielbereich.`
              : `Statt „${session.title}“ – gilt nur für diesen Tag. Ruhetage zählen nicht für die Steigerungsregel, die Leiste aber schon.`}
          </p>
          <div className="row">
            <Button small variant="ghost" onClick={() => setShowPlanned((v) => !v)} aria-expanded={showPlanned}>
              {showPlanned ? 'Geplante Übungen ausblenden' : 'Geplante Übungen trotzdem anzeigen'}
            </Button>
            {!done && (
              <Button small variant="ghost" onClick={() => updateLog(day, ({ replacement: _r, ...rest }) => rest)}>
                Rückgängig
              </Button>
            )}
          </div>
        </Card>
      )}

      {planDay.swappedWith && (
        <Card tone="accent" title="↔ Einheit verschoben">
          <p className="small">
            Diese Einheit war für {formatDayShort(planDay.swappedWith)} geplant. Dafür ist dort jetzt „{week.days[planDay.dayKey].title}“.
          </p>
          {!hasLogData(log) && !hasLogData(data.logs[planDay.swappedWith]) && (
            <Button
              small
              variant="ghost"
              onClick={() => updateSettings({ swaps: (data.settings.swaps ?? []).filter((p) => !p.includes(day)) })}
            >
              Tausch rückgängig
            </Button>
          )}
        </Card>
      )}

      {!replaced && !done && !planDay.movedTestFrom && (
        <ReplaceSession training={training} onReplace={(r) => updateLog(day, (l) => ({ ...l, replacement: r }))} />
      )}
      {!planDay.swappedWith && !planDay.movedTestFrom && !hasLogData(log) && (
        <MoveSession
          day={day}
          settings={data.settings}
          week={week}
          calendarWeek={planDay.calendarWeek}
          blocked={(d) => swapPartner(data.settings, d) !== null || hasLogData(data.logs[d])}
          onMove={(target) => {
            const rest = (data.settings.swaps ?? []).filter((p) => !p.includes(day) && !p.includes(target));
            updateSettings({ swaps: [...rest, [day, target]] });
            navigate(`/tag/${target}`);
          }}
        />
      )}

      {done && log && (
        <Card tone="good" title={log.aborted ? 'Einheit beendet (Leiste) ✓' : 'Einheit erledigt ✓'} action={<a href={`#/tag/${day}/abschluss`}>Bearbeiten</a>}>
          <div className="stats">
            {training && <Stat label="RPE" value={log.rpe ?? '–'} />}
            <Stat label="Leiste" value={log.groin !== undefined ? `${log.groin}/10` : '–'} />
            {rates.count > 0 && <Stat label="Routine" value={formatPercent(rates.routineRate)} />}
            {rates.count > 0 && <Stat label="Zielzone" value={formatPercent(rates.zoneRate)} muted={!phase.zoneRateCounts} />}
          </div>
        </Card>
      )}

      {showBlocks && session.blocks.map((block, bi) => (
        <section key={bi} className={`block block--${block.kind ?? 'main'}`}>
          <h3 className="block__title">{block.title}</h3>
          {block.note && <p className="block__note">{block.note}</p>}
          {block.kind === 'shooting' && <RoutineCard plan={plan} phase={phase} compact />}
          {block.kind === 'test' && block.testSlot && (
            <p className="block__note">
              <a href={`#/tests/${block.testSlot}`}>Testergebnisse eintragen ›</a>
            </p>
          )}
          <ul className="exercises">
            {block.exercises.map((ex) => (
              <ExerciseItem
                key={ex.id}
                plan={plan}
                exercise={ex}
                date={day}
                doneSets={log?.doneSets[ex.id] ?? 0}
                onSetsChange={(n) => updateLog(day, (l) => ({ ...l, doneSets: { ...l.doneSets, [ex.id]: n } }))}
                shotsLogged={shots.filter((s) => s.exerciseId === ex.id).length}
                locked={isLocked(ex)}
                testSlot={block.testSlot}
              />
            ))}
          </ul>
        </section>
      ))}

      <div className="footer-actions">
        {(hasShooting || replaced) && (
          <LinkButton href={`#/tag/${day}/schuesse`} block>
            🎯 Schüsse erfassen ({shots.length})
          </LinkButton>
        )}
        <LinkButton href={`#/tag/${day}/abschluss`} variant="primary" block>
          {done ? 'Protokoll bearbeiten' : replaced ? `${replaced.title} abschließen` : training ? 'Einheit abschließen' : 'Erholungstag abschließen'}
        </LinkButton>
        {training && !done && (
          <a className="danger-link" href={`#/tag/${day}/abschluss?abbruch`}>
            Ziehen in der Leiste? → Einheit beenden
          </a>
        )}
      </div>
    </>
  );
}

const REPLACEMENTS = ['Mannschaftstraining', 'Spiel', 'Mit Freunden kicken'];

/**
 * Einheit für diesen einen Tag durch etwas anderes ersetzen (z. B. Mannschaftstraining).
 * An Ruhetagen: eintragen, wenn du doch etwas gemacht hast (z. B. mit Freunden kicken).
 */
function ReplaceSession({ training, onReplace }: { training: boolean; onReplace: (r: { title: string; note?: string }) => void }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState(training ? REPLACEMENTS[0] : REPLACEMENTS[2]);
  const [note, setNote] = useState('');
  if (!open) {
    return (
      <button type="button" className="linkish replace-link" onClick={() => setOpen(true)}>
        {training ? 'Heute etwas anderes gemacht? Einheit ersetzen' : 'Heute doch trainiert oder gekickt? Eintragen'}
      </button>
    );
  }
  return (
    <Card title="Einheit ersetzen">
      <p className="muted small">Nur für diesen Tag. Danach trägst du RPE, Leiste und Lernjournal wie gewohnt ein.</p>
      <div className="chips" role="radiogroup" aria-label="Was hast du stattdessen gemacht?">
        {REPLACEMENTS.map((r) => (
          <button key={r} type="button" role="radio" aria-checked={title === r} className={`chip ${title === r ? 'chip--on' : ''}`} onClick={() => setTitle(r)}>
            {r}
          </button>
        ))}
      </div>
      <label className="field">
        <span className="field__label">Was?</span>
        <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
      </label>
      <label className="field">
        <span className="field__label">Notiz (optional)</span>
        <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder={training ? 'z. B. Halle' : 'z. B. 2 Touch, Lattenschießen'} />
      </label>
      <div className="row">
        <Button
          variant="primary"
          disabled={!title.trim()}
          onClick={() => onReplace({ title: title.trim(), ...(note.trim() ? { note: note.trim() } : {}) })}
        >
          Ersetzen
        </Button>
        <Button variant="ghost" onClick={() => setOpen(false)}>
          Abbrechen
        </Button>
      </div>
    </Card>
  );
}

/** Einheit mit einem anderen Tag derselben Woche tauschen (z. B. wegen Feiertag). */
function MoveSession({
  day,
  settings,
  week,
  calendarWeek,
  blocked,
  onMove,
}: {
  day: string;
  settings: Settings;
  week: WeekTemplate;
  calendarWeek: number;
  blocked: (date: string) => boolean;
  onMove: (target: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState<string | null>(null);
  const title = (d: string) => week.days[sessionKeyOf(settings, d)].title;
  if (!open) {
    return (
      <button type="button" className="linkish replace-link" onClick={() => setOpen(true)}>
        Einheit auf einen anderen Tag verschieben
      </button>
    );
  }
  const options = datesOfWeek(settings, calendarWeek).filter((d) => d !== day);
  return (
    <Card title="Einheit verschieben">
      <p className="muted small">Die Einheit tauscht mit einem anderen Tag dieser Woche. Die Steigerungsregel zählt sie dann an dem neuen Tag.</p>
      <ul className="move-options">
        {options.map((d) => (
          <li key={d}>
            <button
              type="button"
              className={`move-option ${target === d ? 'move-option--on' : ''}`}
              disabled={blocked(d)}
              aria-pressed={target === d}
              onClick={() => setTarget(d)}
            >
              <strong>{formatDayShort(d)}</strong> <span className="muted small">{title(d)}</span>
              {blocked(d) && <span className="muted small"> · schon eingetragen oder getauscht</span>}
            </button>
          </li>
        ))}
      </ul>
      {target && (
        <p className="small">
          „{title(day)}“ kommt auf <strong>{formatDayShort(target)}</strong> – dafür ist am {formatDayShort(day)} „{title(target)}“.
        </p>
      )}
      <div className="row">
        <Button variant="primary" disabled={!target} onClick={() => target && onMove(target)}>
          Tauschen
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            setOpen(false);
            setTarget(null);
          }}
        >
          Abbrechen
        </Button>
      </div>
    </Card>
  );
}
