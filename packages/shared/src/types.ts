/** Contrat métier d'un produit IBTech : lu par l'API (tables, validation) et le web (menus, listes, formulaires). */
export type FieldType = 'string' | 'text' | 'int' | 'money' | 'decimal' | 'bool' | 'date' | 'datetime' | 'enum' | 'ref' | 'phone' | 'email';

export interface FieldSpec {
  name: string;
  type: FieldType;
  label: string;
  labelEn: string;
  required?: boolean;
  /** Valeurs pour type enum (codes stables, en majuscules). */
  values?: readonly string[];
  /** Entité cible pour type ref. */
  ref?: string;
  /** Affiché dans la liste. */
  list?: boolean;
  /** Utilisé par la recherche plein texte. */
  search?: boolean;
  /** Numérotation automatique si vide : préfixe, ex. "FAC" → FAC-2026-00001 (remise à zéro chaque année). */
  auto?: string;
  /** Donnée confidentielle (flag c) : lue et modifiée seulement par les rôles `confidentiel` de l'entité. */
  confidentiel?: boolean;
}

export interface EntitySpec {
  name: string;
  label: string;
  labelEn: string;
  plural: string;
  pluralEn: string;
  module: string;
  /** Nom de la table SQL si différent du nom d'entité (ex. mot réservé). */
  table?: string;
  /** Champ utilisé pour afficher l'enregistrement (listes déroulantes, titres). */
  display: string;
  /** Combinaisons de champs uniques au sein d'une organisation (ex. une note par élève et par évaluation). */
  unique?: readonly (readonly string[])[];
  /** Rôles autorisés à créer/modifier/supprimer. Vide = tous les rôles de l'application. */
  write?: readonly string[];
  /**
   * Rôles autorisés à lire. Absent = tous les membres. Quand il est défini, l'administrateur de la
   * plateforme n'y a pas accès d'office (données de santé, dossiers personnels).
   */
  read?: readonly string[];
  /** Rôles qui voient les champs confidentiels (flag c). Absent = rôles de lecture, puis d'écriture. */
  confidentiel?: readonly string[];
  fields: readonly FieldSpec[];
}

export interface ModuleSpec {
  key: string;
  label: string;
  labelEn: string;
  icon: string;
}

export interface ProductSpec {
  slug: string;
  name: string;
  tagline: string;
  taglineEn: string;
  /** Rôles IBKeys (resource_access.<slug>.roles). Le premier est le rôle de direction. */
  roles: readonly string[];
  /**
   * Espace externe (parents, clients, patients…) : rôles locaux qui n'accèdent qu'aux routes /api/portail/*.
   * Ces rôles ne sont pas des rôles IBKeys : ils sont attribués par le produit (jamais via l'écran Équipe).
   */
  portail?: { roles: readonly string[] };
  /** Présentation : navigation latérale (défaut) ou barre supérieure à onglets (axe de direction artistique). */
  ui?: { navigation?: 'sidebar' | 'topbar' | 'rail' };
  /** Sous-domaine de ibtech.click et secteur (vitrine). */
  subdomain?: string;
  sector?: string;
  /** Offre commerciale par défaut (les prix à jour viennent d'IBTech Console). */
  offre?: OffreSpec;
  modules: readonly ModuleSpec[];
  entities: readonly EntitySpec[];
}

export interface FormuleSpec { code: 'ESSENTIEL' | 'PRO' | 'ENTREPRISE'; nom: string; prixMensuel: number; prixAnnuel: number; utilisateursMax: number | null; details?: readonly string[] }
export interface OffreSpec { formules: readonly FormuleSpec[]; licence: number; maintenanceAnnuelle: number; essaiJours: number }
