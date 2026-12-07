import { Pool } from 'pg';
import { Config } from '../config';
import { withTransaction } from '../db';
import {
  CUSTOMER_NAMES,
  LOW_BALANCE_TARGET_TZS,
  OFFLINE_METER_LAST_READING_HOURS_AGO,
  SCENARIOS,
} from './data';
import { createRandom } from './random';
import { planTopups, requiredTopupTotal } from './topups';
import { HOUR_MS, isInNightWindow, leakUsage, normalUsage, round2 } from './usage';

const DAYS = 14;
const READINGS_PER_METER = DAYS * 24; // one reading per hour

export interface SeedOptions {
  now?: Date;
  seed?: number;
}

export interface SeedResult {
  meters: number;
  readings: number;
  topups: number;
}

export async function seedDatabase(
  pool: Pool,
  config: Config,
  options: SeedOptions = {},
): Promise<SeedResult> {
  const now = options.now ?? new Date();
  const random = createRandom(options.seed ?? 20261207);

  // The newest reading is at the current full hour; the oldest is 14 days earlier.
  const lastHourMs = Math.floor(now.getTime() / HOUR_MS) * HOUR_MS;
  const firstHourMs = lastHourMs - (READINGS_PER_METER - 1) * HOUR_MS;

  // Ask the database which nights count as "the last 3 nights" (see migration 005).
  const nights = await pool.query<{ night_start: Date }>(
    'SELECT n AS night_start FROM last_night_windows($1::timestamptz, $2::text) AS n',
    [now, config.APP_TIMEZONE],
  );
  const nightStartsMs = nights.rows.map((row) => row.night_start.getTime());

  const hourFormat = new Intl.DateTimeFormat('en-GB', {
    timeZone: config.APP_TIMEZONE,
    hour: '2-digit',
    hourCycle: 'h23',
  });
  const localHour = (ms: number) => Number(hourFormat.format(ms));

  let readingCount = 0;
  let topupCount = 0;

  await withTransaction(pool, async (client) => {
    await client.query('TRUNCATE readings, topups, meters, customers RESTART IDENTITY CASCADE');

    for (let index = 0; index < CUSTOMER_NAMES.length; index++) {
      const serial = `WM-${String(index + 1).padStart(4, '0')}`;
      const isLeaking = (SCENARIOS.leaking as readonly string[]).includes(serial);
      const isOffline = serial === SCENARIOS.offline;
      const isLowBalance = serial === SCENARIOS.lowBalance;

      const customer = await client.query<{ id: number }>(
        'INSERT INTO customers (name, phone) VALUES ($1, $2) RETURNING id',
        [CUSTOMER_NAMES[index], `+2557${random.int(10000000, 99999999)}`],
      );
      const installedAt = new Date(firstHourMs - random.int(30, 400) * 24 * HOUR_MS);
      const meter = await client.query<{ id: number }>(
        'INSERT INTO meters (serial_number, customer_id, installed_at) VALUES ($1, $2, $3) RETURNING id',
        [serial, customer.rows[0].id, installedAt],
      );
      const meterId = meter.rows[0].id;

      // Build the cumulative readings hour by hour. The first reading is NOT zero:
      // it is whatever the meter had already counted when we started recording.
      const household = random.between(0.6, 1.6);
      let total = round2(random.between(1000, 50000));
      const times: string[] = [];
      const litres: number[] = [];
      for (let i = 0; i < READINGS_PER_METER; i++) {
        const readingMs = firstHourMs + i * HOUR_MS;
        if (isOffline && readingMs > lastHourMs - OFFLINE_METER_LAST_READING_HOURS_AGO * HOUR_MS) {
          break; // the offline meter goes silent
        }
        if (i > 0) {
          const intervalStartMs = readingMs - HOUR_MS; // water used during the hour before this reading
          const used =
            isLeaking && isInNightWindow(intervalStartMs, nightStartsMs)
              ? leakUsage(random.next())
              : normalUsage(localHour(intervalStartMs), household, random.between(0.7, 1.3));
          total = round2(total + used);
        }
        times.push(new Date(readingMs).toISOString());
        litres.push(total);
      }

      await client.query(
        `INSERT INTO readings (meter_id, recorded_at, litres_total)
         SELECT $1, t, l FROM unnest($2::timestamptz[], $3::numeric[]) AS x(t, l)`,
        [meterId, times, litres],
      );
      readingCount += times.length;

      // Choose a target balance, then create top-ups that add up to exactly that.
      const targetBalance = isLowBalance
        ? LOW_BALANCE_TARGET_TZS
        : Math.round(random.between(200, 800)) * 100; // 20,000 to 80,000 TZS
      const litresUsed = litres[litres.length - 1] - litres[0];
      const topups = planTopups(
        random,
        requiredTopupTotal(litresUsed, config.PRICE_PER_LITRE_TZS, targetBalance),
        new Date(times[0]).getTime(),
        new Date(times[times.length - 1]).getTime(),
      );
      await client.query(
        `INSERT INTO topups (meter_id, amount_tzs, created_at)
         SELECT $1, a, c FROM unnest($2::numeric[], $3::timestamptz[]) AS x(a, c)`,
        [meterId, topups.map((t) => t.amountTzs), topups.map((t) => t.createdAt.toISOString())],
      );
      topupCount += topups.length;
    }
  });

  return { meters: CUSTOMER_NAMES.length, readings: readingCount, topups: topupCount };
}