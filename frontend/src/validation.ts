export const MAX_TOPUP_TZS = 10_000_000;

// Returns an error message, or null when the text is a valid top-up amount.
export function validateTopUp(text: string): string | null {
  const value = text.trim().replace(/,/g, '');
  if (value === '') return 'Enter an amount.';
  if (!/^\d+$/.test(value)) return 'Enter a whole number of shillings, for example 10000.';
  const amount = Number(value);
  if (amount <= 0) return 'The amount must be above 0.';
  if (amount > MAX_TOPUP_TZS) return `The amount cannot be more than TZS ${MAX_TOPUP_TZS.toLocaleString('en-US')}.`;
  return null;
}

export const MAX_RANGE_DAYS = 92;

// Returns an error message, or null when the date range can be sent to the API.
export function validateRange(from: string, to: string): string | null {
  if (!from || !to) return 'Choose both dates.';
  if (from > to) return 'The start date must not be after the end date.';
  const days = (Date.parse(to) - Date.parse(from)) / 86_400_000 + 1;
  if (days > MAX_RANGE_DAYS) return `Choose at most ${MAX_RANGE_DAYS} days.`;
  return null;
}