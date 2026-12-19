// Tables spécifiques au produit (hors CRUD générique). Fichier conservé par le générateur.
import { boolean, index, pgTable, text, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';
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
