import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { withTransaction } from '../src/db';
import { countRows, createMeter, getJson, insertReadings, makeApp, pool, postJson, resetDb } from './helpers';

const app = makeApp();
afterAll(() => pool.end());
beforeEach(resetDb);

const url = (id: number) => `/api/meters/${id}/topups`;

// 10 litres used between the two readings, so 10 x TZS 2 = TZS 20 spent.
async function meterWithTenLitresUsed() {
  const id = await createMeter();
  await insertReadings(id, [
    ['2026-12-07T07:00:00Z', 1000],
    ['2026-12-07T08:00:00Z', 1010],
  ]);
  return id;
}

describe('POST /api/meters/:id/topups', () => {
  it('adds credit and returns the new balance', async () => {
    const id = await meterWithTenLitresUsed();

    const first = await postJson(app, url(id), { amount_tzs: 1000 });
    const second = await postJson(app, url(id), { amount_tzs: 500 });

    expect(first.status).toBe(201);
    expect(first.body.balance_tzs).toBe(980); // 1000 - 20
    expect(second.body.balance_tzs).toBe(1480); // 1500 - 20
    expect(second.body.meter.balance_tzs).toBe(1480);

    const detail = await getJson(app, `/api/meters/${id}`);
    expect(detail.body.data.balance_tzs).toBe(1480);
  });

  it('rejects amounts that are not a positive whole number, and creates no row', async () => {
    const id = await meterWithTenLitresUsed();
    for (const amount of [0, -5, 1.5, 'abc', null, undefined, 10_000_001]) {
      const { status } = await postJson(app, url(id), { amount_tzs: amount });
      expect(status, String(amount)).toBe(400);
    }
    expect(await countRows('topups')).toBe(0);
  });

  it('counts every top-up when 10 arrive at the same time', async () => {
    const id = await meterWithTenLitresUsed();

    const results = await Promise.all(Array.from({ length: 10 }, () => postJson(app, url(id), { amount_tzs: 1000 })));

    expect(results.every((r) => r.status === 201)).toBe(true);
    expect(await countRows('topups')).toBe(10);
    const detail = await getJson(app, `/api/meters/${id}`);
    expect(detail.body.data.balance_tzs).toBe(9980); // 10,000 - 20
  });

  it('returns 404 for an unknown meter and creates no row', async () => {
    const { status, body } = await postJson(app, url(999), { amount_tzs: 1000 });
    expect(status).toBe(404);
    expect(body.error.code).toBe('METER_NOT_FOUND');
    expect(await countRows('topups')).toBe(0);
  });
});

describe('withTransaction', () => {
  it('rolls back everything when the work throws', async () => {
    const id = await meterWithTenLitresUsed();

    await expect(
      withTransaction(pool, async (client) => {
        await client.query('INSERT INTO topups (meter_id, amount_tzs) VALUES ($1, 500)', [id]);
        throw new Error('something failed after the insert');
      }),
    ).rejects.toThrow('something failed');

    expect(await countRows('topups')).toBe(0);
  });
});