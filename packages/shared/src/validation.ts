import { z } from 'zod';
import type { EntitySpec, FieldSpec } from './types.js';

export const normalizeTimestamp = (s: string) => s.trim().replace(' ', 'T').replace(/([+-]\d\d)$/, '$1:00');

const phone =z.string().trim().regex(/^\+?[0-9 ]{8,16}$/, 'Numéro de téléphone invalide');

function fieldSchema(f: FieldSpec): z.ZodTypeAny {
  switch (f.type) {
    case 'string': return z.string().trim().max(255);
    case 'text': return z.string().max(20_000);
    case 'phone': return phone;
    case 'email': return z.email();
    case 'int': return z.coerce.number().int();
    case 'money': return z.coerce.number().int().min(0); // FCFA : pas de sous-unité
    case 'decimal': return z.coerce.number();
    case 'bool': return z.coerce.boolean();
    case 'date':
      // Format AAAA-MM-JJ et date réelle (refuse le 31/02)
      return z.iso.date().refine((s) => new Date(s + 'T00:00:00Z').toISOString().startsWith(s), 'Date invalide');
    case 'datetime':
      // Accepte l'ISO du navigateur comme le format renvoyé par PostgreSQL ("2026-11-10 12:00:00+00")
      return z
        .preprocess((v) => (typeof v === 'string' ? normalizeTimestamp(v) : v), z.coerce.date())
        .refine((d) => !Number.isNaN(d.getTime()), 'Date invalide')
        .transform((d) => d.toISOString());
    case 'enum': return z.enum((f.values ?? []) as [string, ...string[]]);
    case 'ref': return z.uuid();
  }
}

/** Schéma de création (partial = true pour les mises à jour). Les chaînes vides deviennent null. */
export function entitySchema(entity: EntitySpec, partial = false) {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const f of entity.fields) {
    const base = z.preprocess((v) => (v === '' ? null : v), fieldSchema(f).nullable());
    shape[f.name] = f.required && !partial && !f.auto ? z.preprocess((v) => (v === '' ? undefined : v), fieldSchema(f)) : base.optional();
  }
  return z.object(shape).strict();
}
