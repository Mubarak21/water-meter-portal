// Dates are shown in the utility's local time zone, whatever the browser's setting is.
export const DISPLAY_TIME_ZONE = 'Africa/Dar_es_Salaam';

// Whole amounts show no decimals (10,000); amounts with cents always show two (62,400.70).
export function formatTzs(amount: number): string {
  const digits = Number.isInteger(amount) ? 0 : 2;
  const text = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(amount);
  return `TZS ${text}`;
}

export function formatLitres(litres: number): string {
  return `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format(litres)} L`;
}

export function formatDateTime(iso: string | null): string {
  if (!iso) return 'Never';
  return new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: DISPLAY_TIME_ZONE,
  }).format(new Date(iso));
}

// Today's date as YYYY-MM-DD in the display time zone ("en-CA" happens to format like that).
export function todayIso(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: DISPLAY_TIME_ZONE }).format(new Date());
}

export function shiftDate(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}