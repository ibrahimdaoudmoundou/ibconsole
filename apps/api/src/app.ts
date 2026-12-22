import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express, { type Express } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { config } from './config.js';
import type { Db } from './db/client.js';
import { requireAuth, type AuthUser } from './auth/ibkeys.js';
import { cloisonnerPortail, controleAbonnement, requireOrganisation } from './tenancy/tenant.js';
import { meRouter } from './routes/me.js';
import { teamRouter } from './routes/team.js';
import { entitiesRouter, statsRouter } from './routes/entities.js';
import { customRouter } from './routes/custom.js';
import { structureRouter } from './routes/structure.js';
import { assistanceRouter } from './routes/assistance.js';
import { publicRouter } from './routes/public.js';
import { normaliserEvenementIbpaid } from './payments/ibpaid.js';
import { compteRouter } from './routes/compte.js';
import { plateformeRouter } from './routes/plateforme.js';
import { errorHandler } from './lib/http.js';
import { logger } from './lib/logger.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      rawBody?: Buffer;
    }
  }
}

export interface AppDeps {
  db: Db;
  verify: (token: string) => Promise<AuthUser>;
}

const ibkeysOrigin = new URL(config.IBKEYS_ISSUER).origin;
const consoleOrigin = new URL(config.CONSOLE_URL).origin; // vitrine : tarifs à jour et demandes envoyées à IBTech Console

export function createApp({ db, verify }: AppDeps): Express {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          'default-src': ["'self'"],
          'connect-src': ["'self'", ibkeysOrigin, consoleOrigin],
          'frame-src': [ibkeysOrigin],
          'img-src': ["'self'", 'data:', 'blob:', 'https:'], // photos d'articles ou de biens hébergées ailleurs (vitrines publiques)
          'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          'font-src': ["'self'", 'https://fonts.gstatic.com'],
        },
      },
    }),
  );
  app.use(cors({ origin: config.corsOrigins, credentials: false }));
  // Le corps brut est conservé pour vérifier la signature des notifications de paiement
  app.use(express.json({ limit: '1mb', verify: (req, _res, buf) => { (req as express.Request).rawBody = buf; } }));
  app.use(pinoHttp({ logger, autoLogging: { ignore: (req) => req.url === '/api/health' } }));

  app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'ibconsole' }));

  // TSH-001 §9 : les réponses de l'API (données personnelles, données des structures) ne sont jamais mises en cache
  // partagé ni conservées par le navigateur. Les routes publiques des vitrines gardent leur propre politique.
  // TSH-001 §10 : chaque accès refusé (401, 403) est journalisé, sans jeton ni corps de requête.
  app.use('/api', (req, res, next) => {
    if (!req.path.startsWith('/public/')) res.setHeader('Cache-Control', 'no-store');
    res.on('finish', () => {
      if (res.statusCode === 401 || res.statusCode === 403) {
        logger.warn(
          { securite: 'acces_refuse', statut: res.statusCode, methode: req.method, route: req.baseUrl + req.path, utilisateur: req.user?.id ?? null, organisation: req.header('X-Organisation') ?? null, ip: req.ip },
          'Accès refusé',
        );
      }
    });
    next();
  });

  // Routes publiques (notifications signées…) : avant l'authentification, avec leur propre limite
  // Notifications IBPaid : même traitement que les notifications de paiement existantes (route /paiements/notchpay
  // de chaque produit) ; le corps brut signé reste intact, seul l'objet lu par la route est mis au format attendu.
  app.post('/api/public/paiements/ibpaid', (req, _res, next) => {
    req.body = normaliserEvenementIbpaid(req.body);
    req.url = '/api/public/paiements/notchpay';
    next();
  });
  app.use('/api/public', rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: 'draft-8', legacyHeaders: false }), publicRouter(db));

  // API plateforme (IBTech Console → produit), authentifiée par clé
  app.use('/api/plateforme', rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: 'draft-8', legacyHeaders: false }), plateformeRouter(db));

  const api = express.Router();
  api.use(rateLimit({ windowMs: 60_000, limit: 300, standardHeaders: 'draft-8', legacyHeaders: false }));
  api.use(requireAuth(verify));
  api.use(meRouter(db));
  api.use(compteRouter(db)); // compte connecté hors structure (fichier conservé par le générateur)
  const scoped = express.Router();
  scoped.use(requireOrganisation(db));
  scoped.use('/assistance', assistanceRouter()); // tickets vers IBTech Console (permis même en lecture seule)
  scoped.use(controleAbonnement); // abonnement échu : lecture seule
  scoped.use(cloisonnerPortail); // comptes externes (parents, clients…) : /portail/* uniquement
  scoped.use('/equipe', teamRouter(db));
  scoped.use(structureRouter(db));
  scoped.use('/stats', statsRouter(db));
  scoped.use('/e', entitiesRouter(db));
  scoped.use(customRouter(db)); // métier spécifique du produit (fichier conservé par le générateur)
  api.use(scoped);
  app.use('/api', api);
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Route inconnue' }));

  // Le front (apps/web/dist) est servi par l'API : une seule URL, pas de CORS en production.
  const webDist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../web/dist');
  if (fs.existsSync(webDist)) {
    app.use(express.static(webDist, { index: false, maxAge: '1y', immutable: true }));
    app.get('/{*splat}', (_req, res) => res.setHeader('Cache-Control', 'no-cache').sendFile(path.join(webDist, 'index.html')));
  }

  app.use(errorHandler);
  return app;
}
