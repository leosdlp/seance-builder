interface TimerDisplayProps {
  label: string | null;
  remaining: number;
  total: number;
  isRunning: boolean;
  onReset: () => void;
}

function formatSeconds(seconds: number) {
  const mins = Math.floor(seconds / 60)
    .toString()
    .padStart(2, '0');
  const secs = (seconds % 60).toString().padStart(2, '0');
  return `${mins}:${secs}`;
}

export function TimerDisplay({ label, remaining, total, isRunning, onReset }: TimerDisplayProps) {
  const progress = total === 0 ? 0 : 1 - remaining / total;

  return (
    <div className="card timer-card">
      <div className="timer-meta">
        <p className="overline">Chrono de repos</p>
        <span>{label ?? '—'}</span>
      </div>
      <div className="timer-circle">
        <svg viewBox="0 0 120 120">
          <circle className="track" cx="60" cy="60" r="52" />
          <circle
            className="progress"
            cx="60"
            cy="60"
            r="52"
            strokeDasharray={2 * Math.PI * 52}
            strokeDashoffset={(1 - progress) * 2 * Math.PI * 52}
          />
        </svg>
        <div>
          <p className="timer-value">{formatSeconds(remaining)}</p>
          <small>{isRunning ? 'En cours' : 'En pause'}</small>
        </div>
      </div>
      {isRunning && (
        <button className="btn btn-secondary" onClick={onReset}>
          Réinitialiser
        </button>
      )}
    </div>
  );
}
