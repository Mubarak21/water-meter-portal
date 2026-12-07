import { Queryable } from '../db';

export interface DailyConsumption {
  date: string; // YYYY-MM-DD in the configured time zone
  litres: number;
}

// Litres used per local day, calculated entirely in SQL.
//
// 1. LAG() gives each reading the previous reading, so the difference is the litres
//    used in the hour that STARTED at the previous reading's time.
// 2. That usage is attributed to the local day on which the hour started.
// 3. generate_series() produces every day in the range, so days without data return 0.
export async function getDailyConsumption(
  db: Queryable,
  meterId: number,
  from: string,
  to: string,
  timeZone: string,
): Promise<DailyConsumption[]> {
  const { rows } = await db.query(
    `WITH deltas AS (
       SELECT LAG(r.recorded_at) OVER w AS interval_start,
              r.litres_total - LAG(r.litres_total) OVER w AS litres
       FROM readings r
       WHERE r.meter_id = $1
         AND r.recorded_at >= ($2::date)::timestamp AT TIME ZONE $4::text
       WINDOW w AS (ORDER BY r.recorded_at)
     ),
     days AS (
       SELECT d::date AS day
       FROM generate_series($2::date::timestamp, $3::date::timestamp, interval '1 day') AS d
     )
     SELECT to_char(days.day, 'YYYY-MM-DD') AS date,
            COALESCE(SUM(deltas.litres), 0) AS litres
     FROM days
     LEFT JOIN deltas ON (deltas.interval_start AT TIME ZONE $4::text)::date = days.day
     GROUP BY days.day
     ORDER BY days.day`,
    [meterId, from, to, timeZone],
  );
  return rows as DailyConsumption[];
}