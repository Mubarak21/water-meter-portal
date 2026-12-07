import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { countRows, createMeter, insertReadings, makeApp, pool, postJson, resetDb } from './helpers';

const app = makeApp();
afterAll(() => pool.end());
beforeEach(resetDb);

const url = (id: number) => `/api/meters/${id}/readings`;

describe('POST /api/meters/:id/readings', () => {
  it('stores a higher reading and returns 201', async () => {
    const id = await createMeter();
    await insertReadings(id, [['2026-12-01T10:00:00Z', 100]]);

    const { status, body } = await postJson(app, url(id), { recorded_at: '2026-12-01T11:00:00Z', litres_total: 110 });

    expect(status).toBe(201);
    expect(body.duplicate).toBe(false);
    expect(body.data.litres_total).toBe(110);
    expect(await countRows('readings')).toBe(2);
  });

  it('accepts an equal reading (no water used)', async () => {
    const id = await createMeter();
    await insertReadings(id, [['2026-12-01T10:00:00Z', 100]]);
    const { status } = await postJson(app, url(id), { recorded_at: '2026-12-01T11:00:00Z', litres_total: 100 });
    expect(status).toBe(201);
  });

  it('rejects a reading lower than the previous one with 422 and stores nothing', async () => {
    const id = await createMeter();
    await insertReadings(id, [['2026-12-01T10:00:00Z', 100]]);

    const { status, body } = await postJson(app, url(id), { recorded_at: '2026-12-01T11:00:00Z', litres_total: 99.99 });

    expect(status).toBe(422);
    expect(body.error.code).toBe('READING_LOWER_THAN_PREVIOUS');
    expect(body.error.details.previous.litres_total).toBe(100);
    expect(await countRows('readings')).toBe(1);
  });

  it('stores a duplicate timestamp once and answers 200 when the value is the same', async () => {
    const id = await createMeter();
    const reading = { recorded_at: '2026-12-01T10:00:00Z', litres_total: 100 };

    const first = await postJson(app, url(id), reading);
    const second = await postJson(app, url(id), reading);

    expect(first.status).toBe(201);
    expect(second.status).toBe(200);
    expect(second.body.duplicate).toBe(true);
    expect(second.body.data.id).toBe(first.body.data.id);
    expect(await countRows('readings')).toBe(1);
  });

  it('answers 409 when the same timestamp arrives with a different value', async () => {
    const id = await createMeter();
    await insertReadings(id, [['2026-12-01T10:00:00Z', 100]]);

    const { status, body } = await postJson(app, url(id), { recorded_at: '2026-12-01T10:00:00Z', litres_total: 105 });

    expect(status).toBe(409);
    expect(body.error.code).toBe('DUPLICATE_TIMESTAMP_DIFFERENT_VALUE');
    expect(await countRows('readings')).toBe(1);
  });

  it('stores exactly one row when the same reading is sent 5 times at once', async () => {
    const id = await createMeter();
    const reading = { recorded_at: '2026-12-01T10:00:00Z', litres_total: 100 };

    const results = await Promise.all(Array.from({ length: 5 }, () => postJson(app, url(id), reading)));

    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect(results.filter((r) => r.status === 200)).toHaveLength(4);
    expect(await countRows('readings')).toBe(1);
  });

  it('checks a back-dated reading against both neighbours', async () => {
    const id = await createMeter();
    await insertReadings(id, [
      ['2026-12-01T10:00:00Z', 100],
      ['2026-12-01T12:00:00Z', 200],
    ]);
    const at11 = '2026-12-01T11:00:00Z';

    const tooLow = await postJson(app, url(id), { recorded_at: at11, litres_total: 50 });
    const tooHigh = await postJson(app, url(id), { recorded_at: at11, litres_total: 250 });
    const fits = await postJson(app, url(id), { recorded_at: at11, litres_total: 150 });

    expect(tooLow.body.error.code).toBe('READING_LOWER_THAN_PREVIOUS');
    expect(tooHigh.body.error.code).toBe('READING_HIGHER_THAN_NEXT');
    expect(fits.status).toBe(201);
  });

  it('rejects a reading time in the future', async () => {
    const id = await createMeter();
    const { status, body } = await postJson(app, url(id), { recorded_at: '2026-12-08T10:00:00Z', litres_total: 100 });
    expect(status).toBe(422);
    expect(body.error.code).toBe('READING_IN_THE_FUTURE');
  });

  it('rejects malformed bodies with 400', async () => {
    const id = await createMeter();
    const bad = [
      {},
      { recorded_at: 'yesterday', litres_total: 10 },
      { recorded_at: '2026-12-01T10:00:00', litres_total: 10 }, // no time zone
      { recorded_at: '2026-12-01T10:00:00Z', litres_total: -1 },
      { recorded_at: '2026-12-01T10:00:00Z', litres_total: '10' },
    ];
    for (const payload of bad) {
      const { status } = await postJson(app, url(id), payload);
      expect(status, JSON.stringify(payload)).toBe(400);
    }
    expect(await countRows('readings')).toBe(0);
  });

  it('returns 404 for an unknown meter', async () => {
    const { status, body } = await postJson(app, url(999), { recorded_at: '2026-12-01T10:00:00Z', litres_total: 1 });
    expect(status).toBe(404);
    expect(body.error.code).toBe('METER_NOT_FOUND');
  });
});