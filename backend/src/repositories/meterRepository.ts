import { Config } from '../config';
import { Queryable } from '../db';

export type MeterStatus = 'ok' | 'low_balance' | 'offline' | 'leak';
export type AlertReason = 'leak' | 'offline' | 'low_balance';

export interface MeterRow {
  id: number;
  serial_number: string;
  installed_at: Date;
  customer_id: number;
  customer_name: string;
  customer_phone: string | null;
  first_reading_at: Date | null;
  last_reading_at: Date | null;
  last_litres: number | null;
  balance_tzs: number;
  status: MeterStatus;
  reasons: AlertReason[];
}

// The ONE query that knows how to compute a meter's balance and status.
// The list, the detail page, the alerts and the top-up response all reuse it.
//
// Parameters: $1 price per litre, $2 "now", $3 offline after (hours), $4 time zone,
// $5 low-balance threshold. Callers add their own parameters from $6 upwards.
const METER_STATUS_CTES = `
  meter_state AS (
    SELECT m.id, m.serial_number, m.installed_at,
           c.id AS customer_id, c.name AS customer_name, c.phone AS customer_phone,
           fr.recorded_at AS first_reading_at,
           lr.recorded_at AS last_reading_at,
           lr.litres_total AS last_litres,
           -- balance = total top-ups - litres used since the FIRST reading * price
           COALESCE(tp.total, 0) - COALESCE(lr.litres_total - fr.litres_total, 0) * $1::numeric AS balance_tzs,
           (lr.recorded_at IS NULL
             OR lr.recorded_at < $2::timestamptz - $3::numeric * interval '1 hour') AS is_offline,
           COALESCE(lk.is_leak, false) AS is_leak
    FROM meters m
    JOIN customers c ON c.id = m.customer_id
    LEFT JOIN LATERAL (
      SELECT recorded_at, litres_total FROM readings
      WHERE meter_id = m.id ORDER BY recorded_at DESC LIMIT 1
    ) lr ON true
    LEFT JOIN LATERAL (
      SELECT recorded_at, litres_total FROM readings
      WHERE meter_id = m.id ORDER BY recorded_at ASC LIMIT 1
    ) fr ON true
    LEFT JOIN LATERAL (
      SELECT SUM(amount_tzs) AS total FROM topups WHERE meter_id = m.id
    ) tp ON true
    LEFT JOIN LATERAL (
      -- Leak: on each of the last 3 completed nights, water flowed in all 5 hourly
      -- intervals between the readings at 00:00, 01:00, 02:00, 03:00, 04:00 and 05:00.
      SELECT COUNT(*) = 3 AS is_leak
      FROM last_night_windows($2::timestamptz, $4::text) AS n(night_start)
      JOIN LATERAL (
        SELECT COUNT(*) FILTER (WHERE d.delta > 0) AS flowing_hours
        FROM (
          SELECT r.litres_total - LAG(r.litres_total) OVER (ORDER BY r.recorded_at) AS delta
          FROM readings r
          WHERE r.meter_id = m.id
            AND r.recorded_at BETWEEN n.night_start AND n.night_start + interval '5 hours'
        ) d
      ) f ON f.flowing_hours = 5
    ) lk ON true
  ),
  meter_status AS (
    SELECT s.*,
           -- One status per meter. Precedence: offline, then leak, then low balance.
           CASE WHEN s.is_offline THEN 'offline'
                WHEN s.is_leak THEN 'leak'
                WHEN s.balance_tzs < $5::numeric THEN 'low_balance'
                ELSE 'ok' END AS status,
           -- Every reason that applies, for the alerts list.
           array_remove(ARRAY[
             CASE WHEN s.is_leak THEN 'leak' END,
             CASE WHEN s.is_offline THEN 'offline' END,
             CASE WHEN s.balance_tzs < $5::numeric THEN 'low_balance' END
           ], NULL) AS reasons
    FROM meter_state s
  )`;

function baseParams(config: Config, now: Date) {
  return [
    config.PRICE_PER_LITRE_TZS,
    now,
    config.OFFLINE_AFTER_HOURS,
    config.APP_TIMEZONE,
    config.LOW_BALANCE_THRESHOLD_TZS,
  ];
}

// The user's search text may contain % or _, which are wildcards in LIKE. Escape them.
function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

export interface ListFilters {
  search?: string;
  status?: MeterStatus;
  page: number;
  pageSize: number;
}

export async function listMeters(db: Queryable, config: Config, now: Date, filters: ListFilters) {
  const pattern = filters.search ? `%${escapeLike(filters.search)}%` : null;
  const { rows } = await db.query(
    `WITH ${METER_STATUS_CTES},
     filtered AS (
       SELECT * FROM meter_status
       WHERE ($6::text IS NULL OR serial_number ILIKE $6 OR customer_name ILIKE $6)
         AND ($7::text IS NULL OR status = $7)
     )
     -- The count is a separate subquery, so it is still returned when the page is empty.
     SELECT c.total, p.*
     FROM (SELECT COUNT(*) AS total FROM filtered) c
     LEFT JOIN LATERAL (
       SELECT * FROM filtered ORDER BY serial_number LIMIT $8 OFFSET $9
     ) p ON true`,
    [
      ...baseParams(config, now),
      pattern,
      filters.status ?? null,
      filters.pageSize,
      (filters.page - 1) * filters.pageSize,
    ],
  );
  return {
    total: rows[0].total as number,
    meters: rows.filter((row) => row.id !== null) as MeterRow[],
  };
}

export async function getMeter(
  db: Queryable,
  config: Config,
  now: Date,
  id: number,
): Promise<MeterRow | null> {
  const { rows } = await db.query(
    `WITH ${METER_STATUS_CTES} SELECT * FROM meter_status WHERE id = $6`,
    [...baseParams(config, now), id],
  );
  return (rows[0] as MeterRow | undefined) ?? null;
}

export async function listAlerts(db: Queryable, config: Config, now: Date): Promise<MeterRow[]> {
  const { rows } = await db.query(
    `WITH ${METER_STATUS_CTES}
     SELECT * FROM meter_status WHERE cardinality(reasons) > 0 ORDER BY serial_number`,
    baseParams(config, now),
  );
  return rows as MeterRow[];
}

// Shape sent to the browser: customer nested, snake_case names kept consistent.
export function toMeterDto(row: MeterRow) {
  return {
    id: row.id,
    serial_number: row.serial_number,
    customer: { id: row.customer_id, name: row.customer_name, phone: row.customer_phone },
    installed_at: row.installed_at,
    first_reading_at: row.first_reading_at,
    last_reading_at: row.last_reading_at,
    last_reading_litres: row.last_litres,
    balance_tzs: row.balance_tzs,
    status: row.status,
    reasons: row.reasons,
  };
}

export async function meterExists(db: Queryable, id: number): Promise<boolean> {
  const { rowCount } = await db.query('SELECT 1 FROM meters WHERE id = $1', [id]);
  return (rowCount ?? 0) > 0;
}