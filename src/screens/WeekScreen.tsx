import { Button, Card, Check, PageHeader, Pill, Stat } from '../components/ui';
import { addDays, formatFull, formatShort } from '../logic/dates';
import { evaluateWeek, isDone, verdictText } from '../logic/progression';
import { computeRates, formatPercent } from '../logic/quotes';
import { calendarWeekOf, datesOfWeek, getPlanDay, getPlanWeek, getSchedule, planEnd, sessionKeyOf, shotTarget, swapPartner, weekSequence } from '../logic/schedule';
import { DAY_KEYS, DAY_NAMES } from '../plan/types';
import { useToday } from '../router';
import { useStore } from '../store/AppStore';

export function WeekScreen({ week }: { week?: number }) {
  const { plan, data, updateSettings } = useStore();
  const today = useToday();
  const settings = data.settings;
  const total = weekSequence(getSchedule(plan, settings.breakWeeks).length, settings.repeatWeeks).length;
  const current = Math.min(Math.max(calendarWeekOf(settings, today), 0), total - 1);
  const cw = week !== undefined ? Math.min(Math.max(week - 1, 0), total - 1) : current;
  const info = getPlanWeek(plan, settings, cw)!;
  const ev = evaluateWeek(plan, settings, cw, data.logs, today)!;
  const dates = datesOfWeek(settings, cw);
  const target = shotTarget(info.week, info.phase);
  const repeatPlanned = settings.repeatWeeks.includes(cw);
  const started = today >= info.start;
  const rpeValues = ev.logs.filter((l) => isDone(l) && typeof l.rpe === 'number').map((l) => l.rpe as number);
  const avgRpe = rpeValues.length ? rpeValues.reduce((a, b) => a + b, 0) / rpeValues.length : null;

  function setRepeat(on: boolean) {
    const set = new Set(settings.repeatWeeks);
    if (on) set.add(cw);
    else set.delete(cw);
    updateSettings({ repeatWeeks: [...set].sort((a, b) => a - b) });
  }

  const endIfRepeat = planEnd(plan, { ...settings, repeatWeeks: [...settings.repeatWeeks, cw] });

  return (
    <>
      <PageHeader
        title={`Woche ${info.weekNumber}`}
        sub={`${formatShort(info.start)}–${formatFull(info.end)}`}
      />
      <div className="daynav">
        {cw > 0 ? <a href={`#/woche/${cw}`}>‹ Woche {cw}</a> : <span />}
        {cw !== current && <a href="#/woche">Aktuelle Woche</a>}
        {cw < total - 1 ? <a href={`#/woche/${cw + 2}`}>Woche {cw + 2} ›</a> : <span />}
      </div>

      <div className="context">
        <Pill tone="accent">{info.phase.name}</Pill>
        <Pill>
          Plan-Woche {info.planWeekNumber} von {info.totalPlanWeeks}
          {info.isRepeat ? ' · Wiederholung' : ''}
        </Pill>
        <Pill>Ziel-RPE {info.phase.rpe.min}–{info.phase.rpe.max}</Pill>
        <Pill tone="warn">Druckstufe {info.phase.pressure}</Pill>
      </div>

      <Card title="Wochenlog">
        <ul className="weeklog">
          {DAY_KEYS.map((key, i) => {
            const date = dates[i];
            const pd = getPlanDay(plan, settings, date);
            const session = pd.status === 'active' ? pd.session : info.week.days[sessionKeyOf(settings, date)];
            const log = data.logs[date];
            const done = isDone(log);
            const rates = computeRates(log?.shots ?? []);
            const past = date < today;
            const training = session.type === 'training';
            const status = done ? 'done' : training && past ? 'missed' : date === today ? 'today' : 'open';
            return (
              <li key={key} className={`weeklog__day weeklog__day--${status}`}>
                <a href={`#/tag/${date}`} className="weeklog__link">
                  <div className="weeklog__top">
                    <span className="weeklog__date">
                      {DAY_NAMES[key]} <span className="muted">{formatShort(date)}</span>
                    </span>
                    <span className="weeklog__status">
                      {done ? (log?.aborted ? '⚠️ beendet' : '✓') : status === 'missed' ? 'verpasst' : status === 'today' ? 'heute' : training ? '○' : '–'}
                    </span>
                  </div>
                  <div className="weeklog__title">
                    {log?.replacement ? (
                      <>
                        🔁 {log.replacement.title} <span className="muted">(statt {session.title})</span>
                      </>
                    ) : (
                      session.title
                    )}
                  </div>
                  {log && (done || rates.count > 0) && (
                    <div className="weeklog__stats">
                      {log.rpe !== undefined && <span>RPE {log.rpe}</span>}
                      {rates.count > 0 && <span>Routine {formatPercent(rates.routineRate)}</span>}
                      {rates.count > 0 && <span>Zielzone {formatPercent(rates.zoneRate)}</span>}
                      {log.groin !== undefined && (
                        <span className={log.groin > 0 ? 'text-danger' : ''}>Leiste {log.groin}/10</span>
                      )}
                    </div>
                  )}
                  {swapPartner(settings, date) && (
                    <div className="weeklog__note">↔ getauscht mit {formatShort(swapPartner(settings, date)!)}</div>
                  )}
                  {log?.nervousNote && <div className="weeklog__note">„{log.nervousNote}“</div>}
                </a>
              </li>
            );
          })}
        </ul>
      </Card>

      <Card title="Woche in Zahlen">
        <div className="stats">
          <Stat label="Schüsse" value={ev.trainingShots} sub={`Ziel ca. ${target.min}–${target.max}`} />
          <Stat label="Routine" value={formatPercent(ev.rates.routineRate)} />
          <Stat label="Zielzone" value={formatPercent(ev.rates.zoneRate)} muted={!info.phase.zoneRateCounts} />
          <Stat label="Tore" value={formatPercent(ev.rates.goalRate)} />
          <Stat label="Ø RPE" value={avgRpe === null ? '–' : avgRpe.toFixed(1).replace('.', ',')} />
        </div>
        {ev.rates.count - ev.trainingShots > 0 && (
          <p className="muted small">Dazu {ev.rates.count - ev.trainingShots} Testschüsse (in den Quoten enthalten, nicht im Wochenziel).</p>
        )}
        {!info.phase.zoneRateCounts && <p className="muted small">In {info.phase.name} zählt nur die Routine-Quote.</p>}
      </Card>

      <Card
        title="Steigerungsregel"
        tone={ev.verdict === 'progress' ? 'good' : ev.verdict === 'repeat' ? 'warn' : undefined}
      >
        <p className="muted small">{plan.progressionRule.text}</p>
        <ul className="checks">
          <li>
            <Check ok={ev.sessions.ok} pending={!ev.sessions.ok && ev.verdict === 'pending'} />
            <div>
              <strong>Alle Einheiten gemacht</strong>
              <div className="muted small">{ev.sessions.detail}</div>
            </div>
          </li>
          <li>
            <Check ok={ev.rpe.ok} pending={!ev.rpe.ok && rpeValues.length === 0} />
            <div>
              <strong>RPE im Zielbereich ({info.phase.rpe.min}–{info.phase.rpe.max})</strong>
              <div className="muted small">{ev.rpe.detail}</div>
            </div>
          </li>
          <li>
            <Check ok={ev.groin.ok} />
            <div>
              <strong>Leiste bei 0 von 10</strong>
              <div className="muted small">{ev.groin.detail}</div>
            </div>
          </li>
        </ul>
        <div className={`verdict verdict--${ev.verdict}`}>
          {ev.verdict === 'progress' ? '⬆️' : ev.verdict === 'repeat' ? '🔁' : '⏳'} {verdictText(ev, plan, settings)}
          {ev.verdict === 'pending' && <div className="small muted">Ergebnis steht fest, wenn alle Einheiten eingetragen sind oder die Woche vorbei ist.</div>}
        </div>

        {started && !info.isLast && (
          <div className="repeat">
            {repeatPlanned ? (
              <>
                <p>
                  🔁 <strong>Wiederholung eingeplant:</strong> Woche {info.weekNumber + 1} wiederholt {info.week.label}. Alle folgenden Wochen verschieben sich um eine Woche.
                </p>
                <Button small onClick={() => setRepeat(false)}>
                  Wiederholung zurücknehmen
                </Button>
              </>
            ) : (
              <>
                {ev.verdict === 'repeat' ? (
                  <Button variant="primary" onClick={() => setRepeat(true)}>
                    Woche wiederholen
                  </Button>
                ) : (
                  <Button small variant="ghost" onClick={() => setRepeat(true)}>
                    Trotzdem wiederholen
                  </Button>
                )}
                <p className="muted small">
                  Mit Wiederholung endet der Plan am {formatFull(endIfRepeat)} statt am {formatFull(planEnd(plan, settings))} – also eine Woche
                  später, als die Winterpause geplant ist.
                </p>
              </>
            )}
          </div>
        )}
      </Card>

      <Card title="Druck-Leiter">
        <p className="muted small">{plan.pressureLadder.rule}</p>
        {ev.pressure.length === 0 ? (
          <p className="muted">Diese Woche noch keine Schüsse erfasst.</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Stufe</th>
                <th>Schüsse</th>
                <th>Routine</th>
                <th>Empfehlung</th>
              </tr>
            </thead>
            <tbody>
              {ev.pressure.map((p) => (
                <tr key={p.level}>
                  <td>
                    {p.level} · {plan.pressureLadder.levels.find((l) => l.level === p.level)?.name}
                  </td>
                  <td className="num">{p.count}</td>
                  <td className="num">{formatPercent(p.routineRate)}</td>
                  <td>{p.hold ? <span className="text-warn">⏸ Stufe halten</span> : <span className="text-good">✓ ok</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <Card title="Erinnerung">
        <ul className="list">
          {plan.recovery.rules.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </Card>

      <p className="muted small center">
        Woche {info.weekNumber} von {total} · Plan bis {formatFull(addDays(info.start, (total - cw) * 7 - 1))}
      </p>
    </>
  );
}
