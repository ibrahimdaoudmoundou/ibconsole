import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import { config } from '../config.js';
import * as schema from './schema.js';

export const pool = new pg.Pool({
  connectionString: config.DATABASE_URL,
  max: 10,
  // Render / Supabase imposent TLS hors du réseau local
  ssl: /localhost|127\.0\.0\.1/.test(config.DATABASE_URL) ? undefined : { rejectUnauthorized: false },
  // Base partagée : chaque connexion travaille uniquement dans le schéma de l'application
  ...(config.DATABASE_SCHEMA !== 'public' ? { options: `-c search_path=${config.DATABASE_SCHEMA}` } : {}),
});

export const db = drizzle(pool, { schema, casing: 'snake_case' });
export type Db = typeof db;
