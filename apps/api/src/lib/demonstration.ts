/**
 * Données de démonstration d'une structure : quelques fiches crédibles (noms, villes, quartiers, montants
 * camerounais) pour chaque entité du produit, dans l'ordre des dépendances, en passant par les mêmes gardes
 * métier que les écrans. Une fiche refusée par une garde est simplement sautée.
 *
 * Un produit peut fournir ses propres fiches (custom/demonstration.ts → `fiches`) : elles passent avant
 * le générateur, et une référence s'écrit { ref: 'Entite', i: 0 } (la i-ème fiche créée de cette entité).
 */
import { and, eq } from 'drizzle-orm';
import type { AnyPgColumn, PgTable } from 'drizzle-orm/pg-core';
import type { Request } from 'express';
import { entitySchema, spec, type EntitySpec, type FieldSpec } from '@ibconsole/shared';
import type { Db } from '../db/client.js';
import { journal } from '../db/core.js';
import { entityTables } from '../db/schema.js';
import { entityGuards } from '../routes/guards.js';
import { nextNumber } from './numbering.js';
import * as perso from '../db/demonstration.js';

const PRENOMS = ['Aïcha', 'Paul', 'Brigitte', 'Jean', 'Mireille', 'Samuel', 'Clarisse', 'Hervé', 'Nadège', 'Ibrahim', 'Estelle', 'Rodrigue', 'Linda', 'Boris', 'Carine', 'Moussa'];
const NOMS = ['Ateba', 'Ndi', 'Bello', 'Mbarga', 'Ngono', 'Fotso', 'Tchamba', 'Essomba', 'Kamga', 'Nkoulou', 'Abena', 'Djoumessi', 'Moukoko', 'Hamadou', 'Owona', 'Talla'];
const VILLES = ['Douala', 'Yaoundé', 'Bafoussam', 'Garoua', 'Bamenda', 'Kribi', 'Limbé', 'Ngaoundéré'];
const QUARTIERS = ['Akwa', 'Bonapriso', 'Bonamoussadi', 'Makepe', 'Bastos', 'Mvog-Ada', 'Biyem-Assi', 'Deido', 'Logpom', 'Essos'];

export type Fiche = Record<string, unknown>;
export interface Bilan { crees: Record<string, number>; sautes: Record<string, string> }

const pris = <T>(xs: readonly T[], n: number) => xs[n % xs.length]!;
const jour = (decalage: number) => { const d = new Date(Date.now() + decalage * 86_400_000); return d.toISOString().slice(0, 10); };

/** Une personne est une entité qui porte un prénom, ou dont le nom évoque une personne. */
const estPersonne = (e: EntitySpec) => e.fields.some((f) => /^prenom/i.test(f.name)) || /(patient|élève|eleve|membre|locataire|propri|client|employ|chauffeur|bénéficiaire|beneficiaire|parent|correspondant|contact|enseignant|médecin|medecin|personnel|fidèle)/i.test(`${e.label} ${e.name}`);

function valeur(e: EntitySpec, f: FieldSpec, n: number): unknown {
  const nom = f.name.toLowerCase();
  const p = pris(PRENOMS, n), np = pris(NOMS, n * 3 + 1);
  switch (f.type) {
    case 'phone': return `+237 6${pris(['77', '90', '55', '99', '82', '70'], n)} ${String(100 + ((n * 37) % 900))} ${String(100 + ((n * 53) % 900))}`;
    case 'email': return `${p}.${np}`.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase() + '@exemple.cm';
    case 'bool': return n % 3 === 0;
    case 'decimal': return Math.round((1 + (n % 9) * 1.5) * 10) / 10;
    case 'int': return /annee|année/.test(nom) ? 2026 : /coef/.test(nom) ? 1 + (n % 4) : /(capacit|place|lit)/.test(nom) ? 2 + (n % 3) : 1 + ((n * 7) % 20);
    case 'money': return /(loyer|salaire|caution)/.test(nom) ? 50_000 + (n % 6) * 25_000 : /(prix|tarif|montant|cout|coût|frais)/.test(nom) ? 2_500 * (1 + ((n * 7) % 40)) : 1_000 * (1 + (n % 50));
    case 'date': return /naiss/.test(nom) ? `${1975 + ((n * 7) % 40)}-0${1 + (n % 9)}-1${n % 9}` : /(fin|echeance|échéance|depart|départ|sortie|retour|limite)/.test(nom) ? jour(10 + (n % 20)) : jour(-(n % 20));
    case 'datetime': return new Date(Date.now() - (n % 10) * 3_600_000 * 7).toISOString();
    case 'enum': return /statut|etat|état/.test(nom) ? f.values![0] : pris(f.values!, n);
    case 'text': return /(adresse)/.test(nom) ? `${pris(QUARTIERS, n)}, ${pris(VILLES, n)}` : `Fiche de démonstration ${n} : à modifier ou supprimer librement.`;
    case 'string': {
      if (/^prenom/.test(nom)) return p;
      if (/^nom/.test(nom) && estPersonne(e) && e.fields.some((x) => /^prenom/i.test(x.name))) return np;
      if (/^nom$|^nom_?complet|^name$/.test(nom) && estPersonne(e)) return `${p} ${np}`;
      if (/ville/.test(nom)) return pris(VILLES, n);
      if (/quartier/.test(nom)) return pris(QUARTIERS, n);
      if (/adresse/.test(nom)) return `${pris(QUARTIERS, n)}, ${pris(VILLES, n)}`;
      if (/(niu|matricule|reference|référence|code|immatriculation|plaque)/.test(nom)) return `${nom.slice(0, 3).toUpperCase()}-${String(1000 + n)}`;
      if (/(nom|libelle|libellé|titre|designation|désignation|intitule|intitulé|objet)/.test(nom)) return `${e.label} ${n}`;
      return `${f.label} ${n}`;
    }
    default: return undefined;
  }
}

