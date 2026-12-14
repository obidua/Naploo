import { format, formatDistance, parseISO, isValid } from 'date-fns';

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

// PostgreSQL timestamps include a space, microseconds and sometimes a +00 offset.
// Native Date parsing differs across Hermes/JSC; normalize before parsing them.
export function parseAppDate(value: string | Date): Date {
  if (value instanceof Date) return value;
  if (typeof value !== 'string' || !value.trim()) return new Date(NaN);
  const normalized = value.trim().replace(' ', 'T');
  return parseISO(normalized.includes('T') ? normalized.replace(/([+-]\d{2})$/, '$1:00') : normalized);
}

export function formatDate(date: string | Date): string {
  const d = parseAppDate(date);
  return isValid(d) ? format(d, 'dd MMM yyyy') : '—';
}

export function formatTime(date: string | Date): string {
  const d = parseAppDate(date);
  return isValid(d) ? format(d, 'hh:mm a') : '—';
}

export function formatDateTime(date: string | Date): string {
  const d = parseAppDate(date);
  return isValid(d) ? format(d, 'dd MMM yyyy, hh:mm a') : '—';
}

export function formatRelative(date: string | Date): string {
  const d = parseAppDate(date);
  return isValid(d) ? formatDistance(d, new Date(), { addSuffix: true }) : '—';
}

export function getInitials(name: string): string {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

export function pluralize(count: number, singular: string, plural?: string): string {
  return count === 1 ? singular : plural || `${singular}s`;
}

export function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength - 3) + '...';
}
