import { Pool } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import * as schema from './schema.js';

let pool: Pool | null = null;
let database: ReturnType<typeof drizzle<typeof schema>> | null = null;

export function getDatabasePool(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL is not configured.');
  if (!pool) pool = new Pool({ connectionString, max: 5 });
  return pool;
}

export function getDatabase() {
  if (!database) database = drizzle(getDatabasePool(), { schema });
  return database;
}
