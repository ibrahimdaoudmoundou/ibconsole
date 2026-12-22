import { createApp } from './app.js';
import { config } from './config.js';
import { db, pool } from './db/client.js';
import { runMigrations } from './db/migrate.js';
import { ibkeysVerifier } from './auth/ibkeys.js';
import { logger } from './lib/logger.js';
import { configurerFournisseur } from './payments/index.js';
import { notchPay } from './payments/notchpay.js';
import { ibpaid } from './payments/ibpaid.js';

await runMigrations();
if (!/localhost|127\.0\.0\.1/.test(config.DATABASE_URL) && !config.DATABASE_CA_CERT) {
  logger.warn({ securite: 'tls_base_non_verifie' }, 'Base de données : connexion chiffrée, certificat non vérifié (DATABASE_CA_CERT absent)');
}
if (config.IBPAID_API_KEY) {
  configurerFournisseur(ibpaid({ cleApi: config.IBPAID_API_KEY, secretWebhook: config.IBPAID_WEBHOOK_SECRET, url: config.IBPAID_URL }));
  logger.info(`Paiement mobile : IBPaid (${config.IBPAID_API_KEY.startsWith('sk_test_') ? 'test' : 'production'})`);
} else if (config.NOTCHPAY_PUBLIC_KEY) {
  configurerFournisseur(notchPay({ clePublique: config.NOTCHPAY_PUBLIC_KEY, secretWebhook: config.NOTCHPAY_WEBHOOK_SECRET }));
  logger.info(`Paiement mobile : NotchPay (${config.NOTCHPAY_PUBLIC_KEY.startsWith('pk_test_') ? 'test' : 'production'})`);
}
const server = createApp({ db, verify: ibkeysVerifier() }).listen(config.PORT, () =>
  logger.info(`IBTech Console — API sur le port ${config.PORT}`),
);

for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.on(signal, () => {
    logger.info(`${signal} reçu, arrêt propre`);
    server.close(() => pool.end().then(() => process.exit(0)));
  });
}
