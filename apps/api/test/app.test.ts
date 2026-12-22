import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { entitySchema, spec } from '@ibconsole/shared';
import { createApp } from '../src/app.js';
import type { Db } from '../src/db/client.js';
import { logger } from '../src/lib/logger.js';
import { canWrite } from '../src/tenancy/tenant.js';

const app = createApp({ db: {} as Db, verify: async () => { throw new Error('invalide'); } });

describe('API', () => {
  it('répond sur /api/health', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });

  it('exige un jeton sur les routes métier', async () => {
    expect((await request(app).get('/api/me')).status).toBe(401);
    expect((await request(app).get('/api/e/x').set('Authorization', 'Bearer faux')).status).toBe(401);
  });

  it('interdit la mise en cache des réponses de l’API et journalise les accès refusés (sans le jeton)', async () => {
    const espion = vi.spyOn(logger, 'warn');
    try {
      const r = await request(app).get('/api/me?x=1').set('Authorization', 'Bearer jeton-secret-de-test');
      expect(r.status).toBe(401);
      expect(r.headers['cache-control']).toBe('no-store');
      await new Promise((ok) => setTimeout(ok, 10));
      const appel = espion.mock.calls.find((c) => (c[0] as { securite?: string })?.securite === 'acces_refuse');
      expect(appel?.[0]).toMatchObject({ statut: 401, methode: 'GET', route: '/api/me' });
      expect(JSON.stringify(appel)).not.toContain('jeton-secret-de-test');
    } finally { espion.mockRestore(); }
  });
});

describe('refus par défaut (TSH-001 §3.2)', () => {
  it('une liste de rôles vide n’autorise personne, sauf l’administrateur plateforme', () => {
    expect(canWrite(spec.roles[0]!, [])).toBe(false);
    expect(canWrite('ADMIN', [])).toBe(true);
    expect(canWrite(spec.roles[0]!, [spec.roles[0]!])).toBe(true);
  });
  it('chaque entité déclare explicitement les rôles autorisés à écrire', () => {
    for (const e of spec.entities) expect(e.write?.length, e.name).toBeGreaterThan(0);
  });
});

describe('spec métier', () => {
  it('chaque entité a un champ d’affichage et des références valides', () => {
    const names = new Set(spec.entities.map((e) => e.name));
    for (const e of spec.entities) {
      expect(e.fields.some((f) => f.name === e.display)).toBe(true);
      for (const f of e.fields) if (f.type === 'ref') expect(names.has(f.ref!)).toBe(true);
      expect(spec.modules.some((m) => m.key === e.module)).toBe(true);
    }
  });

  it('la validation rejette un objet vide si des champs sont obligatoires', () => {
    for (const e of spec.entities) {
      const required = e.fields.filter((f) => f.required && !f.auto);
      const r = entitySchema(e).safeParse({});
      expect(r.success).toBe(required.length === 0);
    }
  });
});
