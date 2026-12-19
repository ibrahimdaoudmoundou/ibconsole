# IBTech Console

> Produits, clients, abonnements, licences et paiements des applications IBTech.

Produit **IBTech** — secteur : Plateforme IBTech. Multi-structure, bilingue FR/EN, authentification **IBKeys**, paiements MTN MoMo / Orange Money prévus.

| | |
|---|---|
| Production | https://console.ibtech.click |
| Démo | https://ibconsole-demo.onrender.com |
| Client IBKeys | `ibconsole` (public, PKCE S256) — rôles : `DIRECTION`, `COMMERCIAL`, `SUPPORT`, `COMPTABLE` |
| Modèle open source | [Lago](https://github.com/getlago/lago) (AGPL-3.0), [Kill Bill](https://github.com/killbill/killbill) (Apache-2.0) |

## Démarrage

```bash
corepack enable
pnpm install
cp .env.example .env
docker compose up -d            # PostgreSQL local
pnpm --filter @ibconsole/shared build
pnpm db:migrate
SEED_EMAIL=vous@ibtech.click pnpm db:seed
pnpm dev                        # web http://localhost:5173 · API http://localhost:4000
```

## Modules

- **Pilotage** : 
- **Clients** : Clients
- **Abonnements et ventes** : Abonnements, Factures, Paiements, Licences
- **Commercial** : Demandes
- **Catalogue** : Produits, Formules
- **Communications** : Communications
- **Identités (IBKeys)** : 
- **Assistance** : Tickets, Articles d’aide

## Documentation

- [Modèle open source et reprise](docs/MODELE.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Modèle de données](docs/DONNEES.md)
- [Feuille de route](docs/ROADMAP.md)
- [Sécurité](docs/SECURITE.md)
- [Déploiement](docs/DEPLOIEMENT.md)

---
© 2026 IBTech · Ibrahim Daoud Moundou — tous droits réservés.
