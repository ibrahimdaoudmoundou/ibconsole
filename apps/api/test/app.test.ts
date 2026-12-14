import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { entitySchema, spec } from '@ibconsole/shared';
import { createApp } from '../src/app.js';
import type { Db } from '../src/db/client.js';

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
