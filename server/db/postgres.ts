import { Pool, type PoolClient } from 'pg';
import { translatePlaceholders, type Db, type QueryClient } from './client.js';
import { POSTGRES_SCHEMA_SQL } from './schema.js';

function shouldUseSsl(connectionString: string): boolean {
  try {
    const parsed = new URL(connectionString);
    const sslMode = parsed.searchParams.get('sslmode');
    if (sslMode === 'disable') return false;
    if (sslMode) return true;
    const host = parsed.hostname.toLowerCase();
    return host !== 'localhost' && host !== '127.0.0.1';
  } catch {
    return true;
  }
}

function wrapRunner(
  runner: Pick<Pool | PoolClient, 'query'>,
): QueryClient {
  return {
    dialect: 'postgres',
    async queryOne<T = Record<string, unknown>>(
      sql: string,
      params: unknown[] = [],
    ): Promise<T | undefined> {
      const res = await runner.query(translatePlaceholders(sql), params);
      return (res.rows[0] as T | undefined) ?? undefined;
    },
    async queryAll<T = Record<string, unknown>>(
      sql: string,
      params: unknown[] = [],
    ): Promise<T[]> {
      const res = await runner.query(translatePlaceholders(sql), params);
      return res.rows as T[];
    },
    async execute(sql: string, params: unknown[] = []): Promise<{ changes: number }> {
      const res = await runner.query(translatePlaceholders(sql), params);
      return { changes: res.rowCount ?? 0 };
    },
    async exec(sql: string): Promise<void> {
      await runner.query(sql);
    },
  };
}

export async function openPostgresDatabase(
  databaseUrl: string,
  opts: { isVercel?: boolean; autoMigrate?: boolean } = {},
): Promise<Db> {
  const pool = new Pool({
    connectionString: databaseUrl,
    max: opts.isVercel ? 5 : 10,
    idleTimeoutMillis: 20_000,
    connectionTimeoutMillis: 10_000,
    ssl: shouldUseSsl(databaseUrl) ? { rejectUnauthorized: false } : undefined,
  });

  const baseClient = wrapRunner(pool);

  if (opts.autoMigrate !== false) {
    await baseClient.exec(POSTGRES_SCHEMA_SQL);
  }

  return {
    ...baseClient,
    async transaction<T>(fn: (tx: QueryClient) => Promise<T>): Promise<T> {
      const client = await pool.connect();
      const txClient = wrapRunner(client);
      try {
        await client.query('BEGIN');
        const result = await fn(txClient);
        await client.query('COMMIT');
        return result;
      } catch (err) {
        try {
          await client.query('ROLLBACK');
        } catch {
          // ignore rollback error
        }
        throw err;
      } finally {
        client.release();
      }
    },
    async close(): Promise<void> {
      await pool.end();
    },
  };
}
