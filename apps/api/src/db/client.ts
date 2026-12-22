import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import { config } from '../config.js';
import * as schema from './schema.js';

/**
 * TLS vers la base (TSH-001 §5.2) : hors réseau local, la connexion est toujours chiffrée.
 * Avec DATABASE_CA_CERT (certificat de l'autorité de la base, PEM), le certificat du serveur est vérifié.
 * Sans lui (dérogation temporaire, documentée dans docs/securite/PROFIL-SECURITE.md) : chiffré mais non vérifié.
 */
const locale = /localhost|127\.0\.0\.1/.test(config.DATABASE_URL);
export const tlsBaseVerifie = !locale && !!config.DATABASE_CA_CERT;
const ssl = locale
  ? undefined
  : config.DATABASE_CA_CERT
    ? { ca: config.DATABASE_CA_CERT.replace(/\\n/g, '\n'), rejectUnauthorized: true }
    : { rejectUnauthorized: false }; // nosemgrep: bypass-tls-verification -- dérogation documentée : CA de l'hébergeur à fournir (DATABASE_CA_CERT)

export const pool = new pg.Pool({
  connectionString: config.DATABASE_URL,
  max: 10,
  ssl,
  // Base partagée : chaque connexion travaille uniquement dans le schéma de l'application
  ...(config.DATABASE_SCHEMA !== 'public' ? { options: `-c search_path=${config.DATABASE_SCHEMA}` } : {}),
});

export const db = drizzle(pool, { schema, casing: 'snake_case' });
export type Db = typeof db;
