import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import {
  createMeter,
  createScenarioMeter,
  getJson,
  insertReadings,
  insertTopup,
  makeApp,
  pool,
  resetDb,
} from './helpers';

const app = makeApp();
afterAll(() => pool.end());
beforeEach(resetDb);

const statusOf = async (id: number) => (await getJson(app, `/api/meters/${id}`)).body.data;

describe('balance', () => {
  it('is total top-ups minus litres used since the FIRST reading, times TZS 2', async () => {
    const id = await createMeter();
    // The meter already showed 5,000 L at the first reading: only the 100 L after it are billed.
    await insertReadings(id, [
      ['2026-12-07T07:00:00Z', 5000],
      ['2026-12-07T08:00:00Z', 5100],
    ]);
    await insertTopup(id, 1000);
    await insertTopup(id, 500);

    expect((await statusOf(id)).balance_tzs).toBe(1300); // 1500 - 100 * 2
  });

  it('is just the top-ups when there are no readings yet', async () => {
    const id = await createMeter();
    await insertTopup(id, 7000);
    expect((await statusOf(id)).balance_tzs).toBe(7000);
  });
});

describe('status rules', () => {
  it('a normal meter is ok', async () => {
    const id = await createScenarioMeter({ serial: 'WM-A', balance: 20000 });
    const meter = await statusOf(id);
    expect(meter.status).toBe('ok');
    expect(meter.reasons).toEqual([]);
  });

  it('TZS 5,000 exactly is ok; TZS 4,999 is low balance', async () => {
    const exact = await createScenarioMeter({ serial: 'WM-B', balance: 5000 });
    const below = await createScenarioMeter({ serial: 'WM-C', balance: 4999 });
    expect((await statusOf(exact)).status).toBe('ok');
    expect((await statusOf(below)).status).toBe('low_balance');
  });

  it('water used every night hour on all 3 last nights is a leak', async () => {
    const id = await createScenarioMeter({ serial: 'WM-D', balance: 20000, leakWhen: () => true });
    const meter = await statusOf(id);
    expect(meter.status).toBe('leak');
    expect(meter.reasons).toEqual(['leak']);
  });

  it('a leak on only 2 of the 3 nights is not flagged', async () => {
    // The earliest of the three nights starts at 2026-12-04T21:00Z. Leak only after that.
    const id = await createScenarioMeter({
      serial: 'WM-E',
      balance: 20000,
      leakWhen: (hourStart) => hourStart.getTime() >= Date.parse('2026-12-05T00:00:00Z'),
    });
    expect((await statusOf(id)).status).toBe('ok');
  });

  it('no reading for more than 24 hours is offline', async () => {
    const id = await createScenarioMeter({ serial: 'WM-F', balance: 20000, silentHours: 30 });
    const meter = await statusOf(id);
    expect(meter.status).toBe('offline');
    expect(meter.reasons).toEqual(['offline']);
  });

  it('a meter with no readings at all is offline', async () => {
    const id = await createMeter('WM-G');
    await insertTopup(id, 20000);
    expect((await statusOf(id)).status).toBe('offline');
  });

  it('a leak beats low balance, and both reasons are listed', async () => {
    const id = await createScenarioMeter({ serial: 'WM-H', balance: 100, leakWhen: () => true });
    const meter = await statusOf(id);
    expect(meter.status).toBe('leak');
    expect(meter.reasons).toEqual(['leak', 'low_balance']);
  });

  it('offline beats low balance, and both reasons are listed', async () => {
    const id = await createScenarioMeter({ serial: 'WM-I', balance: 100, silentHours: 30 });
    const meter = await statusOf(id);
    expect(meter.status).toBe('offline');
    expect(meter.reasons).toEqual(['offline', 'low_balance']);
  });
});

describe('GET /api/meters', () => {
  async function seedFive() {
    await createScenarioMeter({ serial: 'WM-0001', balance: 20000 });
    await createScenarioMeter({ serial: 'WM-0002', balance: 20000 });
    await createScenarioMeter({ serial: 'WM-0003', balance: 20000, leakWhen: () => true });
    await createScenarioMeter({ serial: 'WM-0004', balance: 100 });
    await createScenarioMeter({ serial: 'WM-0005', balance: 20000, silentHours: 30 });
  }

  it('paginates and reports the total', async () => {
    await seedFive();
    const page1 = (await getJson(app, '/api/meters?pageSize=2&page=1')).body;
    const page3 = (await getJson(app, '/api/meters?pageSize=2&page=3')).body;
    const page9 = (await getJson(app, '/api/meters?pageSize=2&page=9')).body;

    expect(page1.total).toBe(5);
    expect(page1.totalPages).toBe(3);
    expect(page1.data.map((m: { serial_number: string }) => m.serial_number)).toEqual(['WM-0001', 'WM-0002']);
    expect(page3.data.map((m: { serial_number: string }) => m.serial_number)).toEqual(['WM-0005']);
    expect(page9.data).toEqual([]);
    expect(page9.total).toBe(5); // the total is still correct on an empty page
  });

  it('filters by status, with the right total', async () => {
    await seedFive();
    const leak = (await getJson(app, '/api/meters?status=leak')).body;
    const low = (await getJson(app, '/api/meters?status=low_balance')).body;
    const offline = (await getJson(app, '/api/meters?status=offline')).body;
    const ok = (await getJson(app, '/api/meters?status=ok')).body;

    expect(leak.data.map((m: { serial_number: string }) => m.serial_number)).toEqual(['WM-0003']);
    expect(low.data.map((m: { serial_number: string }) => m.serial_number)).toEqual(['WM-0004']);
    expect(offline.data.map((m: { serial_number: string }) => m.serial_number)).toEqual(['WM-0005']);
    expect(ok.total).toBe(2);
  });

  it('searches by serial number or customer name, ignoring case', async () => {
    await seedFive();
    const bySerial = (await getJson(app, '/api/meters?search=wm-0003')).body;
    const byName = (await getJson(app, '/api/meters?search=customer wm-0004')).body;
    expect(bySerial.data.map((m: { serial_number: string }) => m.serial_number)).toEqual(['WM-0003']);
    expect(byName.data.map((m: { serial_number: string }) => m.serial_number)).toEqual(['WM-0004']);
  });

  it('treats % and _ in the search as plain characters', async () => {
    await seedFive();
    expect((await getJson(app, '/api/meters?search=%25')).body.total).toBe(0);
    expect((await getJson(app, '/api/meters?search=WM_0001')).body.total).toBe(0);
  });

  it('rejects invalid query values with 400', async () => {
    for (const query of ['status=broken', 'page=0', 'pageSize=500', 'page=abc']) {
      expect((await getJson(app, `/api/meters?${query}`)).status, query).toBe(400);
    }
  });
});

describe('GET /api/meters/:id', () => {
  it('returns 404 for an unknown meter and 400 for a bad id', async () => {
    expect((await getJson(app, '/api/meters/999')).status).toBe(404);
    const bad = await getJson(app, '/api/meters/abc');
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe('VALIDATION_ERROR');
  });
});