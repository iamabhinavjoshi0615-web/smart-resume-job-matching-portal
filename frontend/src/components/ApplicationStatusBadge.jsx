import { Check, Clock, X } from 'lucide-react';

const STATUS_STYLES = {
  APPLIED: {
    label: 'Applied',
    classes: 'border-sky-200 bg-sky-50 text-sky-800',
    Icon: Clock,
  },
  SHORTLISTED: {
    label: 'Shortlisted',
    classes: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    Icon: Check,
  },
  REJECTED: {
    label: 'Rejected',
    classes: 'border-rose-200 bg-rose-50 text-rose-800',
    Icon: X,
  },
};

export default function ApplicationStatusBadge({ status, showPrefix = false }) {
  const config = STATUS_STYLES[status] || STATUS_STYLES.APPLIED;
  const { Icon } = config;
  const text = showPrefix && status !== 'APPLIED' ? `Applied · ${config.label}` : config.label;

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-medium ${config.classes}`}
    >
      <Icon className="h-3 w-3" />
      <span>{text}</span>
    </span>
  );
}
