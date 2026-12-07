import Fastify, { FastifyInstance } from 'fastify';
import { registerMeterRoutes } from './routes/meters';
import { registerConsumptionRoutes } from './routes/consumption';
import { registerAlertRoutes } from './routes/alerts';
import { registerTopupRoutes } from './routes/topups';
import { registerReadingRoutes } from './routes/readings';
import { Pool } from 'pg';
import { ZodError } from 'zod';
import { Config } from './config';
import { AppError } from './errors';

export interface AppDeps {
  pool: Pool;
  config: Config;
  // Injected so tests can freeze time. In production this is the real clock.
  now?: () => Date;
  logger?: boolean;
}

export function buildApp(deps: AppDeps): FastifyInstance {
  const app = Fastify({ logger: deps.logger ?? false });

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof AppError) {
      return reply.status(error.statusCode).send({
        error: { code: error.code, message: error.message, details: error.details },
      });
    }
    if (error instanceof ZodError) {
      return reply.status(400).send({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'The request is invalid.',
          details: error.issues.map((issue) => ({
            field: issue.path.join('.'),
            message: issue.message,
          })),
        },
      });
    }
    // Fastify's own client errors, such as malformed JSON in the body.
    const statusCode = (error as { statusCode?: number }).statusCode;
    if (statusCode && statusCode >= 400 && statusCode < 500) {
      return reply.status(statusCode).send({
        error: { code: 'BAD_REQUEST', message: (error as Error).message },
      });
    }
    // Anything else is our bug: log the details, but never leak them to the client.
    request.log.error(error);
    return reply.status(500).send({
      error: { code: 'INTERNAL_ERROR', message: 'Something went wrong on our side.' },
    });
  });

  app.setNotFoundHandler((request, reply) => {
    reply.status(404).send({
      error: { code: 'ROUTE_NOT_FOUND', message: `${request.method} ${request.url} does not exist.` },
    });
  });
   
  const now = deps.now ?? (() => new Date());
  const routeDeps = { pool: deps.pool, config: deps.config, now };

  app.get('/health', async () => ({ status: 'ok' }));
  registerMeterRoutes(app, routeDeps);
  registerConsumptionRoutes(app, routeDeps);
  registerReadingRoutes(app, routeDeps);
  registerAlertRoutes(app, routeDeps);
  registerTopupRoutes(app, routeDeps);

  return app;
}