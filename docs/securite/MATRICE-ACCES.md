# Matrice d’accès — IBTech Console

> Générée depuis la spécification du produit le 2026-12-22 (generator/securite.mjs). Ne pas modifier à la main : modifier la spec puis régénérer.
> Référence : IBTECH-TSH-001 §3.2 (inventaire des rôles et actions, refus par défaut, vérification côté serveur).

## Règles communes, vérifiées côté serveur

- **Refus par défaut** : une action n’est permise qu’aux rôles explicitement listés ; une entité sans liste n’est modifiable que par la direction.
- **Cloisonnement par structure** : chaque requête est limitée à la structure de l’utilisateur (en-tête `X-Organisation` + appartenance vérifiée) ; un identifiant d’une autre structure renvoie 403/404.
- **Rôle `ADMIN`** (personnel IBTech) : accès de support à toutes les structures, journalisé.
- **Équipe et rôles** : seule la direction (`DIRECTION`) invite, change un rôle ou désactive un membre ; chaque changement est journalisé.
- **Champs confidentiels** : retirés des réponses pour les rôles non autorisés, et refusés en écriture.
- **Exports et documents PDF** : soumis aux mêmes droits de lecture que l’entité.
- **Règles métier supplémentaires** (validations, clôtures, approbations) : dans `apps/api/src/routes/guards.ts` et les routes métier ; elles ne peuvent que restreindre ces droits.

## Matrice rôles × entités

Légende : L lire · C créer · M modifier · S supprimer · ● voit les champs confidentiels.

| Entité | DIRECTION | COMMERCIAL | SUPPORT | COMPTABLE |
| --- | --- | --- | --- | --- |
| Produit | L C M S | L | L | L |
| Formule | L C M S | L | L | L |
| Client | L C M S | L C M S | L C M S | L C M S |
| Abonnement | L C M S | L C M S | L | L |
| Facture | L C M S | L | L | L C M S |
| Paiement | L C M S | L | L | L C M S |
| Licence | L C M S | L C M S | L | L |
| Demande | L C M S | L C M S | L C M S | L C M S |
| Ticket | L C M S | L C M S | L C M S | L C M S |
| Article d’aide | L C M S | L | L C M S | L |
| Communication | L C M S | L C M S | L C M S | L |

## Actions transverses

| Action | DIRECTION | COMMERCIAL | SUPPORT | COMPTABLE |
| --- | --- | --- | --- | --- |
| Administrer l’équipe (inviter, rôles) | ✓ | — | — | — |
| Modifier « Ma structure » (nom, logo, coordonnées) | ✓ | — | — | — |
| Écrire à l’assistance IBTech | ✓ | ✓ | ✓ | ✓ |

## Preuves (tests automatiques)

- `apps/api/test/integration.test.ts` : rôle insuffisant → 403, autre structure → 403, membre non autorisé à gérer l’équipe → 403, champ confidentiel retiré.
- `apps/api/test/app.test.ts` : jeton absent ou invalide → 401, accès refusés journalisés sans jeton, réponses non mises en cache.
- Tests métier du produit (`apps/api/test/*.test.ts`) : règles de `guards.ts` et routes métier.
