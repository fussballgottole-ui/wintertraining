import { QuoteChart } from '../components/QuoteChart';
import { Card, LinkButton, PageHeader } from '../components/ui';
import { formatDayShort } from '../logic/dates';
import { isDone, logsOfWeek } from '../logic/progression';
import { computeRates, formatPercent } from '../logic/quotes';
import { calendarWeekOf, getPlanWeek, getSchedule, testDates, weekSequence } from '../logic/schedule';
import { compareTests, formatNumber } from '../logic/testresults';
import { useToday } from '../router';
import { useStore } from '../store/AppStore';

export function ProgressScreen() {
  const { plan, data } = useStore();
  const today = useToday();
  const settings = data.settings;
  const total = weekSequence(getSchedule(plan, settings.breakWeeks).length, settings.repeatWeeks).length;
  const currentWeek = calendarWeekOf(settings, today);

  const weeks = Array.from({ length: total }, (_, cw) => {
    const info = getPlanWeek(plan, settings, cw)!;
    const logs = logsOfWeek(settings, cw, data.logs);
    const shots = logs.flatMap((l) => l.shots);
    const rates = computeRates(shots);
    const rpes = logs.filter((l) => isDone(l) && typeof l.rpe === 'number').map((l) => l.rpe as number);
    const groins = logs.filter((l) => typeof l.groin === 'number').map((l) => l.groin as number);
    return {
      cw,
      info,
      rates,
      sessions: logs.filter((l) => isDone(l)).length,
      avgRpe: rpes.length ? rpes.reduce((a, b) => a + b, 0) / rpes.length : null,
      maxGroin: groins.length ? Math.max(...groins) : null,
    };
  });

  const points = weeks.map((w) => ({
    label: `Wo ${w.cw + 1}`,
    values: [w.rates.routineRate, w.rates.zoneRate, w.rates.goalRate],
  }));
  const hasShots = weeks.some((w) => w.rates.count > 0);

  const rows = compareTests(data.tests.start, data.tests.end);
  const sections = [...new Set(rows.map((r) => r.section))];
  const startDate = testDates(plan, settings, 'start')[0];
  const endDates = testDates(plan, settings, 'end');
  const endWeekLabel = endDates[0] ? `Woche ${calendarWeekOf(settings, endDates[0]) + 1}` : 'Ende';

  return (
    <>
      <PageHeader title="Fortschritt" sub="Richtung Verbandsliga" />

      <Card title="Quoten pro Woche">
        {hasShots ? (
          <QuoteChart
            points={points}
            series={[
              { name: 'Routine', color: '--series-1' },
              { name: 'Zielzone', color: '--series-2' },
              { name: 'Tore', color: '--series-3' },
            ]}
            reference={{ value: plan.pressureLadder.minRoutineRate, label: `${Math.round(plan.pressureLadder.minRoutineRate * 100)} % Routine-Schwelle` }}
          />
        ) : (
          <p className="muted">Sobald du Schüsse erfasst hast, siehst du hier den Verlauf.</p>
        )}
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Woche</th>
                <th className="num">Schüsse</th>
                <th className="num">Routine</th>
                <th className="num">Zielzone</th>
                <th className="num">Tore</th>
                <th className="num">RPE</th>
                <th className="num">Leiste</th>
              </tr>
            </thead>
            <tbody>
              {weeks.map((w) => (
                <tr key={w.cw} className={w.cw === currentWeek ? 'is-current' : ''}>
                  <td>
                    <a href={`#/woche/${w.cw + 1}`}>
                      {w.cw + 1}
                      <span className="muted small"> · {w.info.phase.name.replace('Phase ', 'P')}{w.info.isRepeat ? ' ↻' : ''}</span>
                    </a>
                  </td>
                  <td className="num">{w.rates.count || '–'}</td>
                  <td className="num">{formatPercent(w.rates.routineRate)}</td>
                  <td className="num">{formatPercent(w.rates.zoneRate)}</td>
                  <td className="num">{formatPercent(w.rates.goalRate)}</td>
                  <td className="num">{w.avgRpe === null ? '–' : formatNumber(w.avgRpe, 1)}</td>
                  <td className={`num ${w.maxGroin ? 'text-danger' : ''}`}>{w.maxGroin === null ? '–' : w.maxGroin}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="Tests: Start vs. Ende">
        <p className="muted small">
          Start: {startDate ? formatDayShort(startDate) : 'Do Woche 1'} · Ende: {endDates.map(formatDayShort).join(' und ') || '–'}
        </p>
        <div className="row">
          <LinkButton href="#/tests/start" small variant={data.tests.start ? 'secondary' : 'primary'}>
            {data.tests.start ? 'Starttest bearbeiten' : 'Starttest eintragen'}
          </LinkButton>
          <LinkButton href="#/tests/end" small variant={data.tests.start && !data.tests.end ? 'primary' : 'secondary'}>
            {data.tests.end ? 'Endtest bearbeiten' : 'Endtest eintragen'}
          </LinkButton>
        </div>
        <div className="table-wrap">
          <table className="table table--compare">
            <thead>
              <tr>
                <th>Test</th>
                <th className="num">Woche 1</th>
                <th className="num">{endWeekLabel}</th>
                <th className="num">Δ</th>
              </tr>
            </thead>
            {sections.map((section) => (
              <tbody key={section}>
                <tr className="table__section">
                  <th colSpan={4}>{section}</th>
                </tr>
                {rows
                  .filter((r) => r.section === section)
                  .map((r) => (
                    <tr key={r.label}>
                      <td>
                        {r.label} <span className="muted small">{r.unit}</span>
                      </td>
                      <td className="num">{formatNumber(r.start, r.decimals)}</td>
                      <td className="num">{formatNumber(r.end, r.decimals)}</td>
                      <td className={`num ${r.improved === true ? 'text-good' : r.improved === false ? 'text-danger' : ''}`}>
                        {r.delta === null ? '–' : `${r.delta > 0 ? '+' : ''}${formatNumber(r.delta, r.decimals)}`}
                        {r.improved === true ? ' ▲' : r.improved === false ? ' ▼' : ''}
                      </td>
                    </tr>
                  ))}
              </tbody>
            ))}
          </table>
        </div>
        <p className="muted small">▲ = besser (bei Zeiten: schneller), ▼ = schlechter.</p>
      </Card>
    </>
  );
}
