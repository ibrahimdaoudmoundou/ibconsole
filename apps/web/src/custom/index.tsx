/**
 * Extensions de IBTech Console (fichier conservé par le générateur).
 * - customRoutes  : pilotage (accueil), fiche client, accès par établissement, identités IBKeys, nouvel abonnement
 * - SansStructure : espace client (/compte, /essai) pour les comptes IBKeys qui ne sont pas de l'équipe IBTech
 * - entityPanels  : gestes sous les fiches (convertir, clé de licence, envoyer, PDF…)
 */
import type { ComponentType } from 'react';
import type { RouteObject } from 'react-router';
import type { Row } from '../lib/api';
import { Pilotage } from '../console/Pilotage';
import { FicheClient } from '../console/FicheClient';
import { AccesEtablissement, Application, Applications, CompteIbkeys } from '../console/Identites';
import { EspaceClient, Essai } from '../console/EspaceClient';
import { Assistance } from '../console/Assistance';
import { DemandesEssai } from '../console/DemandesEssai';
import { Coquille as CoquilleConsole } from '../console/Coquille';
import { NouvelAbonnement, PanneauAbonnement, PanneauClient, PanneauCommunication, PanneauDemande, PanneauFacture, PanneauLicence, PanneauProduit } from '../console/Gestes';

/** `roles` : rôles qui voient le lien (absent = tous). */
export interface NavItem { module: string; to: string; label: string; labelEn: string; roles?: string[] }

export const customRoutes: RouteObject[] = [
  { index: true, element: <Pilotage /> },
  { path: 'clients/:id', element: <FicheClient /> },
  { path: 'acces/:id', element: <AccesEtablissement /> },
  { path: 'abonnements/nouveau', element: <NouvelAbonnement /> },
  { path: 'essais', element: <DemandesEssai /> },
  { path: 'assistance', element: <Assistance /> },
  { path: 'assistance/:id', element: <Assistance /> },
  { path: 'identites', element: <Applications /> },
  { path: 'identites/app/:clientId', element: <Application /> },
  { path: 'identites/compte/:id', element: <CompteIbkeys /> },
  // Un membre de l'équipe peut aussi tester le parcours d'essai
  { path: 'essai', element: <Essai /> },
];

export const customNav: NavItem[] = [
  { module: 'commercial', to: '/essais', label: 'Demandes d\'essai', labelEn: 'Trial requests', roles: ['DIRECTION', 'COMMERCIAL'] },
  { module: 'ventes', to: '/abonnements/nouveau', label: 'Nouvel abonnement', labelEn: 'New subscription', roles: ['DIRECTION', 'COMMERCIAL'] },
  { module: 'identites', to: '/identites', label: 'Applications IBKeys', labelEn: 'IBKeys applications', roles: ['DIRECTION', 'SUPPORT'] },
];

export const entityPanels: Record<string, ComponentType<{ id: string; row: Row }>> = {
  Client: PanneauClient,
  Abonnement: PanneauAbonnement,
  Demande: PanneauDemande,
  Licence: PanneauLicence,
  Communication: PanneauCommunication,
  Facture: PanneauFacture,
  Produit: PanneauProduit,
};
export const entityActions: Record<string, ComponentType> = {};

/** Comptes sans structure dans la console : l'espace client IBTech. */
export const SansStructure = EspaceClient;

/** En-tête et menu propres à la console (barre du haut, menu par familles, cloche, compte). */
export const Coquille = CoquilleConsole;
