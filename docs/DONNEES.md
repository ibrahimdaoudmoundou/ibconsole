# Modèle de données — IBTech Console

Toutes les tables métier portent `id` (uuid), `organisation_id`, `created_by`, `created_at`, `updated_at`, et un index `(organisation_id, created_at)`.
Tables communes : `organisations`, `membres`, `journal` (audit), `paiements` (Mobile Money / espèces).

```mermaid
erDiagram
  Organisation ||--o{ Membre : ""
  Organisation ||--o{ Produit : ""
  Organisation ||--o{ Formule : ""
  Organisation ||--o{ Client : ""
  Organisation ||--o{ Abonnement : ""
  Organisation ||--o{ Facture : ""
  Organisation ||--o{ Paiement : ""
  Organisation ||--o{ Licence : ""
  Organisation ||--o{ Demande : ""
  Organisation ||--o{ Ticket : ""
  Organisation ||--o{ Article : ""
  Organisation ||--o{ Communication : ""
  Produit ||--o{ Formule : "produitId"
  Client ||--o{ Abonnement : "clientId"
  Produit ||--o{ Abonnement : "produitId"
  Formule ||--o{ Abonnement : "formuleId"
  Client ||--o{ Facture : "clientId"
  Abonnement ||--o{ Facture : "abonnementId"
  Licence ||--o{ Facture : "licenceId"
  Facture ||--o{ Paiement : "factureId"
  Client ||--o{ Licence : "clientId"
  Produit ||--o{ Licence : "produitId"
  Produit ||--o{ Demande : "produitId"
  Client ||--o{ Demande : "clientId"
  Produit ||--o{ Ticket : "produitId"
  Client ||--o{ Ticket : "clientId"
  Abonnement ||--o{ Ticket : "abonnementId"
  Produit ||--o{ Article : "produitId"
  Client ||--o{ Communication : "clientId"
  Produit ||--o{ Communication : "produitId"
```

### Produit (`Produit`, table `produit`)

| Champ | Type | Obligatoire | Libellé |
|---|---|---|---|
| `code` | string | oui | Code (identifiant) / Code |
| `nom` | string | oui | Nom / Name |
| `secteur` | string |  | Secteur / Sector |
| `accroche` | string |  | Accroche / Tagline |
| `adresse` | string |  | Adresse publique / Public URL |
| `apiUrl` | string |  | Adresse du service / Service URL |
| `statut` | enum (EN_LIGNE, BIENTOT, RETIRE) | oui | Statut / Status |
| `multiStructure` | bool |  | Abonnement en ligne possible / Online subscription |
| `prixLicence` | money |  | Licence — à partir de (FCFA) / Licence from (XAF) |
| `maintenanceAnnuelle` | money |  | Maintenance annuelle (FCFA) / Yearly maintenance (XAF) |
| `ordre` | int |  | Ordre d'affichage / Display order |

Lecture : tous les membres · écriture : `DIRECTION` · suppression : `DIRECTION`.

### Formule (`Formule`, table `formule`)

| Champ | Type | Obligatoire | Libellé |
|---|---|---|---|
| `produitId` | → Produit | oui | Produit / Product |
| `code` | enum (ESSENTIEL, PRO, ENTREPRISE) | oui | Niveau / Tier |
| `nom` | string | oui | Nom / Name |
| `prixMensuel` | money | oui | Prix mensuel (FCFA) / Monthly price (XAF) |
| `prixAnnuel` | money | oui | Prix annuel (FCFA) / Yearly price (XAF) |
| `utilisateursMax` | int |  | Utilisateurs inclus / Users included |
| `details` | text |  | Ce qui est inclus (une ligne par point) / What is included (one per line) |
| `actif` | bool |  | Proposée / Offered |

Lecture : tous les membres · écriture : `DIRECTION` · suppression : `DIRECTION`.

### Client (`Client`, table `client`)

| Champ | Type | Obligatoire | Libellé |
|---|---|---|---|
| `nom` | string | oui | Raison sociale ou nom / Company or name |
| `type` | enum (ENTREPRISE, ADMINISTRATION, ONG, EGLISE, ECOLE, CLINIQUE, PARTICULIER, AUTRE) |  | Type / Type |
| `contact` | string |  | Personne de contact / Contact person |
| `telephone` | phone |  | Téléphone / Phone |
| `email` | email |  | E-mail / Email |
| `ville` | string |  | Ville / City |
| `niu` | string |  | NIU / Tax ID |
| `source` | enum (ESSAI, DEMO, COMMERCIAL, RECOMMANDATION, SALON, AUTRE) |  | Origine / Source |
| `proprietaireId` | string |  | Compte IBKeys du titulaire / IBKeys account |
| `notes` | text |  | Notes / Notes |

Lecture : tous les membres · écriture : `DIRECTION`, `COMMERCIAL`, `SUPPORT`, `COMPTABLE` · suppression : `DIRECTION`, `COMMERCIAL`, `SUPPORT`, `COMPTABLE`.

