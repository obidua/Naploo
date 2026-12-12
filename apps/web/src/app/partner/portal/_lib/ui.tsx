import type { ReactNode } from 'react';

/** "checked_in" -> "Checked in" */
export function statusLabel(status: string | null | undefined): string {
  if (!status) return '';
  const t = status.replace(/_/g, ' ').trim();
  return t.charAt(0).toUpperCase() + t.slice(1).toLowerCase();
}

const TONES: Record<string, { bg: string; fg: string }> = {
  good: { bg: '#e3f1e8', fg: '#0b5d3b' },
  warn: { bg: '#fbf0d8', fg: '#8a5a00' },
  bad: { bg: '#fbe6e3', fg: '#a3302a' },
  info: { bg: '#e6eef7', fg: '#244e7a' },
  neutral: { bg: '#efebe0', fg: '#4a554d' },
};

export function statusTone(status: string | null | undefined): keyof typeof TONES {
  switch ((status || '').toLowerCase()) {
    case 'confirmed': case 'approved': case 'active': case 'available': case 'paid': case 'completed': case 'clean': return 'good';
    case 'checked_in': case 'occupied': case 'in_progress': return 'info';
    case 'pending': case 'pending_payment': case 'cleaning': case 'maintenance': case 'draft': return 'warn';
    case 'cancelled': case 'rejected': case 'no_show': case 'failed': case 'blocked': return 'bad';
    default: return 'neutral';
  }
}

/** Small readable status chip used across the partner workspace. */
export function StatusPill({ status, label }: { status: string | null | undefined; label?: ReactNode }) {
  const tone = TONES[statusTone(status)];
  return (
    <span
      style={{ background: tone.bg, color: tone.fg }}
      className="inline-flex items-center rounded-full px-2.5 py-1 text-[13px] font-bold leading-none whitespace-nowrap"
    >
      {label ?? statusLabel(status)}
    </span>
  );
}

/** Page title block: serif heading, optional supporting line and right-side actions. */
export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
      <div className="min-w-0">
        <h1 className="text-[28px] leading-tight">{title}</h1>
        {subtitle && <p className="text-[15px] text-[color:var(--pp-muted)] mt-1">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}
