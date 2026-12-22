/**
 * Multi-structure : chaque requête métier porte l'en-tête `X-Organisation: <slug>`.
 * On vérifie que l'utilisateur est membre actif de cette organisation (ou ADMIN plateforme).
 * Toutes les requêtes métier filtrent ensuite sur `req.org.id`.
 */
import type { RequestHandler } from 'express';
import { and, eq } from 'drizzle-orm';
import type { Db } from '../db/client.js';
import { membres, organisations } from '../db/core.js';
import { spec } from '@ibconsole/shared';
import { PLATFORM_ADMIN } from '../auth/ibkeys.js';
import { etatAbonnement, type Abonnement } from '../lib/abonnement.js';

export interface OrgContext {
  id: string;
  slug: string;
  nom: string;
  /** Rôle de l'utilisateur dans cette organisation (rôle local, sinon rôle IBKeys). */
  role: string;
  /** Abonnement tenu par IBTech Console (statut null : structure hors abonnement). */
  abonnement: Abonnement;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      org?: OrgContext;
    }
  }
}

export function requireOrganisation(db: Db): RequestHandler {
  return async (req, res, next) => {
    const slug = String(req.headers['x-organisation'] ?? '').trim();
    if (!slug) return res.status(400).json({ error: 'Organisation non précisée (en-tête X-Organisation)' });
    const user = req.user!;
    const [org] = await db.select().from(organisations).where(eq(organisations.slug, slug)).limit(1);
    if (!org || !org.actif) return res.status(404).json({ error: 'Organisation introuvable' });

    const abonnement = { statut: org.abonnementStatut, fin: org.abonnementFin, formule: org.abonnementFormule, utilisateursMax: org.utilisateursMax };
    if (user.roles.includes(PLATFORM_ADMIN)) {
      req.org = { id: org.id, slug: org.slug, nom: org.nom, role: PLATFORM_ADMIN, abonnement };
      return next();
    }
    const [m] = await db
      .select()
      .from(membres)
      .where(and(eq(membres.organisationId, org.id), eq(membres.userId, user.id), eq(membres.actif, true)))
      .limit(1);
    if (!m) return res.status(403).json({ error: "Vous n'êtes pas membre de cette organisation" });
    req.org = { id: org.id, slug: org.slug, nom: org.nom, role: m.role, abonnement };
    next();
  };
}

/**
 * Abonnement échu (au-delà de la grâce), suspendu ou résilié : la structure reste consultable,
 * mais toute écriture est refusée (402) jusqu'au renouvellement dans IBTech Console. ADMIN plateforme passe.
 */
export const controleAbonnement: RequestHandler = (req, res, next) => {
  if (req.method === 'GET' || req.method === 'HEAD' || req.org?.role === PLATFORM_ADMIN) return next();
  if (etatAbonnement(req.org?.abonnement).bloque) {
    return res.status(402).json({ error: 'Abonnement expiré : la structure est en lecture seule. Renouvelez-le depuis IBTech Console.', code: 'ABONNEMENT' });
  }
  next();
};

/** Le rôle local dans l'organisation prime ; ADMIN plateforme passe toujours. */
/** Refus par défaut (TSH-001 §3.2) : une liste vide n'autorise personne, sauf l'administrateur plateforme. */
export function canWrite(role: string, allowed: readonly string[]) {
  return role === PLATFORM_ADMIN || allowed.includes(role);
}

/** Rôle d'un espace externe (parent, client…) : n'a accès qu'à /api/portail/*. */
export const estRolePortail = (role: string | undefined) => !!role && (spec.portail?.roles ?? []).includes(role);

/**
 * Cloisonnement des espaces externes : un compte portail ne voit que les routes /portail/*.
 * Fermé par défaut : toute nouvelle route métier est réservée au personnel.
 */
export const cloisonnerPortail: RequestHandler = (req, res, next) => {
  if (estRolePortail(req.org?.role) && !req.path.startsWith('/portail/')) {
    return res.status(403).json({ error: 'Espace réservé au personnel' });
  }
  next();
};
