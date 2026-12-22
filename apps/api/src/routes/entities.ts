/**
 * CRUD générique des entités métier décrites dans la spec du produit.
 * - toujours filtré sur l'organisation courante (isolation des locataires) ;
 * - validation zod dérivée de la spec ;
 * - contrôle des rôles en lecture (spec `read`) et en écriture, champs confidentiels retirés des réponses ;
 * - chaque écriture est tracée dans le journal.
 * Les écrans spécifiques (caisse, bulletin, planning…) ajoutent leurs propres routes à côté.
 */
import { Router } from 'express';
import { and, asc, count, desc, eq, ilike, inArray, isNull, or, type SQL } from 'drizzle-orm';
import type { PgColumn, PgTable } from 'drizzle-orm/pg-core';
import { z } from 'zod';
import { champVisible, entitySchema, filtrerChamps, getEntity, peutLire, spec, voitConfidentiel, type EntitySpec } from '@ibconsole/shared';
import type { Request } from 'express';
import type { Db } from '../db/client.js';
import { journal } from '../db/core.js';
import { entityTables } from '../db/schema.js';
import { canWrite } from '../tenancy/tenant.js';
import { HttpError } from '../lib/http.js';
import { nextNumber } from '../lib/numbering.js';
import { entityGuards } from './guards.js';

type Cols = Record<string, PgColumn> & { id: PgColumn; organisationId: PgColumn; createdAt: PgColumn; updatedAt: PgColumn };

function resolve(name: string): { entity: EntitySpec; table: PgTable; cols: Cols } {
  const entity = getEntity(name);
  const table = (entityTables as Record<string, PgTable>)[name];
  if (!entity || !table) throw new HttpError(404, 'Entité inconnue');
  return { entity, table, cols: table as unknown as Cols };
}

/** Lecture autorisée pour le rôle de la requête, sinon 403. */
function exigerLecture(entity: EntitySpec, req: Request) {
  if (!peutLire(entity, req.org?.role)) throw new HttpError(403, 'Accès réservé');
}
/** Refuse l'écriture d'un champ confidentiel par un rôle qui ne le voit pas. */
function exigerChampsAutorises(entity: EntitySpec, req: Request, body: unknown) {
  if (voitConfidentiel(entity, req.org?.role) || !body || typeof body !== 'object') return;
  const interdit = entity.fields.find((f) => f.confidentiel && f.name in (body as object));
  if (interdit) throw new HttpError(403, `Champ réservé : ${interdit.label}`);
}
const visible = <T extends Record<string, unknown>>(entity: EntitySpec, req: Request, row: T) => filtrerChamps(entity, row, req.org?.role);

const listQuery = z.object({
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(25),
  sort: z.string().optional(),
  dir: z.enum(['asc', 'desc']).default('desc'),
  ids: z.string().optional(),
}).loose();

