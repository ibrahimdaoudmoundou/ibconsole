/** Réglages propres à IBTech Console (variables d'environnement, hors fichier config.ts régénéré). */
import { createHmac } from 'node:crypto';
import { z } from 'zod';

const env = z.object({
  /** Structure IBTech dans la console (personnel IBTech). */
  CONSOLE_ORG: z.string().regex(/^[a-z0-9-]+$/).default('ibtech'),
  /** Secret maître : la clé de l'API plateforme de chaque produit en dérive (HMAC-SHA256(secret, code)). */
  CONSOLE_SECRET_MAITRE: z.string().min(32).optional(),
  /** E-mails (Resend) : clé d'API et expéditeur. Sans clé, les e-mails sont préparés mais pas envoyés. */
  RESEND_API_KEY: z.string().optional(),
  EMAIL_EXPEDITEUR: z.string().default('IBTech <noreply@ibtech.click>'),
  /** Adresse publique de la console (liens dans les messages). */
  CONSOLE_PUBLIC_URL: z.url().default('https://console.ibtech.click'),
  /** Adresse de la console d'administration IBKeys (liens directs). */
  IBKEYS_CONSOLE_URL: z.url().default('https://ibkeys.ibtech.click/admin/master/console/#/ibkeys'),
  /** Appels et partage d'écran (Jitsi Meet auto-hébergé, ex. https://meet.ibtech.click). Sans adresse, le bouton reste masqué. */
  JITSI_URL: z.url().optional(),
  /** Assistance à distance (MeshCentral) : lien d'invitation d'un groupe d'appareils. Sans lien, le bouton reste masqué. */
  MESHCENTRAL_INVITATION_URL: z.url().optional(),
  /** Adresse qui reçoit les nouvelles demandes d'essai à valider. */
  EMAIL_EQUIPE: z.email().default('contact@ibtech.click'),
  /** Client IBKeys de la console : retour après « définir le mot de passe ». */
  IBKEYS_CLIENT_CONSOLE: z.string().default('ibconsole'),
  /** Durée de l'essai gratuit (jours). */
  ESSAI_JOURS: z.coerce.number().int().min(1).max(90).default(30),
}).parse(process.env);

export const reglages = env;

/** Clé de l'API plateforme d'un produit (à poser dans CONSOLE_CLE du produit). */
export const cleProduit = (code: string) => (env.CONSOLE_SECRET_MAITRE ? createHmac('sha256', env.CONSOLE_SECRET_MAITRE).update(`ibtech-plateforme:${code}`).digest('hex') : null);

/** Clé des tâches planifiées (passage des échéances chaque nuit), tirée du secret maître. */
export const cleTaches = () => (env.CONSOLE_SECRET_MAITRE ? createHmac('sha256', env.CONSOLE_SECRET_MAITRE).update('ibtech-taches:echeances').digest('hex') : null);
