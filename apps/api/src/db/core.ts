/**
 * Tables communes à tous les produits IBTech : organisations (locataires), membres, journal d'audit, paiements.
 * Les colonnes sont en camelCase côté TypeScript et en snake_case en base (option `casing`).
 */
import { sql } from 'drizzle-orm';
import { boolean, date, index, integer, primaryKey, jsonb, pgTable, text, timestamp, uniqueIndex, uuid, varchar } from 'drizzle-orm/pg-core';

export const organisations = pgTable('organisations', {
  id: uuid().primaryKey().defaultRandom(),
  slug: varchar({ length: 63 }).notNull().unique(),
  nom: varchar({ length: 160 }).notNull(),
  ville: varchar({ length: 120 }),
  telephone: varchar({ length: 32 }),
  devise: varchar({ length: 3 }).notNull().default('XAF'),
  langue: varchar({ length: 2 }).notNull().default('fr'),
  actif: boolean().notNull().default(true),
  createdAt: timestamp({ withTimezone: true, mode: 'string' }).notNull().defaultNow(),
  /** Identité de la structure : affichée dans l'application et sur ses documents (réglée par la console ou par la direction). */
  sigle: varchar({ length: 40 }),
  adresse: varchar({ length: 240 }),
  email: varchar({ length: 160 }),
  siteWeb: varchar({ length: 200 }),
  niu: varchar({ length: 40 }),
  logo: text(),
  couleur: varchar({ length: 7 }),
  /**
   * Abonnement tenu par IBTech Console (null = structure hors abonnement : licence installée, structure IBTech…).
   * ESSAI | ACTIF | EN_RETARD | SUSPENDU | RESILIE ; au-delà de la fin + 7 jours de grâce, la structure passe en lecture seule.
   */
  abonnementStatut: varchar({ length: 20 }),
  abonnementFin: date({ mode: 'string' }),
  abonnementFormule: varchar({ length: 40 }),
  utilisateursMax: integer(),
});

export const membres = pgTable(
  'membres',
  {
    id: uuid().primaryKey().defaultRandom(),
    organisationId: uuid().notNull().references(() => organisations.id, { onDelete: 'cascade' }),
    /** `sub` IBKeys ; null tant que l'invité ne s'est pas connecté. */
    userId: varchar({ length: 64 }),
    email: varchar({ length: 255 }).notNull(),
    nom: varchar({ length: 160 }),
    role: varchar({ length: 40 }).notNull(),
    actif: boolean().notNull().default(true),
    createdAt: timestamp({ withTimezone: true, mode: 'string' }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex().on(t.organisationId, t.email), index().on(t.userId)],
);

export const journal = pgTable(
  'journal',
  {
    id: uuid().primaryKey().defaultRandom(),
    organisationId: uuid().notNull().references(() => organisations.id, { onDelete: 'cascade' }),
    userId: varchar({ length: 64 }).notNull(),
    action: varchar({ length: 20 }).notNull(),
    entite: varchar({ length: 60 }).notNull(),
    entiteId: uuid(),
    details: jsonb(),
    createdAt: timestamp({ withTimezone: true, mode: 'string' }).notNull().defaultNow(),
  },
  (t) => [index().on(t.organisationId, t.createdAt)],
);

export const paiements = pgTable(
  'paiements',
  {
    id: uuid().primaryKey().defaultRandom(),
    organisationId: uuid().notNull().references(() => organisations.id, { onDelete: 'cascade' }),
    montant: integer().notNull(),
    methode: varchar({ length: 20 }).notNull(), // MTN_MOMO | ORANGE_MONEY | ESPECES | VIREMENT | CARTE
    statut: varchar({ length: 20 }).notNull().default('EN_ATTENTE'), // EN_ATTENTE | REUSSI | ECHOUE | ANNULE
    telephone: varchar({ length: 32 }),
    reference: varchar({ length: 120 }),
    referenceExterne: varchar({ length: 120 }),
    objetType: varchar({ length: 60 }),
    objetId: uuid(),
    /** Contexte métier libre (ex. frais visé par un paiement mobile). */
    donnees: jsonb(),
    createdBy: varchar({ length: 64 }),
    createdAt: timestamp({ withTimezone: true, mode: 'string' }).notNull().defaultNow(),
  },
  (t) => [index().on(t.organisationId, t.createdAt), uniqueIndex().on(t.referenceExterne).where(sql`reference_externe is not null`)],
);

/** Compteurs de numérotation (factures, reçus, matricules…), atomiques par organisation. */
export const compteurs = pgTable(
  'compteurs',
  {
    organisationId: uuid().notNull().references(() => organisations.id, { onDelete: 'cascade' }),
    cle: varchar({ length: 120 }).notNull(),
    valeur: integer().notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.organisationId, t.cle] })],
);

/** Colonnes présentes sur toutes les tables métier. */
export const baseColumns = () => ({
  id: uuid().primaryKey().defaultRandom(),
  organisationId: uuid().notNull().references(() => organisations.id, { onDelete: 'cascade' }),
  createdBy: varchar({ length: 64 }),
  createdAt: timestamp({ withTimezone: true, mode: 'string' }).notNull().defaultNow(),
  updatedAt: timestamp({ withTimezone: true, mode: 'string' }).notNull().defaultNow(),
});
