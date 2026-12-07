import { FastifyInstance } from 'fastify';
import { notFound } from '../errors';
import { getDailyConsumption } from '../repositories/consumptionRepository';
import { meterExists } from '../repositories/meterRepository';
import { consumptionQuery, idParams } from '../schemas';
import { RouteDeps } from './types';

export function registerConsumptionRoutes(app: FastifyInstance, { pool, config }: RouteDeps) {
  app.get('/api/meters/:id/consumption', async (request) => {
    const { id } = idParams.parse(request.params);
    const { from, to } = consumptionQuery.parse(request.query);
    if (!(await meterExists(pool, id))) {
      throw notFound('METER_NOT_FOUND', `Meter ${id} does not exist.`);
    }
    const days = await getDailyConsumption(pool, id, from, to, config.APP_TIMEZONE);
    return { data: days, from, to, timezone: config.APP_TIMEZONE };
  });
}