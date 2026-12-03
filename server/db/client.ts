export type DbDialect = 'sqlite' | 'postgres';

export interface QueryClient {
  readonly dialect: DbDialect;
  queryOne<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T | undefined>;
  queryAll<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  execute(sql: string, params?: unknown[]): Promise<{ changes: number }>;
  exec(sql: string): Promise<void>;
}

export interface Db extends QueryClient {
  transaction<T>(fn: (tx: QueryClient) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

/**
 * Converts SQLite-style `?` positional placeholders into Postgres `$1, $2, ...`
 * while skipping single-quoted string literals.
 */
export function translatePlaceholders(sql: string): string {
  let out = '';
  let idx = 1;
  let inSingleQuote = false;

  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    if (ch === "'") {
      out += ch;
      if (inSingleQuote && sql[i + 1] === "'") {
        out += "'";
        i++;
      } else {
        inSingleQuote = !inSingleQuote;
      }
      continue;
    }

    if (!inSingleQuote && ch === '?') {
      out += `$${idx++}`;
      continue;
    }

    out += ch;
  }

  return out;
}
