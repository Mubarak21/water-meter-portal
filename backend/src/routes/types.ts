import { Pool } from 'pg';
import { Config } from '../config';

// What every route file needs. Passed in by buildApp, so tests can supply their own.
export interface RouteDeps {
  pool: Pool;
  config: Config;
  now: () => Date;
}