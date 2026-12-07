import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createMeter, getJson, insertReadings, makeApp, pool, resetDb } from './helpers';

const app = makeApp();
afterAll(() => pool.end());
beforeEach(resetDb);

// Time zone is Africa/Dar_es_Salaam, UTC+3, so local midnight is 21:00 UTC the day before.
const readings: Array<[string, number]> = [
  ['2026-12-01T20:00:00Z', 100], // 23:00 local, 1 Dec
  ['2026-12-01T21:00:00Z', 110], // 00:00 local, 2 Dec: 10 litres used during 23:00 to 00:00 -> belongs to 1 Dec
  ['2026-12-01T22:00:00Z', 125], // 15 litres used during 00:00 to 01:00 -> belongs to 2 Dec
  ['2026-12-02T09:00:00Z', 140], // 15 litres over a gap that started 01:00 -> belongs to 2 Dec
  ['2026-12-03T21:00:00Z', 150], // 10 litres over a gap that started 12:00 on 2 Dec -> belongs to 2 Dec
];

describe('GET /api/meters/:id/consumption', () => {
  it('sums the hourly differences into the local day each hour started on', async () => {
    const id = await createMeter();
    await insertReadings(id, readings);

    const { status, body } = await getJson(app, `/api/meters/${id}/consumption?from=2026-12-01&to=2026-12-04`);

    expect(status).toBe(200);
    expect(body.data).toEqual([
      { date: '2026-12-01', litres: 10 },
      { date: '2026-12-02', litres: 40 },
      { date: '2026-12-03', litres: 0 },
      { date: '2026-12-04', litres: 0 },
    ]);
  });

  it('returns 0 for days without readings, so the chart has no gaps', async () => {
    const id = await createMeter();
    await insertReadings(id, readings);

    const { body } = await getJson(app, `/api/meters/${id}/consumption?from=2026-12-10&to=2026-12-12`);

    expect(body.data.map((day: { litres: number }) => day.litres)).toEqual([0, 0, 0]);
  });

  it('does not count the first reading in the range as usage from zero', async () => {
    const id = await createMeter();
    await insertReadings(id, readings);

    const { body } = await getJson(app, `/api/meters/${id}/consumption?from=2026-12-02&to=2026-12-04`);

    expect(body.data).toEqual([
      { date: '2026-12-02', litres: 40 },
      { date: '2026-12-03', litres: 0 },
      { date: '2026-12-04', litres: 0 },
    ]);
  });

  it('rejects a range where from is after to', async () => {
    const id = await createMeter();
    const { status, body } = await getJson(app, `/api/meters/${id}/consumption?from=2026-12-07&to=2026-12-01`);
    expect(status).toBe(400);
    expect(body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects missing dates, impossible dates and ranges over 92 days', async () => {
    const id = await createMeter();
    for (const query of ['', '?from=2026-12-01', '?from=2026-02-30&to=2026-03-01', '?from=2026-01-01&to=2026-12-31']) {
      const { status } = await getJson(app, `/api/meters/${id}/consumption${query}`);
      expect(status, query).toBe(400);
    }
  });

  it('returns 404 for a meter that does not exist', async () => {
    const { status, body } = await getJson(app, '/api/meters/999/consumption?from=2026-12-01&to=2026-12-02');
    expect(status).toBe(404);
    expect(body.error.code).toBe('METER_NOT_FOUND');
  });
});