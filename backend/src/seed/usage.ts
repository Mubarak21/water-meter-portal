export const HOUR_MS = 3_600_000;

// Litres a normal household uses in each local hour of the day (index = local hour).
// Hours 0 to 5 are zero: nobody uses water at night, so a meter that does is leaking.
const HOURLY_PROFILE = [
  0, 0, 0, 0, 0, 0, // 00:00 - 05:59
  18, 35, 28, 15, // morning peak
  8, 8, 12, 10, // midday
  6, 6, 8, 14, // afternoon
  30, 38, 30, 18, // evening peak
  8, 2, // late evening
];

export const round2 = (value: number): number => Math.round(value * 100) / 100;

// household: how big this household is (about 0.6 to 1.6). jitter: random 0.7 to 1.3.
export function normalUsage(localHour: number, household: number, jitter: number): number {
  return round2(HOURLY_PROFILE[localHour] * household * jitter);
}

// A leak shows up as 2 to 6 litres every hour, all night long.
export function leakUsage(jitter01: number): number {
  return round2(2 + jitter01 * 4);
}

// Is the hour that STARTS at intervalStartMs inside one of the night windows?
// A night window starts at local midnight and covers the hours that start at 00:00 to 05:00.
export function isInNightWindow(intervalStartMs: number, nightStartsMs: number[]): boolean {
  return nightStartsMs.some(
    (nightStart) => intervalStartMs >= nightStart && intervalStartMs <= nightStart + 5 * HOUR_MS,
  );
}