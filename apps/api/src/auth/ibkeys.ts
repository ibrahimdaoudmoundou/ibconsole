/**
 * Vérification des jetons IBKeys (Keycloak, realm « ibkeys »).
 * Règles IBTech : signature via JWKS, `iss`, expiration et `azp` égal au client de l'application.
 */
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';
import { config } from '../config.js';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  roles: string[];
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export interface VerifierOptions {
  issuer: string;
  clientId: string;
  jwks: JWTVerifyGetKey;
}

export function createVerifier({ issuer, clientId, jwks }: VerifierOptions) {
  return async function verify(token: string): Promise<AuthUser> {
    const { payload } = await jwtVerify(token, jwks, { issuer });
    if (payload.azp !== clientId) throw new Error('Jeton destiné à une autre application');
    const access = payload.resource_access as Record<string, { roles?: string[] }> | undefined;
    return {
      id: String(payload.sub),
      email: String(payload.email ?? ''),
      name: String(payload.name ?? payload.preferred_username ?? ''),
      roles: access?.[clientId]?.roles ?? [],
    };
  };
}

export function requireAuth(verify: (token: string) => Promise<AuthUser>): RequestHandler {
  return async (req: Request, res: Response, next: NextFunction) => {
    const header = req.headers.authorization ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (!token) return res.status(401).json({ error: 'Authentification requise' });
    try {
      req.user = await verify(token);
      next();
    } catch {
      res.status(401).json({ error: 'Authentification requise' });
    }
  };
}

/** `ADMIN` est le rôle plateforme IBTech : il passe partout. */
export const PLATFORM_ADMIN = 'ADMIN';

export function hasAnyRole(user: AuthUser | undefined, allowed: readonly string[]) {
  if (!user) return false;
  if (user.roles.includes(PLATFORM_ADMIN)) return true;
  return allowed.length === 0 ? user.roles.length > 0 : user.roles.some((r) => allowed.includes(r));
}

export const requireRole = (...allowed: string[]): RequestHandler => (req, res, next) =>
  hasAnyRole(req.user, allowed) ? next() : res.status(403).json({ error: 'Accès refusé' });

export const ibkeysVerifier = () =>
  createVerifier({
    issuer: config.IBKEYS_ISSUER,
    clientId: config.IBKEYS_CLIENT_ID,
    jwks: createRemoteJWKSet(new URL(`${config.IBKEYS_ISSUER}/protocol/openid-connect/certs`)),
  });
