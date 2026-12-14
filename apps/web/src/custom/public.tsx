/**
 * Pages publiques de la console (fichier conservé par le générateur).
 * Les tarifs de toutes les applications sont sur l'accueil : /tarifs y renvoie.
 */
import { Navigate, type RouteObject } from 'react-router';

export const publicRoutes: RouteObject[] = [
  { path: '/tarifs', element: <Navigate to="/#tarifs" replace /> },
];
