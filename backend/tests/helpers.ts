import { buildApp } from '../src/app';
import { loadConfig } from '../src/config';
import { createPool } from '../src/db';
import { testDatabaseUrl } from './testDb';

// A fixed "now" keeps every test independent of the real clock. 09:30 UTC is 12:30 in Dar es Salaam.
export const NOW = new Date('2026-12-07T09:30:00Z');
const HOUR_MS = 3_600_000;

export const config = loadConfig({ DATABASE_URL: testDatabaseUrl() });
export const pool = createPool(config.DATABASE_URL);

export const makeApp = (now: Date = NOW) => buildApp({ pool, config, now: () => now });

export async function resetDb() {
  await pool.query('TRUNCATE readings, topups, meters, customers RESTART IDENTITY CASCADE');
}

export async function createMeter(serial = 'WM-T001', customerName = 'Test Customer'): Promise<number> {
  const customer = await pool.query('INSERT INTO customers (name) VALUES ($1) RETURNING id', [customerName]);
  const meter = await pool.query(
    'INSERT INTO meters (serial_number, customer_id, installed_at) VALUES ($1, $2, $3) RETURNING id',
    [serial, customer.rows[0].id, '2026-01-01T00:00:00Z'],
  );
  return meter.rows[0].id;
}

export type ReadingRow = [isoTime: string, litres: number];

export async function insertReadings(meterId: number, rows: ReadingRow[]) {
  await pool.query(
    `INSERT INTO readings (meter_id, recorded_at, litres_total)
     SELECT $1, t, l FROM unnest($2::timestamptz[], $3::numeric[]) AS x(t, l)`,
    [meterId, rows.map((row) => row[0]), rows.map((row) => row[1])],
  );
}

export async function insertTopup(meterId: number, amount: number, createdAt = '2026-11-01T00:00:00Z') {
  await pool.query('INSERT INTO topups (meter_id, amount_tzs, created_at) VALUES ($1, $2, $3)', [
    meterId,
    amount,
    createdAt,
  ]);
}

export async function countRows(table: 'readings' | 'topups'): Promise<number> {
  const { rows } = await pool.query(`SELECT COUNT(*) AS count FROM ${table}`);
  return rows[0].count;
}

// Hour of the day in Dar es Salaam (UTC+3, no daylight saving).
export const localHour = (date: Date) => (date.getUTCHours() + 3) % 24;

// Builds hourly cumulative readings. usage(hourStart) is the litres used in the hour starting then.
export function hourlyReadings(
  startMs: number,
  count: number,
  usage: (hourStart: Date) => number,
  startLitres = 1000,
): ReadingRow[] {
  const rows: ReadingRow[] = [];
  let total = startLitres;
  for (let i = 0; i < count; i++) {
    if (i > 0) total = Math.round((total + usage(new Date(startMs + (i - 1) * HOUR_MS))) * 100) / 100;
    rows.push([new Date(startMs + i * HOUR_MS).toISOString(), total]);
  }
  return rows;
}

interface ScenarioOptions {
  serial: string;
  balance: number; // the balance the meter should end up with
  leakWhen?: (hourStart: Date) => boolean; // when does it leak at night? (default: never)
  silentHours?: number; // how many hours ago the last reading was (default 0)
}

// Creates a meter with 4 days of hourly readings, and top-ups chosen to give an exact balance.
export async function createScenarioMeter(options: ScenarioOptions): Promise<number> {
  const meterId = await createMeter(options.serial, `Customer ${options.serial}`);
  const endMs = Math.floor(NOW.getTime() / HOUR_MS) * HOUR_MS - (options.silentHours ?? 0) * HOUR_MS;
  const count = 97;
  const rows = hourlyReadings(endMs - (count - 1) * HOUR_MS, count, (hourStart) => {
    const isNight = localHour(hourStart) <= 5;
    if (isNight) return options.leakWhen?.(hourStart) ? 3 : 0;
    return 10;
  });
  await insertReadings(meterId, rows);
  const litresUsed = rows[rows.length - 1][1] - rows[0][1];
  await insertTopup(meterId, Math.ceil(litresUsed * config.PRICE_PER_LITRE_TZS) + options.balance);
  return meterId;
}

export async function getJson(app: ReturnType<typeof makeApp>, url: string) {
  const response = await app.inject({ method: 'GET', url });
  return { status: response.statusCode, body: response.json() };
}

export async function postJson(app: ReturnType<typeof makeApp>, url: string, payload: unknown) {
  const response = await app.inject({ method: 'POST', url, payload: payload as object });
  return { status: response.statusCode, body: response.json() };
}