export function entitiesRouter(db: Db) {
  const r = Router();

  r.get('/:entity', async (req, res) => {
    const { entity, table, cols } = resolve(req.params.entity);
    exigerLecture(entity, req);
    const q = listQuery.parse(req.query);
    const where: SQL[] = [eq(cols.organisationId, req.org!.id)];
    const role = req.org?.role;
    if (q.q) {
      const searchable = entity.fields.filter((f) => f.search && champVisible(entity, f, role));
      if (searchable.length) where.push(or(...searchable.map((f) => ilike(cols[f.name]!, `%${q.q}%`)))!);
    }
    if (q.ids) where.push(inArray(cols.id, q.ids.split(',').slice(0, 200)));
    // Filtres exacts : ?f.classeId=…&f.statut=INSCRIT (champs de la spec uniquement ; « null » = vide)
    for (const [k, v] of Object.entries(req.query)) {
      const field = k.startsWith('f.') ? entity.fields.find((x) => x.name === k.slice(2) && champVisible(entity, x, role)) : undefined;
      if (field && typeof v === 'string') where.push(v === 'null' ? isNull(cols[field.name]!) : eq(cols[field.name]!, entitySchema(entity, true).shape[field.name]!.parse(v) as never));
    }
    const sortCol = q.sort && entity.fields.some((f) => f.name === q.sort && champVisible(entity, f, role)) ? cols[q.sort]! : cols.createdAt;
    const filter = and(...where);
    const [rows, [total]] = await Promise.all([
      db.select().from(table).where(filter).orderBy(q.dir === 'asc' ? asc(sortCol) : desc(sortCol)).limit(q.pageSize).offset((q.page - 1) * q.pageSize),
      db.select({ n: count() }).from(table).where(filter),
    ]);
    res.json({ data: rows.map((x) => visible(entity, req, x as Record<string, unknown>)), total: total?.n ?? 0, page: q.page, pageSize: q.pageSize });
  });

  r.get('/:entity/:id', async (req, res) => {
    const { entity, table, cols } = resolve(req.params.entity);
    exigerLecture(entity, req);
    const [row] = await db.select().from(table).where(and(eq(cols.id, req.params.id), eq(cols.organisationId, req.org!.id))).limit(1);
    if (!row) throw new HttpError(404, 'Introuvable');
    res.json(visible(entity, req, row as Record<string, unknown>));
  });

  r.post('/:entity', async (req, res) => {
    const { entity, table } = resolve(req.params.entity);
    if (!canWrite(req.org!.role, entity.write ?? [spec.roles[0]!])) throw new HttpError(403, 'Accès refusé');
    exigerChampsAutorises(entity, req, req.body);
    const data = entitySchema(entity).parse(req.body);
    await entityGuards[entity.name]?.({ db, req, op: 'create', data });
    const [row] = await db.transaction(async (tx) => {
      // Champs auto-numérotés laissés vides : numéro attribué dans la même transaction
      for (const f of entity.fields) {
        if (f.auto && (data[f.name] === undefined || data[f.name] === null)) {
          data[f.name] = await nextNumber(tx, req.org!.id, `${entity.name}.${f.name}`, f.auto);
        }
      }
      return (await tx
        .insert(table)
        .values({ ...data, organisationId: req.org!.id, createdBy: req.user!.id } as never)
        .returning()) as Array<{ id: string }>;
    });
    await db.insert(journal).values({ organisationId: req.org!.id, userId: req.user!.id, action: 'CREATE', entite: entity.name, entiteId: row!.id });
    res.status(201).json(visible(entity, req, row as Record<string, unknown>));
  });

  r.patch('/:entity/:id', async (req, res) => {
    const { entity, table, cols } = resolve(req.params.entity);
    if (!canWrite(req.org!.role, entity.write ?? [spec.roles[0]!])) throw new HttpError(403, 'Accès refusé');
    exigerChampsAutorises(entity, req, req.body);
    const data = entitySchema(entity, true).parse(req.body);
    await entityGuards[entity.name]?.({ db, req, op: 'update', id: req.params.id, data });
    const [row] = await db
      .update(table)
      .set({ ...data, updatedAt: new Date().toISOString() } as never)
      .where(and(eq(cols.id, req.params.id), eq(cols.organisationId, req.org!.id)))
      .returning();
    if (!row) throw new HttpError(404, 'Introuvable');
    // Journal : pas de contenu confidentiel recopié dans l'audit, seulement les noms des champs modifiés
    const details = entity.fields.some((f) => f.confidentiel) || entity.read?.length ? { champs: Object.keys(data) } : data;
    await db.insert(journal).values({ organisationId: req.org!.id, userId: req.user!.id, action: 'UPDATE', entite: entity.name, entiteId: req.params.id, details });
    res.json(visible(entity, req, row as Record<string, unknown>));
  });

  r.delete('/:entity/:id', async (req, res) => {
    const { entity, table, cols } = resolve(req.params.entity);
    if (!canWrite(req.org!.role, entity.write ?? [spec.roles[0]!])) throw new HttpError(403, 'Accès refusé');
    await entityGuards[entity.name]?.({ db, req, op: 'delete', id: req.params.id });
    const [row] = await db.delete(table).where(and(eq(cols.id, req.params.id), eq(cols.organisationId, req.org!.id))).returning();
    if (!row) throw new HttpError(404, 'Introuvable');
    const sensible = entity.fields.some((f) => f.confidentiel) || !!entity.read?.length;
    await db.insert(journal).values({ organisationId: req.org!.id, userId: req.user!.id, action: 'DELETE', entite: entity.name, entiteId: req.params.id, details: sensible ? null : row });
    res.status(204).end();
  });

  return r;
}

/** Compteurs du tableau de bord (une requête par entité, en parallèle). */
export function statsRouter(db: Db) {
  const r = Router();
  r.get('/', async (req, res) => {
    const entries = await Promise.all(
      spec.entities.filter((e) => peutLire(e, req.org?.role)).map(async (e) => {
        const { table, cols } = resolve(e.name);
        const [c] = await db.select({ n: count() }).from(table).where(eq(cols.organisationId, req.org!.id));
        return [e.name, c?.n ?? 0] as const;
      }),
    );
    // Activité récente : seulement les entités lisibles par ce rôle, sans le détail des modifications
    const lisibles = [...spec.entities.filter((e) => peutLire(e, req.org?.role)).map((e) => e.name)];
    const recent = lisibles.length
      ? await db.select({ id: journal.id, action: journal.action, entite: journal.entite, entiteId: journal.entiteId, userId: journal.userId, createdAt: journal.createdAt }).from(journal).where(and(eq(journal.organisationId, req.org!.id), inArray(journal.entite, lisibles))).orderBy(desc(journal.createdAt)).limit(10)
      : [];
    res.json({ counts: Object.fromEntries(entries), recent });
  });
  return r;
}
