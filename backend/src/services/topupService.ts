import { Pool } from 'pg';
import { Config } from '../config';
import { withTransaction } from '../db';
import { notFound } from '../errors';
import { getMeter } from '../repositories/meterRepository';

export async function addTopup(
  pool: Pool,
  config: Config,
  now: Date,
  meterId: number,
  amountTzs: number,
) {
  return withTransaction(pool, async (client) => {
    // Lock the meter so concurrent top-ups are applied one at a time.
    const locked = await client.query('SELECT id FROM meters WHERE id = $1 FOR UPDATE', [meterId]);
    if (locked.rowCount === 0) {
      throw notFound('METER_NOT_FOUND', `Meter ${meterId} does not exist.`);
    }

    const inserted = await client.query(
      `INSERT INTO topups (meter_id, amount_tzs) VALUES ($1, $2)
       RETURNING id, meter_id, amount_tzs, created_at`,
      [meterId, amountTzs],
    );

    // Read the balance in the same transaction, so it includes the top-up we just made.
    const meter = await getMeter(client, config, now, meterId);
    return { topup: inserted.rows[0], meter: meter! };
  });
}