import { FastifyInstance } from 'fastify';
import { listAlerts, toMeterDto } from '../repositories/meterRepository';
import { RouteDeps } from './types';

export function registerAlertRoutes(app: FastifyInstance, { pool, config, now }: RouteDeps) {
  app.get('/api/alerts', async () => {
    const meters = await listAlerts(pool, config, now());
    return { data: meters.map(toMeterDto), total: meters.length };
  });
}