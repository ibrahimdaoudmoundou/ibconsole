import { z } from 'zod';

const env = z
  .object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    PORT: z.coerce.number().default(4000),
    DATABASE_URL: z.string().default('postgres://ibtech:ibtech@localhost:5432/ibconsole'),
    IBKEYS_ISSUER: z.url().default('https://ibkeys.ibtech.click/realms/ibkeys'),
    IBKEYS_CLIENT_ID: z.string().default('ibconsole'),
    CORS_ORIGINS: z.string().default('http://localhost:5173'),
    LOG_LEVEL: z.string().default('info'),
    /** Paiement mobile NotchPay (facultatif) : clé publique pk_live_… ou pk_test_…, secret des notifications. */
    /** Compte de service IBKeys délégué (<slug>-gestion) : création des comptes de l'espace externe. */
    IBKEYS_ADMIN_CLIENT_ID: z.string().default('ibconsole-gestion'),
    IBKEYS_ADMIN_CLIENT_SECRET: z.string().optional(),
    NOTCHPAY_PUBLIC_KEY: z.string().optional(),
    NOTCHPAY_WEBHOOK_SECRET: z.string().optional(),
    /** Paiement mobile par IBPaid, la passerelle d'IBTech (prioritaire sur NotchPay) : clé sk_live_… ou sk_test_…, secret whsec_… du webhook. */
    IBPAID_API_KEY: z.string().optional(),
    IBPAID_WEBHOOK_SECRET: z.string().optional(),
    IBPAID_URL: z.url().default('https://paid.ibtech.click'),
    /** IBTech Console : adresse (liens « S'abonner », tarifs) et clé de l'API plateforme (≥ 32 caractères, propre au produit). */
    CONSOLE_URL: z.url().default('https://console.ibtech.click'),
    CONSOLE_CLE: z.string().min(32).optional(),
    /** Certificat (PEM) de l'autorité de la base : active la vérification TLS du serveur PostgreSQL. */
    DATABASE_CA_CERT: z.string().optional(),
    /** Schéma PostgreSQL dédié quand plusieurs applications partagent une base (ex. « ibschool »). */
    DATABASE_SCHEMA: z.string().regex(/^[a-z_][a-z0-9_]*$/).default('public'),
  })
  .parse(process.env);

export const config = {
  ...env,
  corsOrigins: env.CORS_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean),
  isProd: env.NODE_ENV === 'production',
};
