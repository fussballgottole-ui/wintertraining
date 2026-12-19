import { formatClock, useTimer } from '../store/timer';

/** Laufender Timer, immer sichtbar über der Navigation. */
export function TimerBar() {
  const { timer, remaining, stop, pause, resume, addSeconds, skip } = useTimer();
  if (!timer) return null;

  if (timer.done) {
    return (
      <div className="timerbar timerbar--done" role="status" aria-live="polite">
        <div className="timerbar__main">
          <div className="timerbar__label">{timer.title}</div>
          <div className="timerbar__clock">Fertig ✓</div>
        </div>
        <button type="button" className="timerbar__btn" onClick={stop} aria-label="Schließen">
          ✕
        </button>
      </div>
    );
  }

  const seg = timer.segments[timer.index];
  const paused = timer.endsAt === null;
  const progress = seg.seconds > 0 ? 1 - remaining / seg.seconds : 1;

  return (
    <div className={`timerbar timerbar--${seg.kind}`} role="timer" aria-live="off">
      <div className="timerbar__progress" style={{ transform: `scaleX(${Math.min(1, Math.max(0, progress))})` }} />
      <div className="timerbar__main">
        <div className="timerbar__label">
          {seg.label}
          {timer.segments.length > 1 && (
            <span className="timerbar__count">
              {' '}
              · {timer.index + 1}/{timer.segments.length}
            </span>
          )}
        </div>
        <div className="timerbar__title">{timer.title}</div>
      </div>
      <div className="timerbar__clock" aria-label={`Noch ${Math.ceil(remaining)} Sekunden`}>
        {formatClock(remaining)}
      </div>
      <div className="timerbar__actions">
        <button type="button" className="timerbar__btn" onClick={() => addSeconds(15)} aria-label="15 Sekunden mehr">
          +15
        </button>
        <button type="button" className="timerbar__btn" onClick={paused ? resume : pause} aria-label={paused ? 'Weiter' : 'Pause'}>
          {paused ? '▶' : '❚❚'}
        </button>
        <button type="button" className="timerbar__btn" onClick={timer.segments.length > 1 ? skip : stop} aria-label={timer.segments.length > 1 ? 'Abschnitt überspringen' : 'Timer beenden'}>
          {timer.segments.length > 1 ? '⏭' : '✕'}
        </button>
      </div>
    </div>
  );
}
