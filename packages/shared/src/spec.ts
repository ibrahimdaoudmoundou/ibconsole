// Fichier généré par generator/generate.mjs (specs/ibconsole.json). Modifier la spec puis régénérer.
import type { ProductSpec } from './types.js';

export const spec: ProductSpec = {
  "slug": "ibconsole",
  "name": "IBTech Console",
  "tagline": "Produits, clients, abonnements, licences et paiements des applications IBTech.",
  "taglineEn": "Products, customers, subscriptions, licences and payments for IBTech applications.",
  "roles": [
    "DIRECTION",
    "COMMERCIAL",
    "SUPPORT",
    "COMPTABLE"
  ],
  "subdomain": "console",
  "sector": "Plateforme IBTech",
  "modules": [
    {
      "key": "pilotage",
      "label": "Pilotage",
      "labelEn": "Overview",
      "icon": "LayoutDashboard"
    },
    {
      "key": "clients",
      "label": "Clients",
      "labelEn": "Customers",
      "icon": "Users"
    },
    {
      "key": "ventes",
      "label": "Abonnements et ventes",
      "labelEn": "Subscriptions and sales",
      "icon": "Repeat"
    },
    {
      "key": "commercial",
      "label": "Commercial",
      "labelEn": "Sales pipeline",
      "icon": "Megaphone"
    },
    {
      "key": "catalogue",
      "label": "Catalogue",
      "labelEn": "Catalogue",
      "icon": "Package"
    },
    {
      "key": "communications",
      "label": "Communications",
      "labelEn": "Communications",
      "icon": "Send"
    },
    {
      "key": "identites",
      "label": "Identités (IBKeys)",
      "labelEn": "Identities (IBKeys)",
      "icon": "KeyRound"
    },
    {
      "key": "support",
      "label": "Assistance",
      "labelEn": "Support",
      "icon": "LifeBuoy"
    }
  ],
  "entities": [
    {
      "name": "Produit",
      "label": "Produit",
      "labelEn": "Product",
      "plural": "Produits",
      "pluralEn": "Products",
      "module": "catalogue",
      "display": "nom",
      "write": [
        "DIRECTION"
      ],
      "fields": [
        {
          "name": "code",
          "type": "string",
          "label": "Code (identifiant)",
          "labelEn": "Code",
          "required": true,
          "list": true,
          "search": true
        },
        {
          "name": "nom",
          "type": "string",
          "label": "Nom",
          "labelEn": "Name",
          "required": true,
          "list": true,
          "search": true
        },
        {
          "name": "secteur",
          "type": "string",
          "label": "Secteur",
          "labelEn": "Sector",
          "list": true
        },
        {
          "name": "accroche",
          "type": "string",
          "label": "Accroche",
          "labelEn": "Tagline"
        },
        {
          "name": "adresse",
          "type": "string",
          "label": "Adresse publique",
          "labelEn": "Public URL",
          "list": true
        },
        {
          "name": "apiUrl",
          "type": "string",
          "label": "Adresse du service",
          "labelEn": "Service URL"
        },
        {
          "name": "statut",
          "type": "enum",
          "label": "Statut",
          "labelEn": "Status",
          "values": [
            "EN_LIGNE",
            "BIENTOT",
            "PRIVE",
            "RETIRE"
          ],
          "required": true,
          "list": true
        },
        {
          "name": "multiStructure",
          "type": "bool",
          "label": "Abonnement en ligne possible",
          "labelEn": "Online subscription",
          "list": true
        },
        {
          "name": "prixLicence",
          "type": "money",
          "label": "Licence — à partir de (FCFA)",
          "labelEn": "Licence from (XAF)",
          "list": true
        },
        {
          "name": "maintenanceAnnuelle",
          "type": "money",
          "label": "Maintenance annuelle (FCFA)",
          "labelEn": "Yearly maintenance (XAF)"
        },
        {
          "name": "ordre",
          "type": "int",
          "label": "Ordre d'affichage",
          "labelEn": "Display order"
        }
      ],
      "unique": [
        [
          "code"
        ]
      ]
    },
    {
      "name": "Formule",
      "label": "Formule",
      "labelEn": "Plan",
      "plural": "Formules",
      "pluralEn": "Plans",
      "module": "catalogue",
      "display": "nom",
      "write": [
        "DIRECTION"
      ],
      "fields": [
        {
          "name": "produitId",
          "type": "ref",
          "label": "Produit",
          "labelEn": "Product",
          "ref": "Produit",
          "required": true,
          "list": true
        },
        {
          "name": "code",
          "type": "enum",
          "label": "Niveau",
          "labelEn": "Tier",
          "values": [
            "ESSENTIEL",
            "PRO",
            "ENTREPRISE"
          ],
          "required": true,
          "list": true
        },
        {
          "name": "nom",
          "type": "string",
          "label": "Nom",
          "labelEn": "Name",
          "required": true,
          "list": true
        },
        {
          "name": "prixMensuel",
          "type": "money",
          "label": "Prix mensuel (FCFA)",
          "labelEn": "Monthly price (XAF)",
          "required": true,
          "list": true
        },
        {
          "name": "prixAnnuel",
          "type": "money",
          "label": "Prix annuel (FCFA)",
          "labelEn": "Yearly price (XAF)",
          "required": true,
          "list": true
        },
        {
          "name": "utilisateursMax",
          "type": "int",
          "label": "Utilisateurs inclus",
          "labelEn": "Users included",
          "list": true
        },
        {
          "name": "details",
          "type": "text",
          "label": "Ce qui est inclus (une ligne par point)",
          "labelEn": "What is included (one per line)"
        },
        {
          "name": "actif",
          "type": "bool",
          "label": "Proposée",
          "labelEn": "Offered",
          "list": true
        }
      ],
      "unique": [
        [
          "produitId",
          "code"
        ]
      ]
    },
    {
      "name": "Client",
      "label": "Client",
      "labelEn": "Customer",
      "plural": "Clients",
      "pluralEn": "Customers",
      "module": "clients",
      "display": "nom",
      "fields": [
        {
          "name": "nom",
          "type": "string",
          "label": "Raison sociale ou nom",
          "labelEn": "Company or name",
          "required": true,
          "list": true,
          "search": true
        },
        {
          "name": "type",
          "type": "enum",
          "label": "Type",
          "labelEn": "Type",
          "values": [
            "ENTREPRISE",
            "ADMINISTRATION",
            "ONG",
            "EGLISE",
            "ECOLE",
            "CLINIQUE",
            "PARTICULIER",
            "AUTRE"
          ],
          "list": true
        },
        {
          "name": "contact",
          "type": "string",
          "label": "Personne de contact",
          "labelEn": "Contact person",
          "list": true,
          "search": true
        },
        {
          "name": "telephone",
          "type": "phone",
          "label": "Téléphone",
          "labelEn": "Phone",
          "list": true,
          "search": true
        },
        {
          "name": "email",
          "type": "email",
          "label": "E-mail",
          "labelEn": "Email",
          "search": true
        },
        {
          "name": "ville",
          "type": "string",
          "label": "Ville",
          "labelEn": "City",
          "list": true
        },
        {
          "name": "niu",
          "type": "string",
          "label": "NIU",
          "labelEn": "Tax ID"
        },
        {
          "name": "source",
          "type": "enum",
          "label": "Origine",
          "labelEn": "Source",
          "values": [
            "ESSAI",
            "DEMO",
            "COMMERCIAL",
            "RECOMMANDATION",
            "SALON",
            "AUTRE"
          ],
          "list": true
        },
        {
          "name": "proprietaireId",
          "type": "string",
          "label": "Compte IBKeys du titulaire",
          "labelEn": "IBKeys account"
        },
        {
          "name": "notes",
          "type": "text",
          "label": "Notes",
          "labelEn": "Notes"
        }
      ],
      "write": [
        "DIRECTION",
        "COMMERCIAL",
        "SUPPORT",
        "COMPTABLE"
      ]
    },
    {
      "name": "Abonnement",
      "label": "Abonnement",
      "labelEn": "Subscription",
      "plural": "Abonnements",
      "pluralEn": "Subscriptions",
      "module": "ventes",
      "display": "numero",
      "write": [
        "DIRECTION",
        "COMMERCIAL"
      ],
      "fields": [
        {
          "name": "numero",
          "type": "string",
          "label": "N° d'abonnement",
          "labelEn": "Subscription no.",
          "list": true,
          "search": true,
          "auto": "ABO"
        },
        {
          "name": "clientId",
          "type": "ref",
          "label": "Client",
          "labelEn": "Customer",
          "ref": "Client",
          "required": true,
          "list": true
        },
        {
          "name": "produitId",
          "type": "ref",
          "label": "Produit",
          "labelEn": "Product",
          "ref": "Produit",
          "required": true,
          "list": true
        },
        {
          "name": "formuleId",
          "type": "ref",
          "label": "Formule",
          "labelEn": "Plan",
          "ref": "Formule",
          "required": true,
          "list": true
        },
        {
          "name": "etablissement",
          "type": "string",
          "label": "Établissement",
          "labelEn": "Organisation",
          "required": true,
          "list": true,
          "search": true
        },
        {
          "name": "slug",
          "type": "string",
          "label": "Identifiant dans le produit",
          "labelEn": "Organisation id",
          "required": true,
          "search": true
        },
        {
          "name": "statut",
          "type": "enum",
          "label": "Statut",
          "labelEn": "Status",
          "values": [
            "ESSAI",
            "ACTIF",
            "EN_RETARD",
            "SUSPENDU",
            "RESILIE"
          ],
          "required": true,
          "list": true
        },
        {
          "name": "cycle",
          "type": "enum",
          "label": "Facturation",
          "labelEn": "Billing",
          "values": [
            "MENSUEL",
            "ANNUEL"
          ],
          "required": true,
          "list": true
        },
        {
          "name": "debut",
          "type": "date",
          "label": "Début",
          "labelEn": "Start",
          "required": true
        },
        {
          "name": "fin",
          "type": "date",
          "label": "Fin de période",
          "labelEn": "Period end",
          "required": true,
          "list": true
        },
        {
          "name": "montant",
          "type": "money",
          "label": "Montant de la période (FCFA)",
          "labelEn": "Period amount (XAF)"
        },
        {
          "name": "synchroLe",
          "type": "datetime",
          "label": "Dernière synchronisation",
          "labelEn": "Last sync"
        },
        {
          "name": "synchroErreur",
          "type": "text",
          "label": "Erreur de synchronisation",
          "labelEn": "Sync error"
        }
      ],
      "unique": [
        [
          "produitId",
          "slug"
        ]
      ]
    },
    {
      "name": "Facture",
      "label": "Facture",
      "labelEn": "Invoice",
      "plural": "Factures",
      "pluralEn": "Invoices",
      "module": "ventes",
      "display": "numero",
      "write": [
        "DIRECTION",
        "COMPTABLE"
      ],
      "fields": [
        {
          "name": "numero",
          "type": "string",
          "label": "N° de facture",
          "labelEn": "Invoice no.",
          "list": true,
          "search": true,
          "auto": "FAC"
        },
        {
          "name": "clientId",
          "type": "ref",
          "label": "Client",
          "labelEn": "Customer",
          "ref": "Client",
          "required": true,
          "list": true
        },
        {
          "name": "abonnementId",
          "type": "ref",
          "label": "Abonnement",
          "labelEn": "Subscription",
          "ref": "Abonnement"
        },
        {
          "name": "licenceId",
          "type": "ref",
          "label": "Licence",
          "labelEn": "Licence",
          "ref": "Licence"
        },
        {
          "name": "objet",
          "type": "string",
          "label": "Objet",
          "labelEn": "Subject",
          "required": true,
          "list": true,
          "search": true
        },
        {
          "name": "montant",
          "type": "money",
          "label": "Montant (FCFA)",
          "labelEn": "Amount (XAF)",
          "required": true,
          "list": true
        },
        {
          "name": "periodeMois",
          "type": "int",
          "label": "Mois couverts",
          "labelEn": "Months covered"
        },
        {
          "name": "statut",
          "type": "enum",
          "label": "Statut",
          "labelEn": "Status",
          "values": [
            "EMISE",
            "PAYEE",
            "ANNULEE"
          ],
          "required": true,
          "list": true
        },
        {
          "name": "echeance",
          "type": "date",
          "label": "Échéance",
          "labelEn": "Due date",
          "list": true
        },
        {
          "name": "payeeLe",
          "type": "date",
          "label": "Payée le",
          "labelEn": "Paid on"
        }
      ]
    },
    {
      "name": "Paiement",
      "label": "Paiement",
      "labelEn": "Payment",
      "plural": "Paiements",
      "pluralEn": "Payments",
      "module": "ventes",
      "display": "numero",
      "write": [
        "DIRECTION",
        "COMPTABLE"
      ],
      "fields": [
        {
          "name": "numero",
          "type": "string",
          "label": "N° de paiement",
          "labelEn": "Payment no.",
          "list": true,
          "search": true,
          "auto": "PAY"
        },
        {
          "name": "factureId",
          "type": "ref",
          "label": "Facture",
          "labelEn": "Invoice",
          "ref": "Facture",
          "required": true,
          "list": true
        },
        {
          "name": "montant",
          "type": "money",
          "label": "Montant (FCFA)",
          "labelEn": "Amount (XAF)",
          "required": true,
          "list": true
        },
        {
          "name": "methode",
          "type": "enum",
          "label": "Mode",
          "labelEn": "Method",
          "values": [
            "MTN_MOMO",
            "ORANGE_MONEY",
            "ESPECES",
            "VIREMENT",
            "CARTE"
          ],
          "required": true,
          "list": true
        },
        {
          "name": "telephone",
          "type": "phone",
          "label": "Téléphone payeur",
          "labelEn": "Payer phone"
        },
        {
          "name": "reference",
          "type": "string",
          "label": "Référence",
          "labelEn": "Reference",
          "search": true
        },
        {
          "name": "referenceExterne",
          "type": "string",
          "label": "Référence opérateur",
          "labelEn": "Provider reference"
        },
        {
          "name": "statut",
          "type": "enum",
          "label": "Statut",
          "labelEn": "Status",
          "values": [
            "EN_ATTENTE",
            "REUSSI",
            "ECHOUE",
            "ANNULE"
          ],
          "required": true,
          "list": true
        },
        {
          "name": "date",
          "type": "datetime",
          "label": "Date",
          "labelEn": "Date",
          "list": true
        },
        {
          "name": "auteur",
          "type": "string",
          "label": "Enregistré par",
          "labelEn": "Recorded by"
        }
      ]
    },
    {
      "name": "Licence",
      "label": "Licence",
      "labelEn": "Licence",
      "plural": "Licences",
      "pluralEn": "Licences",
      "module": "ventes",
      "display": "numero",
      "write": [
        "DIRECTION",
        "COMMERCIAL"
      ],
      "fields": [
        {
          "name": "numero",
          "type": "string",
          "label": "N° de licence",
          "labelEn": "Licence no.",
          "list": true,
          "search": true,
          "auto": "LIC"
        },
        {
          "name": "clientId",
          "type": "ref",
          "label": "Client",
          "labelEn": "Customer",
          "ref": "Client",
          "required": true,
          "list": true
        },
        {
          "name": "produitId",
          "type": "ref",
          "label": "Produit",
          "labelEn": "Product",
          "ref": "Produit",
          "required": true,
          "list": true
        },
        {
          "name": "cle",
          "type": "string",
          "label": "Clé de licence",
          "labelEn": "Licence key",
          "search": true
        },
        {
          "name": "version",
          "type": "string",
          "label": "Version installée",
          "labelEn": "Installed version",
          "list": true
        },
        {
          "name": "installation",
          "type": "string",
          "label": "Lieu ou adresse d'installation",
          "labelEn": "Installation"
        },
        {
          "name": "achatLe",
          "type": "date",
          "label": "Achetée le",
          "labelEn": "Purchased on",
          "required": true,
          "list": true
        },
        {
          "name": "montant",
          "type": "money",
          "label": "Prix (FCFA)",
          "labelEn": "Price (XAF)",
          "required": true
        },
        {
          "name": "maintenanceJusquau",
          "type": "date",
          "label": "Maintenance jusqu'au",
          "labelEn": "Maintenance until",
          "list": true
        },
        {
          "name": "statut",
          "type": "enum",
          "label": "Statut",
          "labelEn": "Status",
          "values": [
            "ACTIVE",
            "MAINTENANCE_EXPIREE",
            "RESILIEE"
          ],
          "required": true,
          "list": true
        },
        {
          "name": "personnalisations",
          "type": "text",
          "label": "Personnalisations livrées",
          "labelEn": "Customisations delivered"
        }
      ]
    },
    {
      "name": "Demande",
      "label": "Demande",
      "labelEn": "Request",
      "plural": "Demandes",
      "pluralEn": "Requests",
      "module": "commercial",
      "display": "numero",
      "fields": [
        {
          "name": "numero",
          "type": "string",
          "label": "N° de demande",
          "labelEn": "Request no.",
          "list": true,
          "search": true,
          "auto": "DEM"
        },
        {
          "name": "type",
          "type": "enum",
          "label": "Type",
          "labelEn": "Type",
          "values": [
            "ESSAI",
            "DEMO",
            "LICENCE",
            "SUR_MESURE",
            "CONTACT"
          ],
          "required": true,
          "list": true
        },
        {
          "name": "produitId",
          "type": "ref",
          "label": "Produit",
          "labelEn": "Product",
          "ref": "Produit",
          "list": true
        },
        {
          "name": "nom",
          "type": "string",
          "label": "Nom",
          "labelEn": "Name",
          "required": true,
          "list": true,
          "search": true
        },
        {
          "name": "organisation",
          "type": "string",
          "label": "Organisation",
          "labelEn": "Organisation",
          "list": true,
          "search": true
        },
        {
          "name": "telephone",
          "type": "phone",
          "label": "Téléphone",
          "labelEn": "Phone",
          "required": true,
          "list": true,
          "search": true
        },
        {
          "name": "email",
          "type": "email",
          "label": "E-mail",
          "labelEn": "Email",
          "search": true
        },
        {
          "name": "ville",
          "type": "string",
          "label": "Ville",
          "labelEn": "City"
        },
        {
          "name": "message",
          "type": "text",
          "label": "Message",
          "labelEn": "Message"
        },
        {
          "name": "statut",
          "type": "enum",
          "label": "Statut",
          "labelEn": "Status",
          "values": [
            "NOUVELLE",
            "CONTACTEE",
            "DEMO_PLANIFIEE",
            "DEVIS_ENVOYE",
            "GAGNEE",
            "PERDUE"
          ],
          "required": true,
          "list": true
        },
        {
          "name": "clientId",
          "type": "ref",
          "label": "Client créé",
          "labelEn": "Customer",
          "ref": "Client"
        },
        {
          "name": "assigneA",
          "type": "string",
          "label": "Suivie par",
          "labelEn": "Owner",
          "list": true
        },
        {
          "name": "rdv",
          "type": "datetime",
          "label": "Rendez-vous",
          "labelEn": "Appointment",
          "list": true
        },
        {
          "name": "montantDevis",
          "type": "money",
          "label": "Montant du devis (FCFA)",
          "labelEn": "Quote (XAF)"
        },
        {
          "name": "notes",
          "type": "text",
          "label": "Notes de suivi",
          "labelEn": "Follow-up notes"
        }
      ],
      "write": [
        "DIRECTION",
        "COMMERCIAL",
        "SUPPORT",
        "COMPTABLE"
      ]
    },
    {
      "name": "Ticket",
      "label": "Ticket",
      "labelEn": "Ticket",
      "plural": "Tickets",
      "pluralEn": "Tickets",
      "module": "support",
      "display": "numero",
      "fields": [
        {
          "name": "numero",
          "type": "string",
          "label": "N° de ticket",
          "labelEn": "Ticket no.",
          "list": true,
          "search": true,
          "auto": "TIC"
        },
        {
          "name": "produitId",
          "type": "ref",
          "label": "Application",
          "labelEn": "Application",
          "ref": "Produit",
          "list": true
        },
        {
          "name": "etablissement",
          "type": "string",
          "label": "Établissement (locataire)",
          "labelEn": "Organisation (tenant)",
          "list": true,
          "search": true
        },
        {
          "name": "etablissementSlug",
          "type": "string",
          "label": "Identifiant de l’établissement",
          "labelEn": "Organisation id"
        },
        {
          "name": "clientId",
          "type": "ref",
          "label": "Entreprise cliente",
          "labelEn": "Customer",
          "ref": "Client",
          "list": true
        },
        {
          "name": "abonnementId",
          "type": "ref",
          "label": "Abonnement",
          "labelEn": "Subscription",
          "ref": "Abonnement"
        },
        {
          "name": "objet",
          "type": "string",
          "label": "Objet",
          "labelEn": "Subject",
          "required": true,
          "list": true,
          "search": true
        },
        {
          "name": "description",
          "type": "text",
          "label": "Description",
          "labelEn": "Description",
          "required": true
        },
        {
          "name": "priorite",
          "type": "enum",
          "label": "Priorité",
          "labelEn": "Priority",
          "values": [
            "NORMALE",
            "HAUTE",
            "BLOQUANTE"
          ],
          "required": true,
          "list": true
        },
        {
          "name": "statut",
          "type": "enum",
          "label": "Statut",
          "labelEn": "Status",
          "values": [
            "OUVERT",
            "EN_COURS",
            "ATTENTE_CLIENT",
            "RESOLU",
            "FERME"
          ],
          "required": true,
          "list": true
        },
        {
          "name": "origine",
          "type": "enum",
          "label": "Origine",
          "labelEn": "Source",
          "values": [
            "APPLICATION",
            "ESPACE_CLIENT",
            "CONSOLE"
          ],
          "list": true
        },
        {
          "name": "auteur",
          "type": "string",
          "label": "Signalé par",
          "labelEn": "Reported by",
          "list": true,
          "search": true
        },
        {
          "name": "auteurEmail",
          "type": "string",
          "label": "E-mail de l’auteur",
          "labelEn": "Author e-mail"
        },
        {
          "name": "aRepondre",
          "type": "bool",
          "label": "À répondre",
          "labelEn": "Awaiting reply",
          "list": true
        },
        {
          "name": "dernierMessage",
          "type": "datetime",
          "label": "Dernier message",
          "labelEn": "Last message",
          "list": true
        },
        {
          "name": "reponse",
          "type": "text",
          "label": "Réponse",
          "labelEn": "Answer"
        }
      ],
      "write": [
        "DIRECTION",
        "COMMERCIAL",
        "SUPPORT",
        "COMPTABLE"
      ]
    },
    {
      "name": "Article",
      "label": "Article d’aide",
      "labelEn": "Help article",
      "plural": "Articles d’aide",
      "pluralEn": "Help articles",
      "module": "support",
      "display": "titre",
      "write": [
        "DIRECTION",
        "SUPPORT"
      ],
      "fields": [
        {
          "name": "titre",
          "type": "string",
          "label": "Titre",
          "labelEn": "Title",
          "required": true,
          "list": true,
          "search": true
        },
        {
          "name": "produitId",
          "type": "ref",
          "label": "Application (vide = toutes)",
          "labelEn": "Application (empty = all)",
          "ref": "Produit",
          "list": true
        },
        {
          "name": "categorie",
          "type": "enum",
          "label": "Catégorie",
          "labelEn": "Category",
          "values": [
            "DEMARRAGE",
            "COMPTE",
            "UTILISATION",
            "FACTURATION",
            "DEPANNAGE"
          ],
          "required": true,
          "list": true
        },
        {
          "name": "resume",
          "type": "string",
          "label": "Résumé (une phrase)",
          "labelEn": "Summary (one sentence)",
          "search": true
        },
        {
          "name": "contenu",
          "type": "text",
          "label": "Contenu",
          "labelEn": "Content",
          "required": true
        },
        {
          "name": "motsCles",
          "type": "string",
          "label": "Mots-clés (séparés par des virgules)",
          "labelEn": "Keywords (comma separated)",
          "search": true
        },
        {
          "name": "publie",
          "type": "bool",
          "label": "Publié",
          "labelEn": "Published",
          "list": true
        },
        {
          "name": "ordre",
          "type": "int",
          "label": "Ordre d’affichage",
          "labelEn": "Display order"
        }
      ]
    },
    {
      "name": "Communication",
      "label": "Communication",
      "labelEn": "Message",
      "plural": "Communications",
      "pluralEn": "Messages",
      "module": "communications",
      "display": "objet",
      "write": [
        "DIRECTION",
        "COMMERCIAL",
        "SUPPORT"
      ],
      "fields": [
        {
          "name": "objet",
          "type": "string",
          "label": "Objet",
          "labelEn": "Subject",
          "required": true,
          "list": true,
          "search": true
        },
        {
          "name": "canal",
          "type": "enum",
          "label": "Canal",
          "labelEn": "Channel",
          "values": [
            "EMAIL",
            "WHATSAPP",
            "SMS"
          ],
          "required": true,
          "list": true
        },
        {
          "name": "cible",
          "type": "enum",
          "label": "Destinataires",
          "labelEn": "Audience",
          "values": [
            "CLIENT",
            "PRODUIT",
            "ECHEANCES",
            "TOUS"
          ],
          "required": true,
          "list": true
        },
        {
          "name": "clientId",
          "type": "ref",
          "label": "Client",
          "labelEn": "Customer",
          "ref": "Client",
          "list": true
        },
        {
          "name": "produitId",
          "type": "ref",
          "label": "Produit",
          "labelEn": "Product",
          "ref": "Produit",
          "list": true
        },
        {
          "name": "corps",
          "type": "text",
          "label": "Message",
          "labelEn": "Message",
          "required": true
        },
        {
          "name": "automatique",
          "type": "enum",
          "label": "Envoi automatique",
          "labelEn": "Automatic",
          "values": [
            "NON",
            "BIENVENUE",
            "RAPPEL_ECHEANCE",
            "PAIEMENT",
            "SUSPENSION"
          ],
          "list": true
        },
        {
          "name": "statut",
          "type": "enum",
          "label": "Statut",
          "labelEn": "Status",
          "values": [
            "BROUILLON",
            "ENVOYE",
            "PARTIEL",
            "ECHEC"
          ],
          "required": true,
          "list": true
        },
        {
          "name": "envoyeLe",
          "type": "datetime",
          "label": "Envoyé le",
          "labelEn": "Sent on",
          "list": true
        },
        {
          "name": "destinataires",
          "type": "int",
          "label": "Destinataires",
          "labelEn": "Recipients",
          "list": true
        },
        {
          "name": "auteur",
          "type": "string",
          "label": "Auteur",
          "labelEn": "Author"
        }
      ]
    }
  ]
};