### Abonnement (`Abonnement`, table `abonnement`)

| Champ | Type | Obligatoire | Libellé |
|---|---|---|---|
| `numero` | string · auto `ABO-AAAA-00001` |  | N° d'abonnement / Subscription no. |
| `clientId` | → Client | oui | Client / Customer |
| `produitId` | → Produit | oui | Produit / Product |
| `formuleId` | → Formule | oui | Formule / Plan |
| `etablissement` | string | oui | Établissement / Organisation |
| `slug` | string | oui | Identifiant dans le produit / Organisation id |
| `statut` | enum (ESSAI, ACTIF, EN_RETARD, SUSPENDU, RESILIE) | oui | Statut / Status |
| `cycle` | enum (MENSUEL, ANNUEL) | oui | Facturation / Billing |
| `debut` | date | oui | Début / Start |
| `fin` | date | oui | Fin de période / Period end |
| `montant` | money |  | Montant de la période (FCFA) / Period amount (XAF) |
| `synchroLe` | datetime |  | Dernière synchronisation / Last sync |
| `synchroErreur` | text |  | Erreur de synchronisation / Sync error |

Lecture : tous les membres · écriture : `DIRECTION`, `COMMERCIAL` · suppression : `DIRECTION`, `COMMERCIAL`.

### Facture (`Facture`, table `facture`)

| Champ | Type | Obligatoire | Libellé |
|---|---|---|---|
| `numero` | string · auto `FAC-AAAA-00001` |  | N° de facture / Invoice no. |
| `clientId` | → Client | oui | Client / Customer |
| `abonnementId` | → Abonnement |  | Abonnement / Subscription |
| `licenceId` | → Licence |  | Licence / Licence |
| `objet` | string | oui | Objet / Subject |
| `montant` | money | oui | Montant (FCFA) / Amount (XAF) |
| `periodeMois` | int |  | Mois couverts / Months covered |
| `statut` | enum (EMISE, PAYEE, ANNULEE) | oui | Statut / Status |
| `echeance` | date |  | Échéance / Due date |
| `payeeLe` | date |  | Payée le / Paid on |

Lecture : tous les membres · écriture : `DIRECTION`, `COMPTABLE` · suppression : `DIRECTION`, `COMPTABLE`.

### Paiement (`Paiement`, table `paiement`)

| Champ | Type | Obligatoire | Libellé |
|---|---|---|---|
| `numero` | string · auto `PAY-AAAA-00001` |  | N° de paiement / Payment no. |
| `factureId` | → Facture | oui | Facture / Invoice |
| `montant` | money | oui | Montant (FCFA) / Amount (XAF) |
| `methode` | enum (MTN_MOMO, ORANGE_MONEY, ESPECES, VIREMENT, CARTE) | oui | Mode / Method |
| `telephone` | phone |  | Téléphone payeur / Payer phone |
| `reference` | string |  | Référence / Reference |
| `referenceExterne` | string |  | Référence opérateur / Provider reference |
| `statut` | enum (EN_ATTENTE, REUSSI, ECHOUE, ANNULE) | oui | Statut / Status |
| `date` | datetime |  | Date / Date |
| `auteur` | string |  | Enregistré par / Recorded by |

Lecture : tous les membres · écriture : `DIRECTION`, `COMPTABLE` · suppression : `DIRECTION`, `COMPTABLE`.

### Licence (`Licence`, table `licence`)

| Champ | Type | Obligatoire | Libellé |
|---|---|---|---|
| `numero` | string · auto `LIC-AAAA-00001` |  | N° de licence / Licence no. |
| `clientId` | → Client | oui | Client / Customer |
| `produitId` | → Produit | oui | Produit / Product |
| `cle` | string |  | Clé de licence / Licence key |
| `version` | string |  | Version installée / Installed version |
| `installation` | string |  | Lieu ou adresse d'installation / Installation |
| `achatLe` | date | oui | Achetée le / Purchased on |
| `montant` | money | oui | Prix (FCFA) / Price (XAF) |
| `maintenanceJusquau` | date |  | Maintenance jusqu'au / Maintenance until |
| `statut` | enum (ACTIVE, MAINTENANCE_EXPIREE, RESILIEE) | oui | Statut / Status |
| `personnalisations` | text |  | Personnalisations livrées / Customisations delivered |

Lecture : tous les membres · écriture : `DIRECTION`, `COMMERCIAL` · suppression : `DIRECTION`, `COMMERCIAL`.

### Demande (`Demande`, table `demande`)

