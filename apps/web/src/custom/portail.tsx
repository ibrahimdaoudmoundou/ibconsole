/**
 * Espace externe (parents, clients…) — fichier conservé par le générateur.
 * Les comptes dont le rôle figure dans spec.portail.roles voient uniquement ces pages,
 * dans une interface simplifiée, et n'appellent que /api/portail/*.
 */
import type { RouteObject } from 'react-router';
import { Empty } from '../components/ui';

export const portailRoutes: RouteObject[] = [
  { index: true, element: <Empty>Espace en préparation.</Empty> },
];
