import { FastifyInstance } from 'fastify';
import { toMeterDto } from '../repositories/meterRepository';
import { idParams, topupBody } from '../schemas';
import { addTopup } from '../services/topupService';
import { RouteDeps } from './types';

export function registerTopupRoutes(app: FastifyInstance, { pool, config, now }: RouteDeps) {
  app.post('/api/meters/:id/topups', async (request, reply) => {
    const { id } = idParams.parse(request.params);
    const body = topupBody.parse(request.body);
    const { topup, meter } = await addTopup(pool, config, now(), id, body.amount_tzs);
    return reply.status(201).send({
      data: topup,
      balance_tzs: meter.balance_tzs,
      meter: toMeterDto(meter),
    });
  });
}