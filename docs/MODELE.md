# Modèle open source — IBTech Console

## Pourquoi un modèle

Nous partons d'un logiciel libre éprouvé pour ne pas réinventer le métier : ses entités, ses flux et ses règles ont été validés par des milliers d'utilisateurs. Nous reconstruisons ensuite dans la pile IBTech (React + Node + PostgreSQL), plus légère, multi-structure, bilingue et adaptée au Cameroun.

## Règle de licence

- **GPL / AGPL / OSL / Elastic** : on étudie et on reprend le *modèle* (concepts, entités, étapes). On n'importe **aucun fichier** de code : sinon le produit IBTech devrait être publié sous la même licence (AGPL : même en SaaS) ou serait interdit en service hébergé (Elastic).
- **MIT / BSD / Apache** : le code peut être repris, avec la mention de l'auteur conservée dans `NOTICE.md`.

## Référence(s) étudiée(s)

### Lago

| | |
|---|---|
| Source | https://github.com/getlago/lago |
| Licence | AGPL-3.0 |
| Technologie | Ruby / PostgreSQL / React |
| Mode de reprise | **Modèle fonctionnel uniquement** — aucun code copié |

Facturation d'abonnements et d'usage : formules, périodes, factures, essais. On reprend le métier (cycle de vie d'un abonnement, facture par période), pas le code.

### Kill Bill

| | |
|---|---|
| Source | https://github.com/killbill/killbill |
| Licence | Apache-2.0 |
| Technologie | Java |
| Mode de reprise | **Modèle fonctionnel uniquement** — aucun code copié |

Machine d'états des abonnements (essai, actif, en retard, suspendu, résilié) et relances de paiement.

## Ce que nous reprenons

- Catalogue produits × formules avec prix mensuel et annuel
- Cycle de vie d'un abonnement : essai, actif, en retard, suspendu, résilié
- Facture par période, paiement qui prolonge la période
- Suivi commercial des demandes jusqu'au client
- Vue centralisée des identités IBKeys par application et par entreprise

## Ce que nous adaptons pour IBTech

- Paiement MTN MoMo et Orange Money (NotchPay, puis IBPaid), et encaissements manuels
- Essai gratuit de 30 jours en libre-service, création automatique de l'établissement dans le produit
- Deux façons de vendre : abonnement en ligne ou solution propriétaire (licence, installation, sur-mesure)
- Montants en FCFA, NIU sur les clients

## Ce que nous laissons de côté (pour l'instant)

- Comptabilité générale (export vers le logiciel du comptable)
- Facturation à l'usage (nombre de SMS, d'élèves…) — plus tard
