# Sécurité — IBTech Console

- **Authentification** : IBKeys (Keycloak, realm `ibkeys`), client public `ibconsole`, Authorization Code + PKCE S256. Aucun secret dans le front.
- **Jetons** : vérifiés côté API (signature JWKS, `iss`, expiration, **`azp === 'ibconsole'`**). Durée de vie 5 min, rafraîchis par le front.
- **Rôles** : `resource_access.ibconsole.roles` (DIRECTION, COMMERCIAL, SUPPORT, COMPTABLE) ; `ADMIN` = administrateur plateforme IBTech. Dans une structure, le rôle local (`membres.role`) s'applique.
- **Isolation** : toute requête métier filtre sur `organisation_id` ; l'appartenance est contrôlée à chaque appel.
- **En-têtes** : Helmet (CSP stricte : connexions limitées à l'API et à IBKeys), `x-powered-by` retiré.
- **Abus** : limitation à 300 requêtes/min/IP sur `/api`.
- **Validation** : zod sur toutes les entrées, objets stricts (champs inconnus refusés).
- **Audit** : chaque création, modification, suppression et invitation est inscrite au `journal`.
- **Journaux** : pino, en-têtes `Authorization` et cookies masqués.
- **Données** : le client reste propriétaire ; export possible à tout moment.
