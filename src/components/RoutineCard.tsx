import type { Phase, Plan } from '../plan/types';

/** 3-Schritt-Routine (ab Phase 2 auch Kurzform) und Reset. */
export function RoutineCard({ plan, phase, compact, inline }: { plan: Plan; phase?: Phase; compact?: boolean; inline?: boolean }) {
  const r = plan.mental.routine;
  if (inline) {
    return (
      <div className="routine routine--inline">
        🎯 {r.full.join(' · ')}
        {phase?.routineShortForm && <div className="muted">Kurzform: {r.short.join(' + ')}</div>}
      </div>
    );
  }
  return (
    <div className="routine">
      <div className="routine__title">🎯 {r.title}</div>
      <ol className="routine__steps">
        {r.full.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
      {phase?.routineShortForm && (
        <div className="routine__short">
          <strong>Kurzform:</strong> {r.short.join(' + ')}
        </div>
      )}
      {!compact && (
        <div className="routine__reset">
          <strong>Reset nach Fehlschuss (in {plan.mental.reset.withinSec} s):</strong> {plan.mental.reset.steps.join(' · ')}
        </div>
      )}
    </div>
  );
}
