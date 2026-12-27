import { formatScore } from '../utils/formatters';

export default function ScoreBadge({ score, showLabel = true }) {
  const pct = formatScore(score);

  let styles = 'border-zinc-200 bg-zinc-100 text-zinc-700';
  let dot = 'bg-zinc-400';

  if (pct >= 80) {
    styles = 'border-emerald-200 bg-emerald-50 text-emerald-800';
    dot = 'bg-emerald-600';
  } else if (pct >= 60) {
    styles = 'border-amber-200 bg-amber-50 text-amber-800';
    dot = 'bg-amber-500';
  }

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded border px-2 py-0.5 text-xs font-semibold tabular-nums ${styles}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      <span>
        {pct}%{showLabel ? ' match' : ''}
      </span>
    </span>
  );
}

export function ScoreProgressBar({ score }) {
  const pct = formatScore(score);
  const barColor = pct >= 80 ? 'bg-emerald-600' : pct >= 60 ? 'bg-amber-500' : 'bg-zinc-400';

  return (
    <div className="h-1.5 w-full overflow-hidden rounded-sm border border-zinc-200 bg-zinc-100">
      <div
        className={`h-full transition-all duration-300 ${barColor}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
