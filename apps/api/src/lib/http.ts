import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { logger } from './logger.js';

export class HttpError extends Error {
  constructor(public status: number, message: string, public details?: unknown) {
    super(message);
  }
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ZodError) {
    return res.status(400).json({ error: 'Données invalides', details: err.issues.map((i) => ({ champ: i.path.join('.'), message: i.message })) });
  }
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message, details: err.details });
  // Violation d'unicité / clé étrangère PostgreSQL
  const e = err as { code?: string; cause?: { code?: string } };
  const code = e.code ?? e.cause?.code; // drizzle enveloppe l'erreur pg dans `cause`
  if (code === '23505') return res.status(409).json({ error: 'Cet enregistrement existe déjà' });
  if (code === '22P02') return res.status(400).json({ error: 'Identifiant ou valeur invalide' });
  if (code === '22008' || code === '22007') return res.status(400).json({ error: 'Date invalide' });
  if (code === '23503') return res.status(409).json({ error: 'Enregistrement lié introuvable ou encore utilisé ailleurs' });
  logger.error({ err, path: req.path }, 'Erreur non gérée');
  res.status(500).json({ error: 'Erreur interne' });
}
