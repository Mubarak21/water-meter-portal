import { Pool } from 'pg';
import { withTransaction } from '../db';
import { conflict, notFound, unprocessable } from '../errors';

export interface ReadingInput {
  recorded_at: string;
  litres_total: number;
}

export interface StoredReading {
  id: number;
  meter_id: number;
  recorded_at: Date;
  litres_total: number;
}

const FUTURE_TOLERANCE_MS = 5 * 60 * 1000;

// Returns { reading, duplicate }. duplicate is true when the same reading was already stored.
export async function addReading(
  pool: Pool,
  now: Date,
  meterId: number,
  input: ReadingInput,
): Promise<{ reading: StoredReading; duplicate: boolean }> {
  if (new Date(input.recorded_at).getTime() > now.getTime() + FUTURE_TOLERANCE_MS) {
    throw unprocessable('READING_IN_THE_FUTURE', 'The reading time is in the future.', {
      recorded_at: input.recorded_at,
    });
  }

  return withTransaction(pool, async (client) => {
    // Lock this meter's row. Two requests for the same meter now run one after the other,
    // so they cannot both pass the checks below and then both write.
    const meter = await client.query('SELECT id FROM meters WHERE id = $1 FOR UPDATE', [meterId]);
    if (meter.rowCount === 0) {
      throw notFound('METER_NOT_FOUND', `Meter ${meterId} does not exist.`);
    }

    // Same timestamp sent twice: store it once. Same value = harmless repeat, different value = conflict.
    const existing = await client.query<StoredReading>(
      `SELECT id, meter_id, recorded_at, litres_total
       FROM readings WHERE meter_id = $1 AND recorded_at = $2::timestamptz`,
      [meterId, input.recorded_at],
    );
    if (existing.rows.length > 0) {
      const stored = existing.rows[0];
      if (stored.litres_total === input.litres_total) {
        return { reading: stored, duplicate: true };
      }
      throw conflict(
        'DUPLICATE_TIMESTAMP_DIFFERENT_VALUE',
        'A reading with this timestamp already exists with a different value.',
        { stored_litres_total: stored.litres_total, received_litres_total: input.litres_total },
      );
    }

    // The counter only goes up: the new reading must fit between its neighbours in time.
    const previous = await client.query<{ recorded_at: Date; litres_total: number }>(
      `SELECT recorded_at, litres_total FROM readings
       WHERE meter_id = $1 AND recorded_at < $2::timestamptz
       ORDER BY recorded_at DESC LIMIT 1`,
      [meterId, input.recorded_at],
    );
    if (previous.rows.length > 0 && input.litres_total < previous.rows[0].litres_total) {
      throw unprocessable(
        'READING_LOWER_THAN_PREVIOUS',
        'A reading cannot be lower than the previous reading.',
        { previous: previous.rows[0], received_litres_total: input.litres_total },
      );
    }
    const next = await client.query<{ recorded_at: Date; litres_total: number }>(
      `SELECT recorded_at, litres_total FROM readings
       WHERE meter_id = $1 AND recorded_at > $2::timestamptz
       ORDER BY recorded_at ASC LIMIT 1`,
      [meterId, input.recorded_at],
    );
    if (next.rows.length > 0 && input.litres_total > next.rows[0].litres_total) {
      throw unprocessable(
        'READING_HIGHER_THAN_NEXT',
        'A reading cannot be higher than a later reading that is already stored.',
        { next: next.rows[0], received_litres_total: input.litres_total },
      );
    }

    const inserted = await client.query<StoredReading>(
      `INSERT INTO readings (meter_id, recorded_at, litres_total)
       VALUES ($1, $2::timestamptz, $3)
       ON CONFLICT (meter_id, recorded_at) DO NOTHING
       RETURNING id, meter_id, recorded_at, litres_total`,
      [meterId, input.recorded_at, input.litres_total],
    );
    return { reading: inserted.rows[0], duplicate: false };
  });
}