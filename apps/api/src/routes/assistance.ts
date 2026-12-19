/**
 * Assistance IBTech depuis l'application : la structure écrit à IBTech, IBTech répond depuis sa console.
 * Les tickets vivent dans IBTech Console ; ce routeur les relaie avec la clé du produit (CONSOLE_CLE).
 *   GET  /api/assistance            tickets de la structure courante
 *   GET  /api/assistance/:id        un ticket et ses messages
 *   POST /api/assistance            nouveau ticket (objet, description, priorité)
 *   POST /api/assistance/:id/messages  répondre
 *   GET  /api/assistance/articles?q=   base de connaissances IBTech (articles publiés pour ce produit)
 *   GET  /api/assistance/articles/:id  un article
 * Monté avant le contrôle d'abonnement : une structure en lecture seule doit pouvoir demander de l'aide.
 * Réservé au personnel (pas aux comptes externes : parents, clients…).
 */
import { Router, type Request } from 'express';
import { z } from 'zod';
import { spec } from '@ibconsole/shared';
import { config } from '../config.js';
import { HttpError } from '../lib/http.js';

async function appelConsole<T>(chemin: string, init: RequestInit = {}): Promise<T> {
  if (!config.CONSOLE_CLE) throw new HttpError(503, "L'assistance n'est pas encore reliée à IBTech Console");
  let r: Response;
  try {
    r = await fetch(`${config.CONSOLE_URL.replace(/\/$/, '')}/api/public/assistance${chemin}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.CONSOLE_CLE}`, 'X-Produit': spec.slug, ...(init.headers ?? {}) },
      signal: AbortSignal.timeout(75_000), // la console peut se réveiller (offre gratuite)
    });
  } catch {
    throw new HttpError(503, 'IBTech Console ne répond pas pour le moment, réessayez dans une minute');
  }
  const corps = await r.json().catch(() => ({}));
  if (!r.ok) throw new HttpError(r.status === 401 ? 503 : r.status, (corps as { error?: string; message?: string }).error ?? (corps as { message?: string }).message ?? 'Erreur de la console');
  return corps as T;
}

const externes = (spec as { portail?: { roles?: string[] } }).portail?.roles ?? [];

export function assistanceRouter() {
  const r = Router();
  r.use((req, _res, next) => {
    if (externes.includes(req.org!.role)) return next(new HttpError(403, "L'assistance IBTech est réservée à l'équipe de la structure"));
    next();
  });
  const auteur = (req: Request) => ({ nom: req.user!.name || null, email: req.user!.email || null, role: req.org!.role });
  const structure = (req: Request) => ({ slug: req.org!.slug, nom: req.org!.nom });

  r.get('/', async (req, res) => res.json(await appelConsole(`/tickets?structure=${encodeURIComponent(req.org!.slug)}`)));
  r.get('/articles', async (req, res) => {
    const q = z.string().trim().max(120).optional().parse(req.query.q);
    res.json(await appelConsole(`/articles?structure=${encodeURIComponent(req.org!.slug)}${q ? `&q=${encodeURIComponent(q)}` : ''}`));
  });
  r.get('/articles/:id', async (req, res) => res.json(await appelConsole(`/articles/${encodeURIComponent(z.uuid().parse(req.params.id))}?structure=${encodeURIComponent(req.org!.slug)}`)));
  r.get('/:id', async (req, res) => res.json(await appelConsole(`/tickets/${encodeURIComponent(z.uuid().parse(req.params.id))}?structure=${encodeURIComponent(req.org!.slug)}`)));
  r.post('/', async (req, res) => {
    const b = z.object({ objet: z.string().trim().min(3).max(200), description: z.string().trim().min(5).max(8000), priorite: z.enum(['NORMALE', 'HAUTE', 'BLOQUANTE']).default('NORMALE') }).parse(req.body);
    res.status(201).json(await appelConsole('/tickets', { method: 'POST', body: JSON.stringify({ ...b, structure: structure(req), auteur: auteur(req) }) }));
  });
  r.post('/:id/messages', async (req, res) => {
    const { texte } = z.object({ texte: z.string().trim().min(1).max(8000) }).parse(req.body);
    res.status(201).json(await appelConsole(`/tickets/${encodeURIComponent(z.uuid().parse(req.params.id))}/messages`, { method: 'POST', body: JSON.stringify({ texte, structure: { slug: req.org!.slug }, auteur: auteur(req) }) }));
  });
  return r;
}
