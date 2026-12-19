import type { GroinStatus } from '../logic/groin';
import { formatDayShort } from '../logic/dates';
import type { Plan } from '../plan/types';
import { Card } from './ui';

function formatUntil(d: Date): string {
  const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return `${formatDayShort(date)} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')} Uhr`;
}

/** Warnzeichen-Regel, angezeigt sobald die Leiste über 0 liegt. */
export function GroinWarning({ plan, status, compact }: { plan: Plan; status?: GroinStatus; compact?: boolean }) {
  const rule = plan.groinRule;
  return (
    <Card tone="danger" title={<>⚠️ {rule.title}</>} className="groin-warning">
      {!compact && <p className="strong">{rule.warning}</p>}
      <ul className="list">
        {rule.actions.map((a) => (
          <li key={a}>{a}</li>
        ))}
      </ul>
      {status?.locked && status.lockedUntil && (
        <p>
          <strong>Gesperrt bis {formatUntil(status.lockedUntil)}:</strong> Schüsse und Richtungswechsel.
        </p>
      )}
      {status?.seeDoctor ? (
        <p className="strong">🩺 Seit {formatDayShort(status.episodeStart!)} gibt es Schmerz. {rule.doctorText}</p>
      ) : (
        <p className="muted">{rule.doctorText}</p>
      )}
    </Card>
  );
}
