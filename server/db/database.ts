import type { Db, QueryClient } from './client.ts';

export type { Db, QueryClient };

export async function openDatabase(opts: {
  sqlitePath?: string;
  databaseUrl?: string;
  isVercel?: boolean;
}): Promise<Db> {
  if (opts.databaseUrl) {
    const { openPostgresDatabase } = await import('./postgres.ts');
    return openPostgresDatabase(opts.databaseUrl, { isVercel: opts.isVercel });
  }
  const { openSqliteDatabase } = await import('./sqlite.ts');
  return openSqliteDatabase(opts.sqlitePath ?? './data/smart_livestock.db');
}

export async function resetDb(db: Db): Promise<void> {
  await db.exec(`
    DELETE FROM labeled_samples;
    DELETE FROM referrals;
    DELETE FROM scan_photos;
    DELETE FROM scans;
    DELETE FROM vaccinations;
    DELETE FROM cows;
    DELETE FROM users;
  `);
}

/**
 * Returns Asia/Jakarta (UTC+7) YYYY-MM-DD string for a given Date.
 */
export function jakartaDateString(now: Date = new Date()): string {
  const jakartaMs = now.getTime() + 7 * 60 * 60 * 1000;
  return new Date(jakartaMs).toISOString().slice(0, 10);
}

/**
 * Returns UTC ISO bounds [monthStartIso, nextMonthStartIso) for the calendar month in Asia/Jakarta (UTC+7).
 */
export function jakartaMonthBounds(now: Date = new Date()): {
  monthStartIso: string;
  nextMonthStartIso: string;
} {
  const jakartaMs = now.getTime() + 7 * 60 * 60 * 1000;
  const jakartaDate = new Date(jakartaMs);
  const year = jakartaDate.getUTCFullYear();
  const month = jakartaDate.getUTCMonth();

  const startUtcMs = Date.UTC(year, month, 1, 0, 0, 0, 0) - 7 * 60 * 60 * 1000;
  const nextUtcMs = Date.UTC(year, month + 1, 1, 0, 0, 0, 0) - 7 * 60 * 60 * 1000;

  return {
    monthStartIso: new Date(startUtcMs).toISOString(),
    nextMonthStartIso: new Date(nextUtcMs).toISOString(),
  };
}
