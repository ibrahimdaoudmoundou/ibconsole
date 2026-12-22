# Profil de sécurité — IBTech Console

> Exigé par IBTECH-TSH-001 §15 · version 0.1 · 2026-12-22 · statut : **brouillon à valider par le responsable technique**.
> Un contrôle non vérifié n'est jamais marqué conforme.

## 1. Périmètre

| Élément | Valeur |
| --- | --- |
| Produit | IBTech Console (console.ibtech.click) — Produits, clients, abonnements, licences et paiements des applications IBTech. |
| Propriétaire technique | IBTech (IB GROUP SARL) |
| Utilisateurs et rôles | `DIRECTION`, `COMMERCIAL`, `SUPPORT`, `COMPTABLE` ; `ADMIN` (support IBTech) |
| Environnements | Démonstration/production : Render (Francfort) ; base PostgreSQL Supabase (région à confirmer) ; cible : VPS IBTech (IBTech Cloud) |
| Dépendances externes | IBKeys (identité), IBTech Console (abonnements, assistance), IBPaid / NotchPay (paiements mobiles, si activés), Resend (e-mails, si activé) |

## 2. Données traitées

| Donnée | Catégorie | Localisation | Conservation |
| --- | --- | --- | --- |
| Clients d’IBTech, abonnements, factures, paiements, tickets, comptes IBKeys | **Personnelle** (données commerciales et personnelles des clients d’IBTech) | Base PostgreSQL de l'hébergeur (schéma `ibconsole`) | Durée du contrat de la structure, puis export et suppression sur demande |
| Journal d'audit (qui a fait quoi) | Interne | Même base | À définir (proposition : 3 ans) |
| Journaux techniques | Interne (jetons masqués) | Render | Selon l'hébergeur |

## 3. Modèle de menace

- **Frontières de confiance** : navigateur → API (jeton IBKeys vérifié) ; API → base (réseau de l'hébergeur, TLS) ; IBTech Console → API plateforme (clé HMAC propre au produit) ; prestataires de paiement → notifications signées.
- **Scénarios principaux** : accès aux données d'une autre structure (cloisonnement + tests) ; élévation de rôle (rôles vérifiés côté serveur, changements réservés à la direction et journalisés) ; vol de jeton (jetons courts de 5 min, pas de secret dans le navigateur) ; notification de paiement falsifiée (signature + revérification auprès du prestataire) ; fuite par cache (`no-store` sur l'API) ; injection (requêtes paramétrées, validation par schéma).

## 4. Référentiels retenus

| Référentiel | Version | Exigences visées | Exclusions justifiées |
| --- | --- | --- | --- |
| OWASP ASVS | 5.0 | V1 (architecture), V2 (authentification via IBKeys), V4 (contrôle d'accès), V5 (validation), V7 (erreurs et journaux), V13 (API) | Vérification formelle niveau par niveau : à réaliser |
| OWASP API Security Top 10 | 2023 | API1 (autorisation objet), API3 (exposition de propriétés), API4 (consommation de ressources), API5 (autorisation fonction) | — |
| NIST SP 800-63B | 4 | Délégué à IBKeys / IBAuth | Niveau AAL non revendiqué |

## 5. Matrice des rôles et permissions

Voir [MATRICE-ACCES.md](MATRICE-ACCES.md) (générée depuis la spec, à chaque version).

## 6. Les six engagements publics

| Engagement | Prouvé ? | Preuve |
| --- | --- | --- |
| Accès maîtrisés par rôle, vérifiés côté serveur | ☑ | Tests d'intégration (403 rôle, 403 autre structure), refus par défaut dans le code |
| Connexion renforcée (IBKeys, IBAuth) | ☐ | IBKeys en place ; double authentification obligatoire : **non vérifiée** |
| Données chiffrées en transit, mots de passe hachés | ◐ | HTTPS partout ; aucun mot de passe stocké dans l'application (IBKeys) ; TLS vers la base chiffré mais certificat non vérifié (dérogation §9) |
| Sauvegardes et restauration testée | ☐ | Non réalisé (offres gratuites ; plan IBTech Cloud) |
| Traçabilité des actions importantes | ☑ | Journal d'audit des créations/modifications/suppressions et des changements de rôle ; accès refusés journalisés |
| Les données appartiennent au client (export, suppression) | ◐ | Exports par liste ; export complet et suppression sur demande : procédure à écrire |

## 7. Continuité

| RPO | RTO | Fréquence de sauvegarde | Dernier test de restauration |
| --- | --- | --- | --- |
| À définir (cible 24 h) | À définir (cible 4 h) | Celle de l'hébergeur (non garantie en offre gratuite) | Aucun |

## 8. Résultats de tests, scans et audits

| Date | Type | Outil | Résultat | Lien |
| --- | --- | --- | --- | --- |
| 2026-12-22 | Tests automatiques (unitaires, intégration, rôles) | Vitest | Tous réussis (voir CI) | GitHub Actions |
| 2026-12-22 | Secrets dans le dépôt | gitleaks 8.21 | Aucun secret | CI « Détection de secrets » |
| 2026-12-22 | Dépendances de production | pnpm audit | 0 vulnérabilité après mise à jour d'i18next | CI « Dépendances » |
| 2026-12-22 | Analyse statique | Semgrep 1.190 (TypeScript, Node.js, React, secrets) | Faux positifs justifiés en commentaire ; TLS base : dérogation | CI « Analyse statique » |

## 9. Dérogations

| Exigence | Justification | Mesure compensatoire | Approuvé par | Échéance |
| --- | --- | --- | --- | --- |
| TSH §5.2 — validation du certificat TLS de la base | Certificat d'autorité de l'hébergeur non encore installé | Connexion chiffrée ; base non exposée hors hébergeur ; variable `DATABASE_CA_CERT` prête | À valider | Migration IBTech Cloud ou installation du certificat |
| SSDCP annexe A — DDD / FSD | Voir docs/ADR-001-architecture.md | Couches séparées, règles métier isolées dans guards.ts et routes métier, tests | À valider | Revue annuelle |
| TSH §11 — sauvegardes testées | Offres gratuites pendant la phase de démonstration | Plan IBTech Cloud (sauvegardes de nuit chiffrées, test mensuel) | À valider | Avant le premier client payant |

## 10. Validation

| Version du profil | Date | Rédigé par | Validé par |
| --- | --- | --- | --- |
| 0.1 | 2026-12-22 | IBTech (assistant IA, à relire) | |
