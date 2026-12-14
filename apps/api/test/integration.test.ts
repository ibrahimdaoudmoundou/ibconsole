/**
 * Test d'intégration contre une vraie base PostgreSQL (ignoré si DATABASE_URL_TEST n'est pas défini).
 *   DATABASE_URL_TEST=postgres://ibtech:ibtech@localhost:5432/ibconsole_test pnpm test
 * Crée un enregistrement de CHAQUE entité de la spec (références résolues), puis vérifie
 * lecture, recherche, modification, statistiques, isolation des organisations et rôles.
 * ⚠️ La base de test est vidée à chaque lancement.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import path from 'node:path';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';
import { getEntity, spec, type FieldSpec } from '@ibconsole/shared';
import * as schema from '../src/db/schema.js';
import { createApp } from '../src/app.js';
import type { AuthUser } from '../src/auth/ibkeys.js';
import { exemplesMetier } from './exemples.js';

const url = process.env.DATABASE_URL_TEST;
const DIRECTION = spec.roles[0]!;
const LAST = spec.roles.at(-1)!;
const users: Record<string, AuthUser> = {
  alice: { id: 'u-alice', email: 'alice@test.cm', name: 'Alice', roles: [DIRECTION] },
  bob: { id: 'u-bob', email: 'bob@test.cm', name: 'Bob', roles: [DIRECTION] },
  carla: { id: 'u-carla', email: 'carla@test.cm', name: 'Carla', roles: [LAST] },
};

function sample(f: FieldSpec, n: number, entite?: string): unknown {
  const metier = entite ? exemplesMetier[entite]?.[f.name] : undefined;
  if (metier !== undefined) return typeof metier === 'function' ? metier(n) : metier;
  switch (f.type) {
    case 'string': return `${f.name}-${n}`;
    case 'text': return `Texte ${n}`;
    case 'int': case 'money': return 1000 + n;
    case 'decimal': return 12.5;
    case 'bool': return true;
    case 'date': return '2026-11-10';
    case 'datetime': return '2026-11-10T09:30:00.000Z';
    case 'enum': return f.values![0];
    case 'phone': return '+237 690000000';
    case 'email': return `t${n}@test.cm`;
    case 'ref': return undefined;
  }
}

describe.skipIf(!url)('intégration PostgreSQL', () => {
  let pool: pg.Pool;
  let app: ReturnType<typeof createApp>;
  const created = new Map<string, Record<string, unknown> & { id: string }>();
  let counter = 0;
  const as = (u: keyof typeof users, org?: string) => {
    const h: Record<string, string> = { Authorization: `Bearer ${u}` };
    if (org) h['X-Organisation'] = org;
    return h;
  };

  /** Crée un enregistrement (et ses dépendances) en remplissant tous les champs. */
  async function ensure(name: string, depth = 0): Promise<string> {
    const done = created.get(name);
    if (done) return done.id;
    const entity = getEntity(name)!;
    const body: Record<string, unknown> = {};
    for (const f of entity.fields) {
      if (f.type === 'ref') {
        if (f.ref === name || depth > 6) continue; // auto-référence / cycle : laissé vide
        body[f.name] = await ensure(f.ref!, depth + 1);
      } else if (!f.auto) body[f.name] = sample(f, ++counter, name); // champs auto : laissés vides → numérotés
    }
    const res = await request(app).post(`/api/e/${name}`).set(as('alice', 'org-a')).send(body);
    expect(res.status, `${name}: ${JSON.stringify(res.body)}`).toBe(201);
    for (const f of entity.fields.filter((x) => x.auto)) expect(res.body[f.name]).toMatch(new RegExp(`^${f.auto}-\\d{4}-\\d{5}$`));
    created.set(name, res.body);
    return res.body.id;
  }

  beforeAll(async () => {
    pool = new pg.Pool({ connectionString: url });
    await pool.query('drop schema if exists public cascade; drop schema if exists drizzle cascade; create schema public;');
    const db = drizzle(pool, { schema, casing: 'snake_case' });
    await migrate(db, { migrationsFolder: path.resolve(import.meta.dirname, '../drizzle') });
    app = createApp({ db: db as never, verify: async (t) => { const u = users[t]; if (!u) throw new Error('jeton'); return u; } });
  });
  afterAll(() => pool?.end());

  it('crée deux organisations indépendantes', async () => {
    await request(app).post('/api/organisations').set(as('alice')).send({ nom: 'Structure A', slug: 'org-a' }).expect(201);
    await request(app).post('/api/organisations').set(as('bob')).send({ nom: 'Structure B', slug: 'org-b' }).expect(201);
    const me = await request(app).get('/api/me').set(as('alice'));
    expect(me.body.organisations.map((o: { slug: string }) => o.slug)).toEqual(['org-a']);
  });

  it.each(spec.entities.map((e) => e.name))('CRUD %s', async (name) => {
    const id = await ensure(name);
    const entity = getEntity(name)!;
    const one = await request(app).get(`/api/e/${name}/${id}`).set(as('alice', 'org-a'));
    expect(one.status).toBe(200);
    const list = await request(app).get(`/api/e/${name}`).set(as('alice', 'org-a'));
    expect(list.body.total).toBeGreaterThanOrEqual(1);
    const searchable = entity.fields.find((f) => f.search && (f.type === 'string' || f.type === 'phone'));
    if (searchable) {
      const q = String(one.body[searchable.name]).slice(0, 6);
      expect((await request(app).get(`/api/e/${name}?q=${encodeURIComponent(q)}`).set(as('alice', 'org-a'))).body.total).toBeGreaterThanOrEqual(1);
    }
    const filtre = entity.fields.find((f) => f.type === 'enum' || f.type === 'ref');
    if (filtre && one.body[filtre.name] != null) {
      const res = await request(app).get(`/api/e/${name}?f.${filtre.name}=${one.body[filtre.name]}`).set(as('alice', 'org-a'));
      expect(res.body.data.every((r: Record<string, unknown>) => r[filtre.name] === one.body[filtre.name])).toBe(true);
      expect(res.body.total).toBeGreaterThanOrEqual(1);
    }
    // Ré-envoi de l'objet lu (dates au format PostgreSQL comprises) : doit être accepté
    const patchBody = Object.fromEntries(entity.fields.map((f) => [f.name, one.body[f.name]]));
    const patched = await request(app).patch(`/api/e/${name}/${id}`).set(as('alice', 'org-a')).send(patchBody);
    expect(patched.status, JSON.stringify(patched.body)).toBe(200);
  });

  it('refuse les données invalides', async () => {
    const e = spec.entities.find((x) => x.fields.some((f) => f.required && !f.auto))!;
    const res = await request(app).post(`/api/e/${e.name}`).set(as('alice', 'org-a')).send({});
    expect(res.status).toBe(400);
    expect((await request(app).post(`/api/e/${e.name}`).set(as('alice', 'org-a')).send({ inconnu: 1 })).status).toBe(400);
  });

  it('compte tout dans les statistiques', async () => {
    const stats = await request(app).get('/api/stats').set(as('alice', 'org-a'));
    for (const e of spec.entities) expect(stats.body.counts[e.name]).toBeGreaterThanOrEqual(1);
  });

  it('isole les organisations', async () => {
    const e = spec.entities[0]!;
    expect((await request(app).get(`/api/e/${e.name}`).set(as('bob', 'org-a'))).status).toBe(403);
    expect((await request(app).get(`/api/e/${e.name}`).set(as('bob', 'org-b'))).body.total).toBe(0);
    const id = created.get(e.name)!.id;
    expect((await request(app).get(`/api/e/${e.name}/${id}`).set(as('bob', 'org-b'))).status).toBe(404);
    expect((await request(app).get(`/api/e/${e.name}`).set(as('alice'))).status).toBe(400);
  });

  it('rattache une invitation et applique les rôles', async () => {
    await request(app).post('/api/equipe').set(as('alice', 'org-a')).send({ email: 'CARLA@test.cm', role: LAST }).expect(201);
    const me = await request(app).get('/api/me').set(as('carla'));
    expect(me.body.organisations[0].slug).toBe('org-a');
    expect((await request(app).post('/api/equipe').set(as('carla', 'org-a')).send({ email: 'x@y.cm', role: DIRECTION })).status).toBe(403);
    const restricted = spec.entities.find((x) => x.write?.length && !x.write.includes(LAST));
    if (restricted) expect((await request(app).post(`/api/e/${restricted.name}`).set(as('carla', 'org-a')).send({})).status).toBe(403);
  });
});
