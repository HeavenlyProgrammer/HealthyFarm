import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import type { SQLInputValue } from 'node:sqlite';
import type { Db, QueryClient } from './client.ts';
import { SQLITE_SCHEMA_SQL } from './schema.ts';

function toSqliteParams(params: unknown[]): SQLInputValue[] {
  return params.map((p) => {
    if (p === undefined) return null;
    if (typeof p === 'boolean') return p ? 1 : 0;
    return p as SQLInputValue;
  });
}

export function openSqliteDatabase(sqlitePath: string): Db {
  if (sqlitePath !== ':memory:') {
    const dir = path.dirname(sqlitePath);
    fs.mkdirSync(dir, { recursive: true });
  }

  const require = createRequire(import.meta.url);
  const { DatabaseSync } = require('node:sqlite') as typeof import('node:sqlite');
  const raw = new DatabaseSync(sqlitePath);
  raw.exec('PRAGMA foreign_keys = ON;');
  if (sqlitePath !== ':memory:') {
    raw.exec('PRAGMA journal_mode = WAL;');
  }
  raw.exec(SQLITE_SCHEMA_SQL);

  const client: QueryClient = {
    dialect: 'sqlite',
    async queryOne<T = Record<string, unknown>>(
      sql: string,
      params: unknown[] = [],
    ): Promise<T | undefined> {
      const row = raw.prepare(sql).get(...toSqliteParams(params)) as T | undefined;
      return row;
    },
    async queryAll<T = Record<string, unknown>>(
      sql: string,
      params: unknown[] = [],
    ): Promise<T[]> {
      return raw.prepare(sql).all(...toSqliteParams(params)) as T[];
    },
    async execute(sql: string, params: unknown[] = []): Promise<{ changes: number }> {
      const res = raw.prepare(sql).run(...toSqliteParams(params));
      return { changes: Number(res.changes ?? 0) };
    },
    async exec(sql: string): Promise<void> {
      raw.exec(sql);
    },
  };

  let txQueue: Promise<unknown> = Promise.resolve();

  return {
    ...client,
    transaction<T>(fn: (tx: QueryClient) => Promise<T>): Promise<T> {
      const run = txQueue.then(async () => {
        raw.exec('BEGIN IMMEDIATE;');
        try {
          const result = await fn(client);
          raw.exec('COMMIT;');
          return result;
        } catch (err) {
          try {
            raw.exec('ROLLBACK;');
          } catch {
            // ignore rollback error
          }
          throw err;
        }
      });

      txQueue = run.catch(() => undefined);
      return run;
    },
    async close(): Promise<void> {
      raw.close();
    },
  };
}
