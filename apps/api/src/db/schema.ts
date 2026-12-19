// Fichier généré par generator/generate.mjs à partir de la spec métier. Ne pas modifier à la main :
// ajoutez les tables spécifiques dans src/db/custom.ts.
import { boolean, date, index, integer, numeric, pgTable, text, timestamp, uniqueIndex, uuid, varchar, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { baseColumns } from './core.js';
export * from './core.js';
export * from './custom.js';

/** Produit */
export const tProduit = pgTable(
  'produit',
  {
  ...baseColumns(),
    code: varchar({ length: 255 }).notNull(),
    nom: varchar({ length: 255 }).notNull(),
    secteur: varchar({ length: 255 }),
    accroche: varchar({ length: 255 }),
    adresse: varchar({ length: 255 }),
    apiUrl: varchar({ length: 255 }),
    statut: varchar({ length: 40 }).notNull(),
    multiStructure: boolean().default(false),
    prixLicence: integer(),
    maintenanceAnnuelle: integer(),
    ordre: integer(),
  },
  (t) => [index().on(t.organisationId, t.createdAt), uniqueIndex().on(t.organisationId, t.code)],
);

/** Formule */
export const tFormule = pgTable(
  'formule',
  {
  ...baseColumns(),
    produitId: uuid().references((): AnyPgColumn => tProduit.id, { onDelete: 'restrict' }).notNull(),
    code: varchar({ length: 40 }).notNull(),
    nom: varchar({ length: 255 }).notNull(),
    prixMensuel: integer().notNull(),
    prixAnnuel: integer().notNull(),
    utilisateursMax: integer(),
    details: text(),
    actif: boolean().default(false),
  },
  (t) => [index().on(t.organisationId, t.createdAt), index().on(t.produitId), uniqueIndex().on(t.organisationId, t.produitId, t.code)],
);

/** Client */
export const tClient = pgTable(
  'client',
  {
  ...baseColumns(),
    nom: varchar({ length: 255 }).notNull(),
    type: varchar({ length: 40 }),
    contact: varchar({ length: 255 }),
    telephone: varchar({ length: 32 }),
    email: varchar({ length: 255 }),
    ville: varchar({ length: 255 }),
    niu: varchar({ length: 255 }),
    source: varchar({ length: 40 }),
    proprietaireId: varchar({ length: 255 }),
    notes: text(),
  },
  (t) => [index().on(t.organisationId, t.createdAt)],
);

/** Abonnement */
export const tAbonnement = pgTable(
  'abonnement',
  {
  ...baseColumns(),
    numero: varchar({ length: 255 }),
    clientId: uuid().references((): AnyPgColumn => tClient.id, { onDelete: 'restrict' }).notNull(),
    produitId: uuid().references((): AnyPgColumn => tProduit.id, { onDelete: 'restrict' }).notNull(),
    formuleId: uuid().references((): AnyPgColumn => tFormule.id, { onDelete: 'restrict' }).notNull(),
    etablissement: varchar({ length: 255 }).notNull(),
    slug: varchar({ length: 255 }).notNull(),
    statut: varchar({ length: 40 }).notNull(),
    cycle: varchar({ length: 40 }).notNull(),
    debut: date({ mode: 'string' }).notNull(),
    fin: date({ mode: 'string' }).notNull(),
    montant: integer(),
    synchroLe: timestamp({ withTimezone: true, mode: 'string' }),
    synchroErreur: text(),
  },
  (t) => [index().on(t.organisationId, t.createdAt), index().on(t.clientId), index().on(t.produitId), index().on(t.formuleId), uniqueIndex().on(t.organisationId, t.numero), uniqueIndex().on(t.organisationId, t.produitId, t.slug)],
);

/** Facture */
export const tFacture = pgTable(
  'facture',
  {
  ...baseColumns(),
    numero: varchar({ length: 255 }),
    clientId: uuid().references((): AnyPgColumn => tClient.id, { onDelete: 'restrict' }).notNull(),
    abonnementId: uuid().references((): AnyPgColumn => tAbonnement.id, { onDelete: 'restrict' }),
    licenceId: uuid().references((): AnyPgColumn => tLicence.id, { onDelete: 'restrict' }),
    objet: varchar({ length: 255 }).notNull(),
    montant: integer().notNull(),
    periodeMois: integer(),
    statut: varchar({ length: 40 }).notNull(),
    echeance: date({ mode: 'string' }),
    payeeLe: date({ mode: 'string' }),
  },
  (t) => [index().on(t.organisationId, t.createdAt), index().on(t.clientId), index().on(t.abonnementId), index().on(t.licenceId), uniqueIndex().on(t.organisationId, t.numero)],
);

/** Paiement */
export const tPaiement = pgTable(
  'paiement',
  {
  ...baseColumns(),
    numero: varchar({ length: 255 }),
    factureId: uuid().references((): AnyPgColumn => tFacture.id, { onDelete: 'restrict' }).notNull(),
    montant: integer().notNull(),
    methode: varchar({ length: 40 }).notNull(),
    telephone: varchar({ length: 32 }),
    reference: varchar({ length: 255 }),
    referenceExterne: varchar({ length: 255 }),
    statut: varchar({ length: 40 }).notNull(),
    date: timestamp({ withTimezone: true, mode: 'string' }),
    auteur: varchar({ length: 255 }),
  },
  (t) => [index().on(t.organisationId, t.createdAt), index().on(t.factureId), uniqueIndex().on(t.organisationId, t.numero)],
);

/** Licence */
export const tLicence = pgTable(
  'licence',
  {
  ...baseColumns(),
    numero: varchar({ length: 255 }),
    clientId: uuid().references((): AnyPgColumn => tClient.id, { onDelete: 'restrict' }).notNull(),
    produitId: uuid().references((): AnyPgColumn => tProduit.id, { onDelete: 'restrict' }).notNull(),
    cle: varchar({ length: 255 }),
    version: varchar({ length: 255 }),
    installation: varchar({ length: 255 }),
    achatLe: date({ mode: 'string' }).notNull(),
    montant: integer().notNull(),
    maintenanceJusquau: date({ mode: 'string' }),
    statut: varchar({ length: 40 }).notNull(),
    personnalisations: text(),
  },
  (t) => [index().on(t.organisationId, t.createdAt), index().on(t.clientId), index().on(t.produitId), uniqueIndex().on(t.organisationId, t.numero)],
);

/** Demande */
export const tDemande = pgTable(
  'demande',
  {
  ...baseColumns(),
    numero: varchar({ length: 255 }),
    type: varchar({ length: 40 }).notNull(),
    produitId: uuid().references((): AnyPgColumn => tProduit.id, { onDelete: 'restrict' }),
    nom: varchar({ length: 255 }).notNull(),
    organisation: varchar({ length: 255 }),
    telephone: varchar({ length: 32 }).notNull(),
    email: varchar({ length: 255 }),
    ville: varchar({ length: 255 }),
    message: text(),
    statut: varchar({ length: 40 }).notNull(),
    clientId: uuid().references((): AnyPgColumn => tClient.id, { onDelete: 'restrict' }),
    assigneA: varchar({ length: 255 }),
    rdv: timestamp({ withTimezone: true, mode: 'string' }),
    montantDevis: integer(),
    notes: text(),
  },
  (t) => [index().on(t.organisationId, t.createdAt), index().on(t.produitId), index().on(t.clientId), uniqueIndex().on(t.organisationId, t.numero)],
);

/** Ticket */
export const tTicket = pgTable(
  'ticket',
  {
  ...baseColumns(),
    numero: varchar({ length: 255 }),
    produitId: uuid().references((): AnyPgColumn => tProduit.id, { onDelete: 'restrict' }),
    etablissement: varchar({ length: 255 }),
    etablissementSlug: varchar({ length: 255 }),
    clientId: uuid().references((): AnyPgColumn => tClient.id, { onDelete: 'restrict' }),
    abonnementId: uuid().references((): AnyPgColumn => tAbonnement.id, { onDelete: 'restrict' }),
    objet: varchar({ length: 255 }).notNull(),
    description: text().notNull(),
    priorite: varchar({ length: 40 }).notNull(),
    statut: varchar({ length: 40 }).notNull(),
    origine: varchar({ length: 40 }),
    auteur: varchar({ length: 255 }),
    auteurEmail: varchar({ length: 255 }),
    aRepondre: boolean().default(false),
    dernierMessage: timestamp({ withTimezone: true, mode: 'string' }),
    reponse: text(),
  },
  (t) => [index().on(t.organisationId, t.createdAt), index().on(t.produitId), index().on(t.clientId), index().on(t.abonnementId), uniqueIndex().on(t.organisationId, t.numero)],
);

/** Article d’aide */
export const tArticle = pgTable(
  'article',
  {
  ...baseColumns(),
    titre: varchar({ length: 255 }).notNull(),
    produitId: uuid().references((): AnyPgColumn => tProduit.id, { onDelete: 'restrict' }),
    categorie: varchar({ length: 40 }).notNull(),
    resume: varchar({ length: 255 }),
    contenu: text().notNull(),
    motsCles: varchar({ length: 255 }),
    publie: boolean().default(false),
    ordre: integer(),
  },
  (t) => [index().on(t.organisationId, t.createdAt), index().on(t.produitId)],
);

/** Communication */
export const tCommunication = pgTable(
  'communication',
  {
  ...baseColumns(),
    objet: varchar({ length: 255 }).notNull(),
    canal: varchar({ length: 40 }).notNull(),
    cible: varchar({ length: 40 }).notNull(),
    clientId: uuid().references((): AnyPgColumn => tClient.id, { onDelete: 'restrict' }),
    produitId: uuid().references((): AnyPgColumn => tProduit.id, { onDelete: 'restrict' }),
    corps: text().notNull(),
    automatique: varchar({ length: 40 }),
    statut: varchar({ length: 40 }).notNull(),
    envoyeLe: timestamp({ withTimezone: true, mode: 'string' }),
    destinataires: integer(),
    auteur: varchar({ length: 255 }),
  },
  (t) => [index().on(t.organisationId, t.createdAt), index().on(t.clientId), index().on(t.produitId)],
);

/** Correspondance nom d’entité → table, utilisée par le CRUD générique. */
export const entityTables = {
  Produit: tProduit,
  Formule: tFormule,
  Client: tClient,
  Abonnement: tAbonnement,
  Facture: tFacture,
  Paiement: tPaiement,
  Licence: tLicence,
  Demande: tDemande,
  Ticket: tTicket,
  Article: tArticle,
  Communication: tCommunication,
} as const;
