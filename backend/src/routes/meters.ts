import { FastifyInstance } from 'fastify';
import { notFound } from '../errors';
import { getMeter, listMeters, toMeterDto } from '../repositories/meterRepository';
import { idParams, listQuery } from '../schemas';
import { RouteDeps } from './types';

export function registerMeterRoutes(app: FastifyInstance, { pool, config, now }: RouteDeps) {
  app.get('/api/meters', async (request) => {
    const query = listQuery.parse(request.query);
    const { total, meters } = await listMeters(pool, config, now(), {
      search: query.search || undefined,
      status: query.status,
      page: query.page,
      pageSize: query.pageSize,
    });
    return {
      data: meters.map(toMeterDto),
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    };
  });

  app.get('/api/meters/:id', async (request) => {
    const { id } = idParams.parse(request.params);
    const meter = await getMeter(pool, config, now(), id);
    if (!meter) throw notFound('METER_NOT_FOUND', `Meter ${id} does not exist.`);
    return { data: toMeterDto(meter) };
  });
}