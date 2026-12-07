import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { seedDatabase } from '../src/seed/seed';
import { config, createScenarioMeter, getJson, makeApp, NOW, pool, resetDb } from './helpers';

const app = makeApp();
afterAll(() => pool.end());
beforeEach(resetDb);

describe('GET /api/alerts', () => {
  it('is empty when every meter is healthy', async () => {
    await createScenarioMeter({ serial: 'WM-1', balance: 20000 });
    const { status, body } = await getJson(app, '/api/alerts');
    expect(status).toBe(200);
    expect(body).toEqual({ data: [], total: 0 });
  });

  it('lists leaking, offline and low-balance meters with their reasons', async () => {
    await createScenarioMeter({ serial: 'WM-1', balance: 20000 });
    await createScenarioMeter({ serial: 'WM-2', balance: 20000, leakWhen: () => true });
    await createScenarioMeter({ serial: 'WM-3', balance: 20000, silentHours: 30 });
    await createScenarioMeter({ serial: 'WM-4', balance: 100 });

    const { body } = await getJson(app, '/api/alerts');

    expect(body.total).toBe(3);
    expect(body.data.map((m: { serial_number: string; reasons: string[] }) => [m.serial_number, m.reasons])).toEqual([
      ['WM-2', ['leak']],
      ['WM-3', ['offline']],
      ['WM-4', ['low_balance']],
    ]);
  });
});

describe('the seed script', () => {
  it('creates exactly the four scenarios the assignment asks for', async () => {
    const result = await seedDatabase(pool, config, { now: NOW });
    expect(result.meters).toBeGreaterThanOrEqual(20);

    const alerts = (await getJson(app, '/api/alerts')).body;
    expect(alerts.data.map((m: { serial_number: string; status: string }) => [m.serial_number, m.status])).toEqual([
      ['WM-0003', 'leak'],
      ['WM-0007', 'offline'],
      ['WM-0011', 'leak'],
      ['WM-0015', 'low_balance'],
    ]);

    const lowBalance = alerts.data.find((m: { serial_number: string }) => m.serial_number === 'WM-0015');
    expect(lowBalance.balance_tzs).toBeLessThan(5000);

    const everything = (await getJson(app, '/api/meters?pageSize=100')).body;
    expect(everything.data.filter((m: { status: string }) => m.status === 'ok')).toHaveLength(everything.total - 4);
  });

  it('gives every meter 14 days of hourly readings (the offline meter stops early)', async () => {
    await seedDatabase(pool, config, { now: NOW });
    const { rows } = await pool.query(
      `SELECT m.serial_number, COUNT(r.id) AS readings
       FROM meters m JOIN readings r ON r.meter_id = m.id GROUP BY m.serial_number`,
    );
    for (const row of rows) {
      expect(row.readings, row.serial_number).toBe(row.serial_number === 'WM-0007' ? 306 : 336);
    }
  });
});