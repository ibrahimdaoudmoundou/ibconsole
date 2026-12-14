# Architecture — IBTech Console

```
ibconsole/
├── apps/api        Express 5 + TypeScript · Drizzle ORM · PostgreSQL · jose (IBKeys)
├── apps/web        React 19 + Vite · Tailwind 4 (charte IBTech) · TanStack Query · i18next · keycloak-js · PWA
└── packages/shared Spec métier + validation zod partagées entre API et web
```

## Principes

1. **Spec d'abord.** `packages/shared/src/spec.ts` (généré depuis `specs/ibconsole.json`) décrit modules, entités, champs et rôles. L'API en dérive validation et routes CRUD ; le web en dérive menus, listes et formulaires. Les écrans métier spécifiques (voir ROADMAP) s'ajoutent à côté sans casser ce socle.
2. **Multi-structure.** Une instance sert plusieurs clients. Chaque requête porte `X-Organisation`, l'API vérifie l'appartenance (`membres`) et filtre toutes les requêtes sur `organisation_id`.
3. **Une URL.** En production l'API sert le front compilé : pas de CORS, un seul service Render.
4. **Léger.** Pas d'ORM lourd ni de moteur binaire ; bundle web découpé ; PWA pour l'usage mobile en connexion moyenne.

## Flux d'une requête

```
Navigateur ──(PKCE)──▶ IBKeys ──jeton──▶ Navigateur
Navigateur ──Bearer + X-Organisation──▶ API
  requireAuth   : signature JWKS, iss, exp, azp = ibconsole
  requireOrganisation : membre actif de l'organisation (ou ADMIN plateforme)
  route         : validation zod (spec) → Drizzle (filtre organisation_id) → journal
```

## API

| Méthode | Route | Rôle |
|---|---|---|
| GET | `/api/health` | public |
| GET | `/api/me` | connecté — profil, organisations, rattachement des invitations |
| POST | `/api/organisations` | `DIRECTION` |
| GET/POST/PATCH | `/api/equipe` | lecture membres · écriture `DIRECTION` |
| GET | `/api/stats` | membres |
| GET/POST | `/api/e/:entite` | membres · écriture selon la spec |
| GET/PATCH/DELETE | `/api/e/:entite/:id` | idem |

## Ajouter du métier

- Nouvelle entité simple : l'ajouter à `specs/ibconsole.json`, régénérer, `pnpm db:generate`.
- Écran spécifique : route dans `apps/api/src/routes/custom.ts`, table dans `apps/api/src/db/custom.ts`, page et entrée de menu dans `apps/web/src/custom/index.tsx` (fichiers jamais écrasés par le générateur).
- Règle métier sur une entité (ex. interdire une modification après clôture) : garde dans `apps/api/src/routes/guards.ts`, appliquée par le CRUD générique avant chaque création, modification et suppression.
- Unicité : `"unique": [["champA", "champB"]]` dans la spec (toujours par organisation).
