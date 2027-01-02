/** Catalogue initial (généré depuis les fiches produits de l'usine ; les prix se modifient ensuite dans la console). */
export const CATALOGUE_DEFAUT = [
  {
    "code": "ibschool",
    "nom": "IBSchool",
    "secteur": "Éducation et formation",
    "accroche": "Inscriptions, scolarité, notes, bulletins et parents connectés.",
    "adresse": "https://school.ibtech.click",
    "apiUrl": "https://ibschool-demo.onrender.com",
    "ordre": 1,
    "prixLicence": 1500000,
    "maintenanceAnnuelle": 300000,
    "formules": [
      {
        "code": "ESSENTIEL",
        "nom": "Essentiel",
        "prixMensuel": 15000,
        "prixAnnuel": 150000,
        "utilisateursMax": 5
      },
      {
        "code": "PRO",
        "nom": "Pro",
        "prixMensuel": 35000,
        "prixAnnuel": 350000,
        "utilisateursMax": 15
      },
      {
        "code": "ENTREPRISE",
        "nom": "Entreprise",
        "prixMensuel": 75000,
        "prixAnnuel": 750000,
        "utilisateursMax": null
      }
    ]
  },
  {
    "code": "ibsante",
    "nom": "IBSanté",
    "secteur": "Santé et cliniques",
    "accroche": "Rendez-vous, dossiers patients, pharmacie, facturation et rappels.",
    "adresse": "https://sante.ibtech.click",
    "apiUrl": "https://ibsante-demo.onrender.com",
    "ordre": 2,
    "prixLicence": 2000000,
    "maintenanceAnnuelle": 400000,
    "formules": [
      {
        "code": "ESSENTIEL",
        "nom": "Essentiel",
        "prixMensuel": 20000,
        "prixAnnuel": 200000,
        "utilisateursMax": 5
      },
      {
        "code": "PRO",
        "nom": "Pro",
        "prixMensuel": 45000,
        "prixAnnuel": 450000,
        "utilisateursMax": 15
      },
      {
        "code": "ENTREPRISE",
        "nom": "Entreprise",
        "prixMensuel": 90000,
        "prixAnnuel": 900000,
        "utilisateursMax": null
      }
    ]
  },
  {
    "code": "ibcommerce",
    "nom": "IBCommerce",
    "secteur": "PME et commerces",
    "accroche": "Catalogue, caisse, stock, commandes et suivi des ventes.",
    "adresse": "https://commerce.ibtech.click",
    "apiUrl": "https://ibcommerce-demo.onrender.com",
    "ordre": 3,
    "prixLicence": 750000,
    "maintenanceAnnuelle": 150000,
    "formules": [
      {
        "code": "ESSENTIEL",
        "nom": "Essentiel",
        "prixMensuel": 10000,
        "prixAnnuel": 100000,
        "utilisateursMax": 5
      },
      {
        "code": "PRO",
        "nom": "Pro",
        "prixMensuel": 25000,
        "prixAnnuel": 250000,
        "utilisateursMax": 15
      },
      {
        "code": "ENTREPRISE",
        "nom": "Entreprise",
        "prixMensuel": 50000,
        "prixAnnuel": 500000,
        "utilisateursMax": null
      }
    ]
  },
  {
    "code": "ibhotel",
    "nom": "IBHotel",
    "secteur": "Hôtellerie et restauration",
    "accroche": "Réservations, chambres, restaurant, stock et avis clients.",
    "adresse": "https://hotel.ibtech.click",
    "apiUrl": "https://ibhotel-demo.onrender.com",
    "ordre": 4,
    "prixLicence": 1800000,
    "maintenanceAnnuelle": 350000,
    "formules": [
      {
        "code": "ESSENTIEL",
        "nom": "Essentiel",
        "prixMensuel": 20000,
        "prixAnnuel": 200000,
        "utilisateursMax": 5
      },
      {
        "code": "PRO",
        "nom": "Pro",
        "prixMensuel": 45000,
        "prixAnnuel": 450000,
        "utilisateursMax": 15
      },
      {
        "code": "ENTREPRISE",
        "nom": "Entreprise",
        "prixMensuel": 90000,
        "prixAnnuel": 900000,
        "utilisateursMax": null
      }
    ]
  },
  {
    "code": "ibimmo",
    "nom": "IBImmo",
    "secteur": "Immobilier et gestion locative",
    "accroche": "Biens, locataires, baux, loyers, quittances et maintenance.",
    "adresse": "https://immo.ibtech.click",
    "apiUrl": "https://ibimmo-demo.onrender.com",
    "ordre": 5,
    "prixLicence": 1200000,
    "maintenanceAnnuelle": 250000,
    "formules": [
      {
        "code": "ESSENTIEL",
        "nom": "Essentiel",
        "prixMensuel": 15000,
        "prixAnnuel": 150000,
        "utilisateursMax": 5
      },
      {
        "code": "PRO",
        "nom": "Pro",
        "prixMensuel": 30000,
        "prixAnnuel": 300000,
        "utilisateursMax": 15
      },
      {
        "code": "ENTREPRISE",
        "nom": "Entreprise",
        "prixMensuel": 60000,
        "prixAnnuel": 600000,
        "utilisateursMax": null
      }
    ]
  },
  {
    "code": "ibeglise",
    "nom": "IBÉglise",
    "secteur": "Églises et communautés",
    "accroche": "Membres, familles, activités, dons et communication.",
    "adresse": "https://eglise.ibtech.click",
    "apiUrl": "https://ibeglise-demo.onrender.com",
    "ordre": 6,
    "prixLicence": 600000,
    "maintenanceAnnuelle": 120000,
    "formules": [
      {
        "code": "ESSENTIEL",
        "nom": "Essentiel",
        "prixMensuel": 7500,
        "prixAnnuel": 75000,
        "utilisateursMax": 5
      },
      {
        "code": "PRO",
        "nom": "Pro",
        "prixMensuel": 15000,
        "prixAnnuel": 150000,
        "utilisateursMax": 15
      },
      {
        "code": "ENTREPRISE",
        "nom": "Entreprise",
        "prixMensuel": 35000,
        "prixAnnuel": 350000,
        "utilisateursMax": null
      }
    ]
  },
  {
    "code": "ibong",
    "nom": "IBONG",
    "secteur": "ONG et projets de développement",
    "accroche": "Collecte terrain, bénéficiaires, indicateurs et rapports bailleurs.",
    "adresse": "https://ong.ibtech.click",
    "apiUrl": "https://ibong-demo.onrender.com",
    "ordre": 7,
    "prixLicence": 2500000,
    "maintenanceAnnuelle": 500000,
    "formules": [
      {
        "code": "ESSENTIEL",
        "nom": "Essentiel",
        "prixMensuel": 25000,
        "prixAnnuel": 250000,
        "utilisateursMax": 5
      },
      {
        "code": "PRO",
        "nom": "Pro",
        "prixMensuel": 55000,
        "prixAnnuel": 550000,
        "utilisateursMax": 15
      },
      {
        "code": "ENTREPRISE",
        "nom": "Entreprise",
        "prixMensuel": 110000,
        "prixAnnuel": 1100000,
        "utilisateursMax": null
      }
    ]
  },
  {
    "code": "ibcabinet",
    "nom": "IBCabinet",
    "secteur": "Cabinets et professions libérales",
    "accroche": "Dossiers clients, agenda, temps passé, facturation et relances.",
    "adresse": "https://cabinet.ibtech.click",
    "apiUrl": "https://ibcabinet-demo.onrender.com",
    "ordre": 8,
    "prixLicence": 1000000,
    "maintenanceAnnuelle": 200000,
    "formules": [
      {
        "code": "ESSENTIEL",
        "nom": "Essentiel",
        "prixMensuel": 12500,
        "prixAnnuel": 125000,
        "utilisateursMax": 5
      },
      {
        "code": "PRO",
        "nom": "Pro",
        "prixMensuel": 30000,
        "prixAnnuel": 300000,
        "utilisateursMax": 15
      },
      {
        "code": "ENTREPRISE",
        "nom": "Entreprise",
        "prixMensuel": 60000,
        "prixAnnuel": 600000,
        "utilisateursMax": null
      }
    ]
  },
  {
    "code": "iblogistique",
    "nom": "IBLogistique",
    "secteur": "Logistique et transport",
    "accroche": "Expéditions, suivi des colis, flotte, chauffeurs et livraisons.",
    "adresse": "https://logistique.ibtech.click",
    "apiUrl": "https://iblogistique-demo.onrender.com",
    "ordre": 9,
    "prixLicence": 2000000,
    "maintenanceAnnuelle": 400000,
    "formules": [
      {
        "code": "ESSENTIEL",
        "nom": "Essentiel",
        "prixMensuel": 20000,
        "prixAnnuel": 200000,
        "utilisateursMax": 5
      },
      {
        "code": "PRO",
        "nom": "Pro",
        "prixMensuel": 45000,
        "prixAnnuel": 450000,
        "utilisateursMax": 15
      },
      {
        "code": "ENTREPRISE",
        "nom": "Entreprise",
        "prixMensuel": 90000,
        "prixAnnuel": 900000,
        "utilisateursMax": null
      }
    ]
  },
  {
    "code": "ibprod",
    "nom": "IBProd",
    "secteur": "Industrie et production",
    "accroche": "Ordres de fabrication, nomenclatures, stocks, maintenance et qualité.",
    "adresse": "https://prod.ibtech.click",
    "apiUrl": "https://ibprod-demo.onrender.com",
    "ordre": 10,
    "prixLicence": 3000000,
    "maintenanceAnnuelle": 600000,
    "formules": [
      {
        "code": "ESSENTIEL",
        "nom": "Essentiel",
        "prixMensuel": 30000,
        "prixAnnuel": 300000,
        "utilisateursMax": 5
      },
      {
        "code": "PRO",
        "nom": "Pro",
        "prixMensuel": 65000,
        "prixAnnuel": 650000,
        "utilisateursMax": 15
      },
      {
        "code": "ENTREPRISE",
        "nom": "Entreprise",
        "prixMensuel": 130000,
        "prixAnnuel": 1300000,
        "utilisateursMax": null
      }
    ]
  },
  {
    "code": "ibcourrier",
    "nom": "IBCourrier",
    "secteur": "Administrations et institutions",
    "accroche": "Courrier, circuits de validation, rapports et archivage.",
    "adresse": "https://courrier.ibtech.click",
    "apiUrl": "https://ibcourrier-demo.onrender.com",
    "ordre": 11,
    "prixLicence": 2000000,
    "maintenanceAnnuelle": 400000,
    "formules": [
      {
        "code": "ESSENTIEL",
        "nom": "Essentiel",
        "prixMensuel": 20000,
        "prixAnnuel": 200000,
        "utilisateursMax": 5
      },
      {
        "code": "PRO",
        "nom": "Pro",
        "prixMensuel": 45000,
        "prixAnnuel": 450000,
        "utilisateursMax": 15
      },
      {
        "code": "ENTREPRISE",
        "nom": "Entreprise",
        "prixMensuel": 90000,
        "prixAnnuel": 900000,
        "utilisateursMax": null
      }
    ]
  },
  /* Applications connectées (sans API plateforme) : privées, la Console tient abonnements, paiements et assistance. */
  {
    "code": "ibtrans",
    "nom": "IBTrans",
    "secteur": "Transport et agences de voyage",
    "accroche": "Billetterie, guichets, embarquement et colis des agences de voyage.",
    "adresse": "https://trans.ibtech.click",
    "apiUrl": null,
    "statut": "PRIVE",
    "multiStructure": false,
    "ordre": 20,
    "prixLicence": 0,
    "maintenanceAnnuelle": 0,
    "formules": [
      {
        "code": "ESSENTIEL",
        "nom": "Essentiel",
        "prixMensuel": 15000,
        "prixAnnuel": 150000,
        "utilisateursMax": 5
      },
      {
        "code": "PRO",
        "nom": "Pro",
        "prixMensuel": 35000,
        "prixAnnuel": 350000,
        "utilisateursMax": 15
      },
      {
        "code": "ENTREPRISE",
        "nom": "Entreprise",
        "prixMensuel": 75000,
        "prixAnnuel": 750000,
        "utilisateursMax": null
      }
    ]
  },
{
    "code": "pressing",
    "nom": "IBPressing",
    "secteur": "Pressings et blanchisseries",
    "accroche": "Dépôts, tickets, retraits et WhatsApp pour les pressings multi-boutiques.",
    "adresse": "https://massco.ibtech.click",
    "apiUrl": "https://pressing-demo.onrender.com",
    "statut": "PRIVE",
    "multiStructure": false,
    "ordre": 21,
    "prixLicence": 0,
    "maintenanceAnnuelle": 0,
    "formules": [
      {
        "code": "ESSENTIEL",
        "nom": "Essentiel",
        "prixMensuel": 15000,
        "prixAnnuel": 150000,
        "utilisateursMax": 5
      },
      {
        "code": "PRO",
        "nom": "Pro",
        "prixMensuel": 35000,
        "prixAnnuel": 350000,
        "utilisateursMax": 15
      },
      {
        "code": "ENTREPRISE",
        "nom": "Entreprise",
        "prixMensuel": 75000,
        "prixAnnuel": 750000,
        "utilisateursMax": null
      }
    ]
  },
{
    "code": "ibagri",
    "nom": "Plateforme agricole",
    "secteur": "Agriculture",
    "accroche": "Vitrine de l'exploitation et gestion de terrain (parcelles, récoltes, ventes).",
    "adresse": "https://agri.ibtech.click",
    "apiUrl": "https://agri-demo-rr4c.onrender.com",
    "statut": "PRIVE",
    "multiStructure": false,
    "ordre": 22,
    "prixLicence": 0,
    "maintenanceAnnuelle": 0,
    "formules": [
      {
        "code": "ESSENTIEL",
        "nom": "Essentiel",
        "prixMensuel": 15000,
        "prixAnnuel": 150000,
        "utilisateursMax": 5
      },
      {
        "code": "PRO",
        "nom": "Pro",
        "prixMensuel": 35000,
        "prixAnnuel": 350000,
        "utilisateursMax": 15
      },
      {
        "code": "ENTREPRISE",
        "nom": "Entreprise",
        "prixMensuel": 75000,
        "prixAnnuel": 750000,
        "utilisateursMax": null
      }
    ]
  },
{
    "code": "ibassets",
    "nom": "IBAssets",
    "secteur": "Gestion de parc",
    "accroche": "Inventaire et suivi du parc informatique et du matériel.",
    "adresse": "https://assets.ibtech.click",
    "apiUrl": null,
    "statut": "PRIVE",
    "multiStructure": false,
    "ordre": 23,
    "prixLicence": 0,
    "maintenanceAnnuelle": 0,
    "formules": [
      {
        "code": "ESSENTIEL",
        "nom": "Essentiel",
        "prixMensuel": 15000,
        "prixAnnuel": 150000,
        "utilisateursMax": 5
      },
      {
        "code": "PRO",
        "nom": "Pro",
        "prixMensuel": 35000,
        "prixAnnuel": 350000,
        "utilisateursMax": 15
      },
      {
        "code": "ENTREPRISE",
        "nom": "Entreprise",
        "prixMensuel": 75000,
        "prixAnnuel": 750000,
        "utilisateursMax": null
      }
    ]
  },
{
    "code": "delegation-postes",
    "nom": "Portail des Délégations des Postes et Télécommunications",
    "secteur": "Administration",
    "accroche": "Portail des Délégations régionales des Postes et Télécommunications.",
    "adresse": "https://delegation.ibtech.click",
    "apiUrl": null,
    "statut": "PRIVE",
    "multiStructure": false,
    "ordre": 24,
    "prixLicence": 0,
    "maintenanceAnnuelle": 0,
    "formules": [
      {
        "code": "ESSENTIEL",
        "nom": "Essentiel",
        "prixMensuel": 15000,
        "prixAnnuel": 150000,
        "utilisateursMax": 5
      },
      {
        "code": "PRO",
        "nom": "Pro",
        "prixMensuel": 35000,
        "prixAnnuel": 350000,
        "utilisateursMax": 15
      },
      {
        "code": "ENTREPRISE",
        "nom": "Entreprise",
        "prixMensuel": 75000,
        "prixAnnuel": 750000,
        "utilisateursMax": null
      }
    ]
  },
{
    "code": "maison-du-leader",
    "nom": "Maison du Leader",
    "secteur": "Églises",
    "accroche": "Application de la Maison du Leader (Station Ndoumbi).",
    "adresse": "https://maison-du-leader.ibtech.click",
    "apiUrl": null,
    "statut": "PRIVE",
    "multiStructure": false,
    "ordre": 25,
    "prixLicence": 0,
    "maintenanceAnnuelle": 0,
    "formules": [
      {
        "code": "ESSENTIEL",
        "nom": "Essentiel",
        "prixMensuel": 15000,
        "prixAnnuel": 150000,
        "utilisateursMax": 5
      },
      {
        "code": "PRO",
        "nom": "Pro",
        "prixMensuel": 35000,
        "prixAnnuel": 350000,
        "utilisateursMax": 15
      },
      {
        "code": "ENTREPRISE",
        "nom": "Entreprise",
        "prixMensuel": 75000,
        "prixAnnuel": 750000,
        "utilisateursMax": null
      }
    ]
  },
{
    "code": "cmci-ngaoundere",
    "nom": "CMCI Ngaoundéré",
    "secteur": "Églises",
    "accroche": "Application de la CMCI Ngaoundéré.",
    "adresse": "https://cmcingaoundere.ibtech.click",
    "apiUrl": null,
    "statut": "PRIVE",
    "multiStructure": false,
    "ordre": 26,
    "prixLicence": 0,
    "maintenanceAnnuelle": 0,
    "formules": [
      {
        "code": "ESSENTIEL",
        "nom": "Essentiel",
        "prixMensuel": 15000,
        "prixAnnuel": 150000,
        "utilisateursMax": 5
      },
      {
        "code": "PRO",
        "nom": "Pro",
        "prixMensuel": 35000,
        "prixAnnuel": 350000,
        "utilisateursMax": 15
      },
      {
        "code": "ENTREPRISE",
        "nom": "Entreprise",
        "prixMensuel": 75000,
        "prixAnnuel": 750000,
        "utilisateursMax": null
      }
    ]
  },
{
    "code": "massa",
    "nom": "Massa Construction",
    "secteur": "BTP",
    "accroche": "Site et outils de Massa Construction.",
    "adresse": "https://massa.ibtech.click",
    "apiUrl": null,
    "statut": "PRIVE",
    "multiStructure": false,
    "ordre": 27,
    "prixLicence": 0,
    "maintenanceAnnuelle": 0,
    "formules": [
      {
        "code": "ESSENTIEL",
        "nom": "Essentiel",
        "prixMensuel": 15000,
        "prixAnnuel": 150000,
        "utilisateursMax": 5
      },
      {
        "code": "PRO",
        "nom": "Pro",
        "prixMensuel": 35000,
        "prixAnnuel": 350000,
        "utilisateursMax": 15
      },
      {
        "code": "ENTREPRISE",
        "nom": "Entreprise",
        "prixMensuel": 75000,
        "prixAnnuel": 750000,
        "utilisateursMax": null
      }
    ]
  },
{
    "code": "dailylife",
    "nom": "DailyLife",
    "secteur": "Vie quotidienne",
    "accroche": "Application DailyLife.",
    "adresse": "https://dailylife.ibtech.click",
    "apiUrl": null,
    "statut": "PRIVE",
    "multiStructure": false,
    "ordre": 28,
    "prixLicence": 0,
    "maintenanceAnnuelle": 0,
    "formules": [
      {
        "code": "ESSENTIEL",
        "nom": "Essentiel",
        "prixMensuel": 15000,
        "prixAnnuel": 150000,
        "utilisateursMax": 5
      },
      {
        "code": "PRO",
        "nom": "Pro",
        "prixMensuel": 35000,
        "prixAnnuel": 350000,
        "utilisateursMax": 15
      },
      {
        "code": "ENTREPRISE",
        "nom": "Entreprise",
        "prixMensuel": 75000,
        "prixAnnuel": 750000,
        "utilisateursMax": null
      }
    ]
  },
{
    "code": "sans-filtre",
    "nom": "Sans Filtre",
    "secteur": "Grand public",
    "accroche": "Messages et votes anonymes pour les statuts WhatsApp.",
    "adresse": null,
    "apiUrl": null,
    "statut": "PRIVE",
    "multiStructure": false,
    "ordre": 29,
    "prixLicence": 0,
    "maintenanceAnnuelle": 0,
    "formules": [
      {
        "code": "ESSENTIEL",
        "nom": "Essentiel",
        "prixMensuel": 15000,
        "prixAnnuel": 150000,
        "utilisateursMax": 5
      },
      {
        "code": "PRO",
        "nom": "Pro",
        "prixMensuel": 35000,
        "prixAnnuel": 350000,
        "utilisateursMax": 15
      },
      {
        "code": "ENTREPRISE",
        "nom": "Entreprise",
        "prixMensuel": 75000,
        "prixAnnuel": 750000,
        "utilisateursMax": null
      }
    ]
  },
{
    "code": "ibai",
    "nom": "IBai",
    "secteur": "Grand public",
    "accroche": "Toutes les IA sur une seule planche : discussion, comparaison, images, dictée et agent pour les applications IBTech.",
    "adresse": "https://ai.ibtech.click",
    "apiUrl": "https://ibai-demo.onrender.com",
    "statut": "EN_LIGNE",
    "multiStructure": false,
    "ordre": 12,
    "prixLicence": 2500000,
    "maintenanceAnnuelle": 500000,
    "formules": [
      {
        "code": "ESSENTIEL",
        "nom": "Essentiel",
        "prixMensuel": 3000,
        "prixAnnuel": 30000,
        "utilisateursMax": 1
      },
      {
        "code": "PRO",
        "nom": "Pro",
        "prixMensuel": 25000,
        "prixAnnuel": 250000,
        "utilisateursMax": 10
      },
      {
        "code": "ENTREPRISE",
        "nom": "Entreprise",
        "prixMensuel": 75000,
        "prixAnnuel": 750000,
        "utilisateursMax": null
      }
    ]
  }
] as const;
