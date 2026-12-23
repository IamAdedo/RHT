import { neon } from '@neondatabase/serverless';
import { drizzle, type NeonHttpDatabase } from 'drizzle-orm/neon-http';
import * as schema from './schema';

let _db: NeonHttpDatabase<typeof schema> | undefined;

/**
 * Lazily create the Drizzle client so importing this module never requires
 * DATABASE_URL (e.g. during `next build` on machines without a database).
 */
export function getDb(): NeonHttpDatabase<typeof schema> {
  if (!_db) {
    const url = process.env.DATABASE_URL;
    if (!url) {
      throw new Error('DATABASE_URL is not set. Add it to .env.local (web) or .env (db package).');
    }
    _db = drizzle(neon(url), { schema });
  }
  return _db;
}

export type Db = ReturnType<typeof getDb>;
