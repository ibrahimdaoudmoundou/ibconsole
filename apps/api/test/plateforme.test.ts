/**
 * API plateforme (IBTech Console → produit) et contrôle d'abonnement : base dédiée <base>_plateforme.
 * Création de structure par la console, idempotence, mise à jour d'abonnement, lecture seule à l'échéance,
 * limite d'utilisateurs de la formule.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import path from 'node:path';
import pg from 'pg';
import { spec } from '@ibconsole/shared';
import { etatAbonnement } from '../src/lib/abonnement.js';

const CLE = 'cle-de-test-plateforme-0123456789abcdef';
process.env.CONSOLE_CLE = CLE;
const base = process.env.DATABASE_URL_TEST;
const url = base?.replace(/\/[^/]+$/, '/ibconsole_plateforme');
const DIRECTION = spec.roles[0]!;

describe('état d’abonnement', () => {
  it('ne bloque jamais une structure hors abonnement', () => {
    expect(etatAbonnement({ statut: null, fin: null }).bloque).toBe(false);
  });
  it('laisse 7 jours de grâce puis passe en lecture seule', () => {
    expect(etatAbonnement({ statut: 'ESSAI', fin: '2026-12-20' }, '2026-12-14')).toMatchObject({ bloque: false, joursRestants: 6, alerte: 'ESSAI' });
    expect(etatAbonnement({ statut: 'ACTIF', fin: '2026-12-10' }, '2026-12-14')).toMatchObject({ bloque: false, alerte: 'GRACE' });
    expect(etatAbonnement({ statut: 'ACTIF', fin: '2026-12-01' }, '2026-12-14')).toMatchObject({ bloque: true, alerte: 'BLOQUE' });
    expect(etatAbonnement({ statut: 'SUSPENDU', fin: '2027-12-01' }, '2026-12-14').bloque).toBe(true);
  });
});

describe.skipIf(!base)('API plateforme', () => {
  let pool: pg.Pool;
  let app: import('express').Express;
  const users: Record<string, { id: string; email: string; name: string; roles: string[] }> = {
    resp: { id: 'u-resp', email: 'resp@client.cm', name: 'Responsable', roles: [] },
    deux: { id: 'u-deux', email: 'deux@client.cm', name: 'Deuxième', roles: [] },
  };
  const cle = { Authorization: `Bearer ${CLE}` };
  const fin = (j: number) => new Date(Date.now() + 3600_000 + j * 86_400_000).toISOString().slice(0, 10);

  beforeAll(async () => {
    const admin = new pg.Pool({ connectionString: base });
    await admin.query('drop database if exists ibconsole_plateforme').catch(() => {});
    await admin.query('create database ibconsole_plateforme');
    await admin.end();
    pool = new pg.Pool({ connectionString: url });
    const { drizzle } = await import('drizzle-orm/node-postgres');
    const { migrate } = await import('drizzle-orm/node-postgres/migrator');
    const schema = await import('../src/db/schema.js');
    const db = drizzle(pool, { schema, casing: 'snake_case' });
    await migrate(db, { migrationsFolder: path.resolve(import.meta.dirname, '../drizzle') });
    const { createApp } = await import('../src/app.js');
    app = createApp({ db: db as never, verify: async (t) => users[t] ?? Promise.reject(new Error('jeton')) }) as never;
  });
  afterAll(async () => { await pool?.end(); });

  const corps = (j: number, extra: Record<string, unknown> = {}) => ({ slug: 'client-essai', nom: 'Client à l’essai', ville: 'Douala', responsable: { userId: 'u-resp', email: 'resp@client.cm', nom: 'Responsable' }, abonnement: { statut: 'ESSAI', fin: fin(j), formule: 'PRO', utilisateursMax: 2 }, ...extra });

  it('refuse sans la bonne clé', async () => {
    expect((await request(app).post('/api/plateforme/organisations').send(corps(30))).status).toBe(401);
    expect((await request(app).post('/api/plateforme/organisations').set({ Authorization: 'Bearer mauvaise-cle-mauvaise-cle-mauvaise-cle' }).send(corps(30))).status).toBe(401);
  });

  it('crée la structure et son responsable, de façon idempotente', async () => {
    const r = await request(app).post('/api/plateforme/organisations').set(cle).send(corps(30));
    expect(r.status, JSON.stringify(r.body)).toBe(201);
    expect((await request(app).post('/api/plateforme/organisations').set(cle).send(corps(30))).status).toBe(200);
    expect((await request(app).post('/api/plateforme/organisations').set(cle).send({ ...corps(30), responsable: { email: 'autre@x.cm' } })).status).toBe(409);
    const me = (await request(app).get('/api/me').set({ Authorization: 'Bearer resp' })).body;
    expect(me.organisations[0]).toMatchObject({ slug: 'client-essai', role: DIRECTION, abonnementStatut: 'ESSAI', abonnementFormule: 'PRO', utilisateursMax: 2 });
    expect(me.consoleUrl).toMatch(/^https:\/\//);
  });

  it('applique la limite d’utilisateurs de la formule', async () => {
    const h = { Authorization: 'Bearer resp', 'X-Organisation': 'client-essai' };
    await request(app).post('/api/equipe').set(h).send({ email: 'deux@client.cm', role: spec.roles.at(-1) }).expect(201);
    const r = await request(app).post('/api/equipe').set(h).send({ email: 'trois@client.cm', role: spec.roles.at(-1) });
    expect(r.status).toBe(402);
  });

  it('règle l’identité de la structure : par la console, puis par sa direction', async () => {
    const logo = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const p = await request(app).put('/api/plateforme/organisations/client-essai/profil').set(cle).send({ nom: 'Groupe Scolaire Les Palmiers', sigle: 'GSP', adresse: 'Rue 1.234, Bonapriso', email: 'contact@palmiers.cm', logo, couleur: '#1f6f4a' });
    expect(p.status, JSON.stringify(p.body)).toBe(200);
    expect((await request(app).put('/api/plateforme/organisations/client-essai/profil').set(cle).send({ logo: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=' })).status).toBe(400);
    expect((await request(app).put('/api/plateforme/organisations/inconnue/profil').set(cle).send({ sigle: 'X' })).status).toBe(404);
    expect((await request(app).get('/api/plateforme/organisations/client-essai').set(cle)).body.profil).toMatchObject({ nom: 'Groupe Scolaire Les Palmiers', sigle: 'GSP', couleur: '#1f6f4a' });
    const me = (await request(app).get('/api/me').set({ Authorization: 'Bearer resp' })).body;
    expect(me.organisations[0]).toMatchObject({ nom: 'Groupe Scolaire Les Palmiers', sigle: 'GSP', logo });

    const h = (u: string) => ({ Authorization: `Bearer ${u}`, 'X-Organisation': 'client-essai' });
    await request(app).get('/api/me').set({ Authorization: 'Bearer deux' }).expect(200); // rattache l'invitation
    expect((await request(app).get('/api/structure').set(h('deux'))).body).toMatchObject({ sigle: 'GSP', ville: 'Douala' });
    expect((await request(app).put('/api/structure').set(h('deux')).send({ sigle: 'NON' })).status).toBe(403);
    const d = await request(app).put('/api/structure').set(h('resp')).send({ telephone: '677 00 00 00', siteWeb: '', couleur: null });
    expect(d.status, JSON.stringify(d.body)).toBe(200);
    expect(d.body).toMatchObject({ sigle: 'GSP', telephone: '677 00 00 00', siteWeb: null, couleur: null });
  });

  it('crée des données de démonstration une seule fois', async () => {
    const d = await request(app).post('/api/plateforme/organisations/client-essai/demonstration').set(cle).send({});
    expect(d.status, JSON.stringify(d.body)).toBe(201);
    const crees = Object.values(d.body.crees as Record<string, number>).reduce((a, b) => a + b, 0);
    if (process.env.DEMO_BILAN) (await import('node:fs')).writeFileSync(process.env.DEMO_BILAN, JSON.stringify(d.body, null, 1));
    expect(crees).toBeGreaterThan(spec.entities.length); // au moins une fiche par entité en moyenne
    expect((await request(app).post('/api/plateforme/organisations/client-essai/demonstration').set(cle).send({})).status).toBe(409);
    // compléter une entité précise, en s'appuyant sur les fiches existantes
    const derniere = spec.entities[spec.entities.length - 1]!.name;
    const c = await request(app).post('/api/plateforme/organisations/client-essai/demonstration').set(cle).send({ seulement: [derniere] });
    expect(c.status, JSON.stringify(c.body)).toBe(201);
    expect(Object.keys(c.body.crees).every((k) => k === derniere)).toBe(true);
    expect((await request(app).post('/api/plateforme/organisations/client-essai/demonstration').set(cle).send({ seulement: ['Inexistante'] })).status).toBe(400);
  });

  it('relaie les tickets d’assistance vers IBTech Console avec la clé du produit', async () => {
    const appels: { url: string; init: RequestInit }[] = [];
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      appels.push({ url, init });
      return new Response(JSON.stringify(init.method === 'POST' ? { id: '0b6f2b0e-6d1c-4c8e-9f5a-2f8a3c1d9e70', numero: 'TIC-1', statut: 'OUVERT' } : []), { status: init.method === 'POST' ? 201 : 200, headers: { 'Content-Type': 'application/json' } });
    });
    try {
      const h = { Authorization: 'Bearer resp', 'X-Organisation': 'client-essai' };
      const t = await request(app).post('/api/assistance').set(h).send({ objet: 'Impression des reçus', description: 'Le reçu ne s’ouvre pas', priorite: 'HAUTE' });
      expect(t.status, JSON.stringify(t.body)).toBe(201);
      expect(appels[0]!.url).toMatch(/\/api\/public\/assistance\/tickets$/);
      const entetes = appels[0]!.init.headers as Record<string, string>;
      expect(entetes).toMatchObject({ Authorization: `Bearer ${CLE}`, 'X-Produit': spec.slug });
      expect(JSON.parse(String(appels[0]!.init.body))).toMatchObject({ objet: 'Impression des reçus', priorite: 'HAUTE', structure: { slug: 'client-essai' }, auteur: { email: 'resp@client.cm' } });
      expect((await request(app).get('/api/assistance').set(h)).status).toBe(200);
      expect(appels[1]!.url).toContain('/tickets?structure=client-essai');
      expect((await request(app).post('/api/assistance').set(h).send({ objet: 'x' })).status).toBe(400);
      // Base de connaissances : la recherche est relayée, et ne se confond pas avec un ticket
      expect((await request(app).get('/api/assistance/articles?q=logo').set(h)).status).toBe(200);
      expect(appels.at(-1)!.url).toContain('/articles?structure=client-essai&q=logo');
      expect((await request(app).get('/api/assistance/articles/0b6f2b0e-6d1c-4c8e-9f5a-2f8a3c1d9e70').set(h)).status).toBe(200);
      expect(appels.at(-1)!.url).toContain('/articles/0b6f2b0e-6d1c-4c8e-9f5a-2f8a3c1d9e70?structure=client-essai');
    } finally { vi.unstubAllGlobals(); }
  });

  it('passe en lecture seule après la grâce, et revient au renouvellement', async () => {
    const h = { Authorization: 'Bearer resp', 'X-Organisation': 'client-essai' };
    await request(app).put('/api/plateforme/organisations/client-essai/abonnement').set(cle).send({ statut: 'EN_RETARD', fin: fin(-10), formule: 'PRO', utilisateursMax: 5 }).expect(200);
    expect((await request(app).get('/api/equipe').set(h)).status).toBe(200);
    const bloque = await request(app).post('/api/equipe').set(h).send({ email: 'quatre@client.cm', role: spec.roles.at(-1) });
    expect(bloque.status).toBe(402);
    expect(bloque.body.code).toBe('ABONNEMENT');
    await request(app).put('/api/plateforme/organisations/client-essai/abonnement').set(cle).send({ statut: 'ACTIF', fin: fin(30), formule: 'PRO', utilisateursMax: 5 }).expect(200);
    await request(app).post('/api/equipe').set(h).send({ email: 'quatre@client.cm', role: spec.roles.at(-1) }).expect(201);
    const ms = (await request(app).get('/api/plateforme/organisations/client-essai/membres').set(cle)).body;
    expect(ms.map((m: { email: string }) => m.email)).toEqual(['deux@client.cm', 'quatre@client.cm', 'resp@client.cm']);
    const deux = ms.find((m: { email: string }) => m.email === 'deux@client.cm');
    await request(app).patch(`/api/plateforme/organisations/client-essai/membres/${deux.id}`).set(cle).send({ actif: false }).expect(200);
    await request(app).post('/api/plateforme/organisations/client-essai/membres').set(cle).send({ email: 'cinq@client.cm', role: DIRECTION }).expect(201);
    expect((await request(app).post('/api/plateforme/organisations/client-essai/membres').set(cle).send({ email: 'cinq@client.cm', role: DIRECTION })).status).toBe(409);
    expect((await request(app).get('/api/plateforme/roles').set(cle)).body.personnel).toEqual(spec.roles);
    const g = (await request(app).get('/api/plateforme/organisations/client-essai').set(cle)).body;
    expect(g).toMatchObject({ slug: 'client-essai', membres: 3, abonnement: { statut: 'ACTIF' } }); // resp, quatre, cinq (deux désactivé)
  });
});
