import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { db, pool } from './client.js';
import { logger } from '../lib/logger.js';
import { config } from '../config.js';

const migrationsFolder = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../drizzle');

/**
 * Base partagée (DATABASE_SCHEMA ≠ public) : drizzle-kit écrit `"public".table` dans les clés étrangères.
 * On applique une copie des migrations où ces références pointent vers le schéma de l'application.
 * La réécriture est déterministe : les empreintes enregistrées restent stables d'un démarrage à l'autre.
 */
function migrationsPour(schema: string) {
  if (schema === 'public') return migrationsFolder;
  const dest = fs.mkdtempSync(path.join(os.tmpdir(), `migrations-${schema}-`));
  fs.cpSync(migrationsFolder, dest, { recursive: true });
  for (const f of fs.readdirSync(dest).filter((n) => n.endsWith('.sql'))) {
    const p = path.join(dest, f);
    fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replaceAll('"public".', `"${schema}".`));
  }
  return dest;
}

export async function runMigrations() {
  const schema = config.DATABASE_SCHEMA;
  // Tables ET suivi des migrations restent dans le schéma de l'application
  await migrate(db, { migrationsFolder: migrationsPour(schema), ...(schema !== 'public' ? { migrationsSchema: schema } : {}) });
  logger.info({ schema }, 'Migrations appliquées');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runMigrations()
    .then(() => pool.end())
    .catch((err) => {
      logger.error(err);
      process.exit(1);
    });
}
