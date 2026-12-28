# IBTech Console — fonctionnement

console.ibtech.click administre les applications IBTech : catalogue et prix, clients (entreprises), abonnements
(une entreprise × une application), factures et paiements, licences (installations chez le client), demandes
(essai, démo, licence, sur mesure), assistance, communications, et les identités IBKeys.

## Trois publics, une adresse
| Qui | Ce qu'il voit |
|---|---|
| Visiteur | Vitrine : relevé des applications, tarifs, trois façons d'acheter, documentation, contact |
| Client (compte IBKeys sans rôle IBTech) | Espace client : `/compte` (applications, factures, paiement MoMo/OM, licences, assistance) et `/essai` |
| Équipe IBTech (structure « ibtech ») | Pilotage, clients, ventes, catalogue, communications, identités IBKeys, assistance |

## Abonnements : la console fait foi
1. Essai (client en libre-service ou commercial) : la console crée l'établissement dans le produit par
   `POST /api/plateforme/organisations` avec la clé du produit (`CONSOLE_CLE`), et le responsable (compte IBKeys, même e-mail).
2. Chaque changement (paiement, prolongation, suspension, formule) est recopié dans le produit (`PUT …/abonnement`).
   En cas d'échec, l'erreur est notée sur l'abonnement (Pilotage → « Synchronisation à reprendre »).
3. Le produit applique seul la règle : 7 jours de grâce après l'échéance, puis lecture seule (402). Une structure
   sans abonnement (installation sous licence) n'est jamais bloquée.
4. « Passer les échéances » (bouton du Pilotage, ou tâche planifiée) : statuts EN_RETARD / SUSPENDU, rappels J-7 et J-1,
   message de suspension — chacun une seule fois.

## Clés produit
`CONSOLE_CLE` d'un produit = HMAC-SHA256(`CONSOLE_SECRET_MAITRE`, `ibtech-plateforme:<code>`), en hexadécimal.
Seule la console connaît le secret maître ; chaque produit ne connaît que sa clé.

## Paiements
- MTN MoMo / Orange Money par NotchPay (`NOTCHPAY_*`), confirmation par notification (`/api/public/paiements/notchpay`)
  et par relecture depuis l'écran du client. IBPaid remplacera NotchPay derrière la même interface (`fournisseurPaiement`).
- Espèces, virement : la comptable encaisse la facture depuis la fiche client (validation manuelle).

## Identités (IBKeys)
Compte de service `ibconsole-gestion` (realm-management : view-users, manage-users, view-clients, view-events).
Depuis la console : applications et rôles, comptes (activer, déconnecter, réinitialiser la double authentification,
mot de passe provisoire affiché une fois), rôles par application, et pour chaque établissement la liste des membres
avec l'état de leur compte IBKeys. Chaque écran a son lien direct vers la console IBKeys.

## IBPressing (code `pressing`)
Même contrat que les autres produits : `apps/api/src/console/produits.ts` appelle `https://pressing-demo.onrender.com/api/plateforme/…`
(dépôt pressing-ludovic, `server/src/routes/console.ts`) et l'assistance arrive sur `/api/public/assistance` avec `X-Produit: pressing`.
Côté IBPressing : `CONSOLE_CLE` = HMAC-SHA256(`CONSOLE_SECRET_MAITRE`, `ibtech-plateforme:pressing`) et, pour Massco (pressing principal),
`TENANT_PRINCIPAL_ALIAS=massco`. Application connectée (connecteur standard) qui expose aussi l'API plateforme : création de pressings, membres, profil, abonnement poussé.

## Variables d'environnement
`DATABASE_URL`, `DATABASE_SCHEMA=ibconsole`, `IBKEYS_CLIENT_ID=ibconsole`, `CONSOLE_SECRET_MAITRE` (≥ 32 car.),
`IBKEYS_ADMIN_CLIENT_SECRET`, `RESEND_API_KEY`, `EMAIL_EXPEDITEUR`, `NOTCHPAY_PUBLIC_KEY`,
`NOTCHPAY_WEBHOOK_SECRET`, `CORS_ORIGINS` (toutes les adresses des produits, pour les demandes et tarifs des vitrines).
