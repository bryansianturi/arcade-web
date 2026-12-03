import type { ScoreRules } from './manifest';

/** 1234 → "1,234"; times → "m:ss" or "h:mm:ss"; milliseconds → "231 ms". */
export function formatScore(value: number, format: ScoreRules['format']): string {
  const whole = Math.round(value);
  if (format === 'ms') return `${whole.toLocaleString('en-US')} ms`;
  if (format === 'points') return Math.trunc(value).toLocaleString('en-US');
  const two = (n: number) => String(n).padStart(2, '0');
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor((whole % 3600) / 60);
  const seconds = two(whole % 60);
  return hours ? `${hours}:${two(minutes)}:${seconds}` : `${minutes}:${seconds}`;
}

/** "Dec 1, 2026" for a date or timestamp; empty if it isn't one. */
export function formatDate(iso: string): string {
  // A bare date is a local day, not midnight in London.
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso}T00:00:00` : iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}