/** Entités dans l'ordre des dépendances (une référence est créée avant ce qui la cite). */
function ordre(): EntitySpec[] {
  const vu = new Set<string>(); const out: EntitySpec[] = [];
  const visiter = (e: EntitySpec, pile: Set<string>) => {
    if (vu.has(e.name) || pile.has(e.name)) return;
    pile.add(e.name);
    for (const f of e.fields) if (f.type === 'ref' && f.ref !== e.name) { const c = spec.entities.find((x) => x.name === f.ref); if (c) visiter(c, pile); }
    vu.add(e.name); out.push(e);
  };
  for (const e of spec.entities) visiter(e, new Set());
  return out;
}

/**
 * `seulement` : ne compléter que ces entités (celles qu'une version précédente avait sautées) ; les références
 * pointent alors vers les fiches déjà présentes dans la structure, dans leur ordre de création.
 */
export async function semerDemonstration(db: Db, org: { id: string; slug: string; nom: string }, parEntite = 4, seulement?: string[]): Promise<Bilan> {
  const req = { org: { id: org.id, slug: org.slug, nom: org.nom, role: 'ADMIN' }, user: { id: 'demonstration', name: 'Démonstration', email: null, roles: ['ADMIN'] } } as unknown as Request;
  const ids: Record<string, string[]> = {};
  const bilan: Bilan = { crees: {}, sautes: {} };
  const fichesPerso = (perso as { fiches?: Record<string, Fiche[]> }).fiches ?? {};

  async function creer(e: EntitySpec, brut: Fiche) {
    const table = (entityTables as Record<string, PgTable>)[e.name];
    if (!table) return;
    const corps: Fiche = {};
    for (const [k, v] of Object.entries(brut)) {
      if (v && typeof v === 'object' && 'ref' in (v as object)) { const r = v as { ref: string; i: number }; corps[k] = ids[r.ref]?.[r.i % Math.max(1, ids[r.ref]?.length ?? 1)]; }
      else corps[k] = v;
    }
    try {
      const data = entitySchema(e).parse(corps) as Fiche;
      await entityGuards[e.name]?.({ db, req, op: 'create', data });
      const [row] = await db.transaction(async (tx) => {
        for (const f of e.fields) if (f.auto && (data[f.name] === undefined || data[f.name] === null)) data[f.name] = await nextNumber(tx, org.id, `${e.name}.${f.name}`, f.auto);
        return (await tx.insert(table).values({ ...data, organisationId: org.id, createdBy: 'demonstration' } as never).returning()) as Array<{ id: string }>;
      });
      (ids[e.name] ??= []).push(row!.id);
      bilan.crees[e.name] = (bilan.crees[e.name] ?? 0) + 1;
    } catch (err) {
      bilan.sautes[e.name] = err instanceof Error ? err.message.slice(0, 200) : String(err);
    }
  }

  if (seulement?.length) {
    for (const e of spec.entities) {
      const table = (entityTables as unknown as Record<string, PgTable & { id: AnyPgColumn; organisationId: AnyPgColumn; createdAt: AnyPgColumn }>)[e.name];
      if (!table) continue;
      const lignes = (await db.select({ id: table.id }).from(table as PgTable).where(eq(table.organisationId, org.id)).orderBy(table.createdAt)) as Array<{ id: string }>;
      ids[e.name] = lignes.map((l) => l.id);
    }
    for (const nom of seulement) ids[nom] = [];
  }

  let n = 0;
  for (const e of ordre()) {
    if (seulement?.length && !seulement.includes(e.name)) continue;
    if (fichesPerso[e.name]) { for (const f of fichesPerso[e.name]!) await creer(e, f); continue; }
    for (let k = 0; k < parEntite; k++) {
      n += 1;
      const fiche: Fiche = {};
      for (const f of e.fields) {
        if (f.auto || f.confidentiel) continue;
        if (f.type === 'ref') { if (ids[f.ref!]?.length && f.ref !== e.name) fiche[f.name] = { ref: f.ref!, i: k }; continue; }
        const v = valeur(e, f, n);
        if (v !== undefined && (f.required || k % 4 !== 3)) fiche[f.name] = v;
      }
      await creer(e, fiche);
    }
  }
  await db.insert(journal).values({ organisationId: org.id, userId: 'demonstration', action: 'CREATE', entite: 'Demonstration', entiteId: org.id, details: { crees: bilan.crees, sautes: Object.keys(bilan.sautes) } });
  return bilan;
}

/** Une structure a-t-elle déjà reçu ses données de démonstration ? */
export async function dejaSemee(db: Db, orgId: string) {
  const [x] = await db.select({ id: journal.id }).from(journal).where(and(eq(journal.organisationId, orgId), eq(journal.entite, 'Demonstration'))).limit(1);
  return !!x;
}
