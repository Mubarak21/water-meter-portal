import { FastifyInstance } from 'fastify';
import { idParams, readingBody } from '../schemas';
import { addReading } from '../services/readingService';
import { RouteDeps } from './types';

export function registerReadingRoutes(app: FastifyInstance, { pool, now }: RouteDeps) {
  app.post('/api/meters/:id/readings', async (request, reply) => {
    const { id } = idParams.parse(request.params);
    const body = readingBody.parse(request.body);
    const { reading, duplicate } = await addReading(pool, now(), id, body);
    // 201 = newly stored. 200 = we already had exactly this reading, nothing changed.
    return reply.status(duplicate ? 200 : 201).send({ data: reading, duplicate });
  });
}