| Champ | Type | Obligatoire | Libellé |
|---|---|---|---|
| `numero` | string · auto `DEM-AAAA-00001` |  | N° de demande / Request no. |
| `type` | enum (ESSAI, DEMO, LICENCE, SUR_MESURE, CONTACT) | oui | Type / Type |
| `produitId` | → Produit |  | Produit / Product |
| `nom` | string | oui | Nom / Name |
| `organisation` | string |  | Organisation / Organisation |
| `telephone` | phone | oui | Téléphone / Phone |
| `email` | email |  | E-mail / Email |
| `ville` | string |  | Ville / City |
| `message` | text |  | Message / Message |
| `statut` | enum (NOUVELLE, CONTACTEE, DEMO_PLANIFIEE, DEVIS_ENVOYE, GAGNEE, PERDUE) | oui | Statut / Status |
| `clientId` | → Client |  | Client créé / Customer |
| `assigneA` | string |  | Suivie par / Owner |
| `rdv` | datetime |  | Rendez-vous / Appointment |
| `montantDevis` | money |  | Montant du devis (FCFA) / Quote (XAF) |
| `notes` | text |  | Notes de suivi / Follow-up notes |

Lecture : tous les membres · écriture : `DIRECTION`, `COMMERCIAL`, `SUPPORT`, `COMPTABLE` · suppression : `DIRECTION`, `COMMERCIAL`, `SUPPORT`, `COMPTABLE`.

### Ticket (`Ticket`, table `ticket`)

| Champ | Type | Obligatoire | Libellé |
|---|---|---|---|
| `numero` | string · auto `TIC-AAAA-00001` |  | N° de ticket / Ticket no. |
| `produitId` | → Produit |  | Application / Application |
| `etablissement` | string |  | Établissement (locataire) / Organisation (tenant) |
| `etablissementSlug` | string |  | Identifiant de l’établissement / Organisation id |
| `clientId` | → Client |  | Entreprise cliente / Customer |
| `abonnementId` | → Abonnement |  | Abonnement / Subscription |
| `objet` | string | oui | Objet / Subject |
| `description` | text | oui | Description / Description |
| `priorite` | enum (NORMALE, HAUTE, BLOQUANTE) | oui | Priorité / Priority |
| `statut` | enum (OUVERT, EN_COURS, ATTENTE_CLIENT, RESOLU, FERME) | oui | Statut / Status |
| `origine` | enum (APPLICATION, ESPACE_CLIENT, CONSOLE) |  | Origine / Source |
| `auteur` | string |  | Signalé par / Reported by |
| `auteurEmail` | string |  | E-mail de l’auteur / Author e-mail |
| `aRepondre` | bool |  | À répondre / Awaiting reply |
| `dernierMessage` | datetime |  | Dernier message / Last message |
| `reponse` | text |  | Réponse / Answer |

Lecture : tous les membres · écriture : `DIRECTION`, `COMMERCIAL`, `SUPPORT`, `COMPTABLE` · suppression : `DIRECTION`, `COMMERCIAL`, `SUPPORT`, `COMPTABLE`.

### Article d’aide (`Article`, table `article`)

| Champ | Type | Obligatoire | Libellé |
|---|---|---|---|
| `titre` | string | oui | Titre / Title |
| `produitId` | → Produit |  | Application (vide = toutes) / Application (empty = all) |
| `categorie` | enum (DEMARRAGE, COMPTE, UTILISATION, FACTURATION, DEPANNAGE) | oui | Catégorie / Category |
| `resume` | string |  | Résumé (une phrase) / Summary (one sentence) |
| `contenu` | text | oui | Contenu / Content |
| `motsCles` | string |  | Mots-clés (séparés par des virgules) / Keywords (comma separated) |
| `publie` | bool |  | Publié / Published |
| `ordre` | int |  | Ordre d’affichage / Display order |

Lecture : tous les membres · écriture : `DIRECTION`, `SUPPORT` · suppression : `DIRECTION`, `SUPPORT`.

### Communication (`Communication`, table `communication`)

| Champ | Type | Obligatoire | Libellé |
|---|---|---|---|
| `objet` | string | oui | Objet / Subject |
| `canal` | enum (EMAIL, WHATSAPP, SMS) | oui | Canal / Channel |
| `cible` | enum (CLIENT, PRODUIT, ECHEANCES, TOUS) | oui | Destinataires / Audience |
| `clientId` | → Client |  | Client / Customer |
| `produitId` | → Produit |  | Produit / Product |
| `corps` | text | oui | Message / Message |
| `automatique` | enum (NON, BIENVENUE, RAPPEL_ECHEANCE, PAIEMENT, SUSPENSION) |  | Envoi automatique / Automatic |
| `statut` | enum (BROUILLON, ENVOYE, PARTIEL, ECHEC) | oui | Statut / Status |
| `envoyeLe` | datetime |  | Envoyé le / Sent on |
| `destinataires` | int |  | Destinataires / Recipients |
| `auteur` | string |  | Auteur / Author |

Lecture : tous les membres · écriture : `DIRECTION`, `COMMERCIAL`, `SUPPORT` · suppression : `DIRECTION`, `COMMERCIAL`, `SUPPORT`.

