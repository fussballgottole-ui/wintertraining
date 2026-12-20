import { useEffect } from 'react';
import { Card, PageHeader } from '../components/ui';
import { DAY_KEYS, DAY_NAMES } from '../plan/types';
import { useStore } from '../store/AppStore';

export function RulesScreen({ section }: { section?: string }) {
  const { plan } = useStore();
  const m = plan.mental;

  useEffect(() => {
    if (section) document.getElementById(section)?.scrollIntoView();
  }, [section]);

  return (
    <>
      <PageHeader title="Regeln und Wissen" back={{ href: '#/mehr', label: 'Mehr' }} />

      <Card title="Ziel">
        <p>
          <strong>{plan.profile.role}</strong> · {plan.profile.goal}
        </p>
        <p className="small">
          <strong>Stärken:</strong> {plan.profile.strengths.join(', ')}
          <br />
          <strong>Baustellen:</strong> {plan.profile.weaknesses.join(', ')}
        </p>
        <ul className="list small">
          {plan.profile.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      </Card>

      <div id="routine">
        <Card title="🎯 3-Schritt-Routine bei jedem Schuss">
          <ol className="list">
            {m.routine.full.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
          <p className="small">
            <strong>Kurzform ab Phase 2:</strong> {m.routine.short.join(' + ')}
          </p>
          <p className="small">
            <strong>Reset nach Fehlschuss (innerhalb von {m.reset.withinSec} s):</strong> {m.reset.steps.join(', ')}
          </p>
          <ul className="list small">
            {m.processGoals.map((g) => (
              <li key={g}>{g}</li>
            ))}
          </ul>
        </Card>
      </div>

      <div id="druck">
        <Card title="🪜 Druck-Leiter">
          <table className="table">
            <tbody>
              {plan.pressureLadder.levels.map((l) => (
                <tr key={l.level}>
                  <td className="num">
                    <strong>{l.level}</strong>
                  </td>
                  <td>
                    <strong>{l.name}</strong>
                    <div className="muted small">{l.description}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="small">{plan.pressureLadder.rule}</p>
        </Card>
      </div>

      <div id="mental">
        <Card title="🧠 Visualisierung und Atemübung">
          <p className="small">
            <strong>Visualisierung {m.visualization.durationMin} Min. (Mi, Fr, So):</strong>{' '}
            {m.visualization.steps.map((s) => s.title).join(', dann ')}.
          </p>
          <p className="small">
            <strong>Atemübung:</strong> {m.breathing.cycles} Zyklen {m.breathing.inhaleSec} s ein, {m.breathing.exhaleSec} s aus – {m.breathing.when.toLowerCase()}.
          </p>
          <p className="small">
            <strong>Lernjournal nach jeder Einheit:</strong> {m.journal.join(' ')}
          </p>
          {m.visualizationTest && (
            <p className="small">
              <strong>{m.visualizationTest.title}:</strong> {m.visualizationTest.items.map((i) => i.dimension).join(', ')} – je{' '}
              {m.visualizationTest.scale.min}–{m.visualizationTest.scale.max} Punkte. Beim Start- und Endtest und freiwillig sonntags.{' '}
              <a href="#/visualisierungstest">Zum Test ›</a>
            </p>
          )}
        </Card>
      </div>

      <div id="spielziele">
        <Card title="⚽ Spielziele Rückrunde">
          <ul className="list">
            {m.matchGoals.map((g) => (
              <li key={g}>{g}</li>
            ))}
          </ul>
        </Card>
      </div>

      <div id="aufwaermen">
        <Card title={`🔥 ${plan.warmup.title} (${plan.warmup.duration})`}>
          <ol className="list">
            {plan.warmup.steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </Card>
      </div>

      <div id="leiste">
        <Card title={`⚠️ ${plan.groinRule.title}`} tone="danger">
          <p className="strong">{plan.groinRule.warning}</p>
          <ul className="list">
            {plan.groinRule.actions.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
          <p>{plan.groinRule.doctorText}</p>
        </Card>
      </div>

      <div id="steigerung">
        <Card title="⬆️ Steigerungsregel">
          <p className="small">{plan.progressionRule.text}</p>
          <ul className="list small">
            {plan.recovery.rules.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </Card>
      </div>

      <div id="phasen">
        <Card title="📆 Phasen">
          {plan.phases.map((p) => (
            <div key={p.id} className="phase">
              <strong>{p.name}</strong> · RPE {p.rpe.min}–{p.rpe.max} · Druckstufe {p.pressure} · ca. {p.shotsPerWeek.min}–{p.shotsPerWeek.max} Schüsse/Woche
              <ul className="list small">
                {p.notes.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            </div>
          ))}
          <p className="small">
            <strong>Wochenstruktur:</strong>
          </p>
          <ul className="list small">
            {DAY_KEYS.map((d) => (
              <li key={d}>
                <strong>{DAY_NAMES[d]}:</strong> {plan.weekStructure[d]}
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div id="tests">
        <Card title="📏 Tests">
          <ul className="list small">
            {plan.tests.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
            {plan.tests.items.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
