/**
 * Règles d'accès en lecture, partagées par l'API (filtrage) et le web (menus, formulaires).
 * - read : qui peut lire l'entité (absent = tout membre) ;
 * - champs confidentiels : réservés aux rôles `confidentiel` de l'entité.
 * L'administrateur de la plateforme ne contourne pas ces règles : il n'est pas soignant.
 */
import type { EntitySpec, FieldSpec } from './types.js';

export function peutLire(entity: EntitySpec, role: string | undefined): boolean {
  if (!entity.read?.length) return true;
  return !!role && entity.read.includes(role);
}

export function voitConfidentiel(entity: EntitySpec, role: string | undefined): boolean {
  const roles = entity.confidentiel ?? entity.read ?? entity.write ?? [];
  return !!role && (roles.length === 0 || roles.includes(role));
}

export function champVisible(entity: EntitySpec, field: FieldSpec, role: string | undefined): boolean {
  return !field.confidentiel || voitConfidentiel(entity, role);
}

/** Retire d'un enregistrement les champs que ce rôle ne doit pas voir. */
export function filtrerChamps<T extends Record<string, unknown>>(entity: EntitySpec, row: T, role: string | undefined): T {
  if (voitConfidentiel(entity, role) || !entity.fields.some((f) => f.confidentiel)) return row;
  const copie: Record<string, unknown> = { ...row };
  for (const f of entity.fields) if (f.confidentiel) delete copie[f.name];
  return copie as T;
}
