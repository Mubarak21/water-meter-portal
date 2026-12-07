import { Pool, PoolClient, types } from 'pg';

// pg returns NUMERIC (oid 1700) and BIGINT (oid 20) as strings by default, because
// they can exceed JavaScript's safe integer range. Our values (litres, TZS amounts,
// ids, counts) are far below that limit, so we parse them to numbers in this one place.
types.setTypeParser(1700, (value) => parseFloat(value));
types.setTypeParser(20, (value) => parseInt(value, 10));

// Anything that can run a query: the pool itself or one client inside a transaction.
export type Queryable = Pick<Pool, 'query'>;

export function createPool(connectionString: string): Pool {
  return new Pool({ connectionString });
}

export async function withTransaction<T>(
  pool: Pool,
  work: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}