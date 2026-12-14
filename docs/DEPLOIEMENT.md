# Déploiement — IBTech Console

## Render (démo et production légère)

1. Render → *New* → *Blueprint* → choisir ce dépôt : `render.yaml` crée le service `ibconsole-demo` et la base `ibconsole-db`.
2. Les migrations s'appliquent au démarrage de l'API.
3. Domaine : ajouter `console.ibtech.click` au service, puis un enregistrement CNAME vers `ibconsole-demo.onrender.com` chez Spaceship.
4. Vérifier que l'adresse figure dans le client IBKeys `ibconsole` (déjà fait pour localhost, la démo et console.ibtech.click).

## Serveur IBTech (Contabo) avec Docker

```bash
docker build -t ibconsole .
docker run -d --name ibconsole --restart unless-stopped -p 127.0.0.1:4000:4000 \
  -e DATABASE_URL=postgres://... -e IBKEYS_CLIENT_ID=ibconsole ibconsole
```

Placer un reverse proxy (Caddy ou Nginx) devant pour le HTTPS de `console.ibtech.click`. Une même base PostgreSQL peut héberger tous les produits (une base par produit). Les migrations s'appliquent au démarrage du conteneur.

## Variables

| Variable | Exemple |
|---|---|
| `DATABASE_URL` | fournie par Render |
| `IBKEYS_ISSUER` | https://ibkeys.ibtech.click/realms/ibkeys |
| `IBKEYS_CLIENT_ID` / `VITE_IBKEYS_CLIENT_ID` | ibconsole |
| `DATABASE_SCHEMA` | ibconsole si la base est partagée avec d'autres applications (sinon public) |

## Base partagée (démo)

Plusieurs applications peuvent partager une même base PostgreSQL (par exemple un projet Supabase) sans se voir :

```sql
create role ibconsole with login password '…' nosuperuser nocreatedb nocreaterole noinherit;
grant ibconsole to postgres;           -- requis par PostgreSQL 16+ pour l'étape suivante
create schema ibconsole authorization ibconsole;
grant create on database postgres to ibconsole;  -- drizzle exécute « create schema if not exists »
alter role ibconsole set search_path = ibconsole;
revoke all on schema public from ibconsole;
```

Puis `DATABASE_SCHEMA=ibconsole`. Sur Render, passer par le *session pooler* Supabase (port 5432, utilisateur `ibconsole.<ref-projet>`) : l'adresse directe de Supabase n'est joignable qu'en IPv6.

## Passage à l'échelle

- Offre gratuite Render : mise en veille après inactivité. Pour un client en production : instance payante + base payante (sauvegardes quotidiennes).
- L'API est sans état : plusieurs instances possibles derrière le répartiteur Render.
- Base volumineuse : index déjà posés sur `(organisation_id, created_at)` et chaque clé étrangère.
