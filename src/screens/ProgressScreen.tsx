import { QuoteChart } from '../components/QuoteChart';
import { Card, LinkButton, PageHeader } from '../components/ui';
import { formatDayShort } from '../logic/dates';
import { isDone, logsOfWeek } from '../logic/progression';
import { computeRates, formatPercent } from '../logic/quotes';
import { calendarWeekOf, getPlanWeek, getSchedule, testDates, weekSequence } from '../logic/schedule';
import { compareTests, formatNumber } from '../logic/testresults';
import { compareVisualization, evaluateVisualization, sortResults, visualizationByWeek } from '../logic/visualization';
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

  const vt = plan.mental.visualizationTest;
  const visResults = sortResults(data.visualizationResults).filter((r) => vt && evaluateVisualization(vt, r).complete);
  const visFirst = visResults[0];
  const visLatest = visResults[visResults.length - 1];
  const visWeeks = vt ? visualizationByWeek(vt, settings, visResults, total) : [];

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

      {vt && (
        <Card title="🧠 Visualisierung" action={<a href="#/visualisierungstest">Test machen</a>}>
          {visResults.length === 0 ? (
            <p className="muted">
              Noch kein Visualisierungs-Test. Mach ihn beim Starttest und danach z. B. jeden Sonntag, dann siehst du hier, wie klar deine Vorstellung wird.
            </p>
          ) : (
            <>
              <QuoteChart
                points={visWeeks.map((v, i) => ({ label: `Wo ${i + 1}`, values: [v] }))}
                series={[{ name: 'Gesamt', color: '--series-1' }]}
                label="Ergebnis des Visualisierungs-Tests pro Woche in Prozent vom Höchstwert. Die Werte stehen auch in der Tabelle darunter."
              />
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Bereich</th>
                      <th className="num">{visResults.length > 1 ? 'Erster' : formatDayShort(visFirst.date)}</th>
                      {visResults.length > 1 && <th className="num">Letzter</th>}
                      {visResults.length > 1 && <th className="num">Δ</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {compareVisualization(vt, visFirst, visLatest).map((d) => (
                      <tr key={d.id}>
                        <td>{d.dimension}</td>
                        <td className="num">{d.first ?? '–'}/{vt.scale.max}</td>
                        {visResults.length > 1 && (
                          <td className="num">
                            {d.latest ?? '–'}/{vt.scale.max}
                          </td>
                        )}
                        {visResults.length > 1 && (
                          <td className={`num ${d.delta && d.delta > 0 ? 'text-good' : d.delta && d.delta < 0 ? 'text-danger' : ''}`}>
                            {d.delta === null ? '–' : d.delta > 0 ? `+${d.delta}` : d.delta}
                          </td>
                        )}
                      </tr>
                    ))}
                    <tr className="table__section">
                      <th>Gesamt</th>
                      <th className="num">
                        {evaluateVisualization(vt, visFirst).total}/{evaluateVisualization(vt, visFirst).max}
                      </th>
                      {visResults.length > 1 && (
                        <th className="num">
                          {evaluateVisualization(vt, visLatest).total}/{evaluateVisualization(vt, visLatest).max}
                        </th>
                      )}
                      {visResults.length > 1 && (
                        <th className="num">
                          {(() => {
                            const d = evaluateVisualization(vt, visLatest).total - evaluateVisualization(vt, visFirst).total;
                            return d > 0 ? `+${d}` : d;
                          })()}
                        </th>
                      )}
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="muted small">
                {visResults.length > 1 && `Erster Test: ${formatDayShort(visFirst.date)} · letzter: ${formatDayShort(visLatest.date)} · `}
                {visResults.length} Test{visResults.length === 1 ? '' : 's'} bisher. Im Diagramm zählt der letzte Test jeder Woche.
              </p>
            </>
          )}
        </Card>
      )}
    </>
  );
}
