/**
 * Connecteur des applications connectées (sans API plateforme) : l'application lit son abonnement auprès de la Console.
 *   GET /api/public/connecteur/etat?structure=<identifiant>   (Authorization: Bearer <clé du produit>, X-Produit: <code>)
 * Réponse : statut, fin, formule, joursRestants, bloque (lecture seule), alerte, lienAbonnement.
 * Une application dédiée à un seul client passe son identifiant fixe (ex. « delegation-littoral »).
 */
import { Router } from 'express';
import { and, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import type { Db } from '../db/client.js';
import { tAbonnement, tFormule, tProduit } from '../db/schema.js';
import { HttpError } from '../lib/http.js';
import { produitAppelant } from './assistance.js';
import { GRACE, statutCalcule, type Statut } from './cycle.js';
import { ecartJours, jourDouala } from './dates.js';
import { reglages } from './reglages.js';
import { orgIbtech } from './service.js';

export function connecteurRouter(db: Db) {
  const r = Router();
  r.get('/etat', async (req, res) => {
    const code = produitAppelant(req);
    const slug = z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9-]{1,62}$/).parse(req.query.structure);
    const org = await orgIbtech(db);
    const [produit] = await db.select().from(tProduit).where(and(eq(tProduit.organisationId, org.id), eq(tProduit.code, code)));
    if (!produit) throw new HttpError(404, 'Produit absent du catalogue');
    const [x] = await db.select({ ab: tAbonnement, formule: tFormule.nom }).from(tAbonnement).innerJoin(tFormule, eq(tFormule.id, tAbonnement.formuleId))
      .where(and(eq(tAbonnement.produitId, produit.id), eq(tAbonnement.slug, slug))).orderBy(desc(tAbonnement.createdAt)).limit(1);
    res.set('Cache-Control', 'no-store');
    // Pas d'abonnement : l'application fonctionne normalement (structure hors abonnement, comme avant la Console)
    if (!x) return res.json({ connu: false, statut: null, bloque: false, alerte: null, lienAbonnement: `${reglages.CONSOLE_PUBLIC_URL}/compte` });
    const statut = statutCalcule(x.ab.statut as Statut, x.ab.fin);
    const jours = ecartJours(jourDouala(), x.ab.fin);
    const bloque = statut === 'SUSPENDU' || statut === 'RESILIE';
    const alerte = bloque ? 'Abonnement expiré : la saisie est suspendue jusqu’au renouvellement. Vos données restent consultables.'
      : statut === 'EN_RETARD' ? `Abonnement échu : la saisie sera suspendue dans ${Math.max(0, GRACE + jours)} jour(s). Renouvelez-le pour continuer.`
      : statut === 'ESSAI' ? `Essai gratuit : ${Math.max(0, jours)} jour(s) restant(s).`
      : jours <= 7 ? `Votre abonnement arrive à échéance dans ${jours} jour(s).` : null;
    res.json({ connu: true, statut, fin: x.ab.fin, formule: x.formule, etablissement: x.ab.etablissement, joursRestants: jours, bloque, alerte, lienAbonnement: `${reglages.CONSOLE_PUBLIC_URL}/compte` });
  });
  return r;
}
