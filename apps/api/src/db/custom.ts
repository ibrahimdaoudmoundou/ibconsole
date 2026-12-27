// Tables spécifiques au produit (hors CRUD générique). Fichier conservé par le générateur.
import { sql } from 'drizzle-orm';
import { boolean, index, pgTable, text, timestamp, uniqueIndex, uuid, varchar } from 'drizzle-orm/pg-core';
import { organisations } from './core.js';
import { tTicket } from './schema.js';

/**
 * Fil d'échange d'un ticket d'assistance : messages du client (depuis son application ou son espace)
 * et réponses d'IBTech. `interne` = note de l'équipe IBTech, jamais montrée au client.
 */
export const ticketMessages = pgTable('ticket_messages', {
  id: uuid().primaryKey().defaultRandom(),
  organisationId: uuid().notNull().references(() => organisations.id, { onDelete: 'cascade' }),
  ticketId: uuid().notNull().references(() => tTicket.id, { onDelete: 'cascade' }),
  deIbtech: boolean().notNull().default(false),
  interne: boolean().notNull().default(false),
  auteur: varchar({ length: 160 }).notNull(),
  texte: text().notNull(),
  /** MESSAGE, APPEL (invitation à un appel audio/vidéo avec partage d'écran) ou PRISE_EN_MAIN (assistance à distance). */
  genre: varchar({ length: 20 }).notNull().default('MESSAGE'),
  /** Lien de l'appel ou de l'agent d'assistance à distance. */
  lien: text(),
  createdAt: timestamp({ withTimezone: true, mode: 'string' }).notNull().defaultNow(),
}, (t) => [index('ticket_messages_ticket_idx').on(t.ticketId, t.createdAt)]);

/**
 * Demandes d'essai gratuit déposées sur la vitrine (sans compte). Rien n'est créé tant qu'un responsable
 * d'IBTech n'a pas validé : à la validation, la console crée le compte IBKeys (l'e-mail d'IBKeys permet à la
 * personne de définir son mot de passe), l'abonnement d'essai, la structure et son adresse <slug>.<produit>.ibtech.click.
 */
export const demandesEssai = pgTable('demandes_essai', {
  id: uuid().primaryKey().defaultRandom(),
  organisationId: uuid().notNull().references(() => organisations.id, { onDelete: 'cascade' }),
  numero: varchar({ length: 40 }).notNull(),
  produit: varchar({ length: 40 }).notNull(),
  formule: varchar({ length: 20 }).notNull().default('PRO'),
  etablissement: varchar({ length: 160 }).notNull(),
  slug: varchar({ length: 63 }).notNull(),
  typeStructure: varchar({ length: 40 }),
  ville: varchar({ length: 120 }),
  nom: varchar({ length: 160 }).notNull(),
  email: varchar({ length: 255 }).notNull(),
  telephone: varchar({ length: 32 }).notNull(),
  message: text(),
  /** EN_ATTENTE, VALIDEE, REFUSEE */
  statut: varchar({ length: 20 }).notNull().default('EN_ATTENTE'),
  motif: text(),
  traitePar: varchar({ length: 160 }),
  traiteLe: timestamp({ withTimezone: true, mode: 'string' }),
  compteIbkeys: varchar({ length: 64 }),
  abonnementId: uuid(),
  erreur: text(),
  ip: varchar({ length: 64 }),
  createdAt: timestamp({ withTimezone: true, mode: 'string' }).notNull().defaultNow(),
}, (t) => [
  index('demandes_essai_statut_idx').on(t.organisationId, t.statut, t.createdAt),
  // Une adresse ne peut être demandée qu'une fois tant que la demande n'est pas refusée
  uniqueIndex('demandes_essai_adresse_uq').on(t.produit, t.slug).where(sql`statut <> 'REFUSEE'`),
]);
