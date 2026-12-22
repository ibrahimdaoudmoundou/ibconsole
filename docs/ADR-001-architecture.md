# ADR-001 — Architecture du produit et annexe A de IBTECH-SSDCP-001

> Décision d'architecture · statut : **proposée, à approuver par le responsable technique** · 2026-12-22
> Commune à tous les produits issus d'IBTech Factory (IBTech Console compris).

## Contexte

L'annexe A de la directive IBTECH-SSDCP-001 v1.1 privilégie DDD (et CQRS si justifié) pour les backends à règles métier
significatives, et Feature-Sliced Design (FSD) pour les frontends. Elle interdit d'imposer une migration globale sans analyse
d'impact, plan de migration et validation (§15). Les produits sont générés depuis un modèle commun (IBTech Factory) : 12
applications partagent la même structure.

## Constat (architecture actuelle)

**Backend** (Express + Drizzle, `apps/api/src`) — architecture en couches, sans DDD formel :
- *Présentation / API* : routes (`routes/`), validation par schémas zod partagés, authentification (`auth/`), cloisonnement (`tenancy/`).
- *Règles métier* : gardes par entité (`routes/guards.ts`) et modules métier du produit (ex. `scolarite/`, `sante/`), avec leurs tests.
- *Infrastructure* : base (`db/`), paiements (`payments/`, ports et adaptateurs IBPaid / NotchPay), documents PDF, IBKeys.
- Lectures et écritures dans la même base, sans CQRS ; les contrats d'API exposent des objets filtrés (champs confidentiels retirés), pas les entités brutes de l'ORM pour les données sensibles.

**Frontend** (React + Vite, `apps/web/src`) — organisation `pages / components / layout / lib`, sans couches FSD.

## Décision

1. **Dérogation temporaire à DDD/CQRS pour le socle CRUD généré** : le CRUD générique piloté par la spec reste en couches simples ;
   la complexité métier est faible et uniforme, et DDD n'y apporterait pas de valeur mesurable (annexe A §15 : structure plus légère admise si la séparation des responsabilités est claire).
2. **DDD appliqué progressivement aux modules métier riches** (finances scolaires, dossiers de santé, paiements, abonnements) :
   tout nouveau module métier important suit Domain / Application / Infrastructure / API, avec invariants testés.
   Le port de paiement (`payments/index.ts` + adaptateurs) est le premier exemple de ports et adaptateurs.
3. **FSD adopté pour le nouveau code frontend** : les nouvelles fonctionnalités vont dans `features/`, `entities/`, `widgets/`, `shared/` ;
   l'existant migre module par module lorsqu'il est modifié, jamais en bloc. Les imports entre couches respectent app → pages → widgets → features → entities → shared.
4. Aucune introduction de bus de messages, d'Event Sourcing ou de microservices sans justification documentée.

## Conséquences

- Risque : écart avec l'annexe A tant que la migration n'est pas faite → dérogation inscrite au profil de sécurité, revue annuelle.
- Bénéfice : aucune rupture pour les 12 applications en service ; migration réalisée là où elle apporte de la valeur.
- Contrôle : les revues de code vérifient que le nouveau code suit les couches FSD et la séparation domaine / infrastructure.
