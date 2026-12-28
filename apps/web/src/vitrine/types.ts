/** Contenu de la vitrine publique d'un produit (rédigé dans custom/vitrine.ts). */
export interface PageGuide {
  /** Identifiant dans l'adresse : /docs/<slug>. */
  slug: string;
  titre: string;
  /** Texte en Markdown simple : titres #, listes -, 1., tableaux |, **gras**, `code`, liens [texte](url). */
  contenu: string;
}
export interface ContenuVitrine {
  /** Titre principal (deux lignes au plus). */
  titre: string;
  sousTitre: string;
  /** Pour qui : types d'établissements. */
  pourQui: readonly string[];
  /** 3 ou 4 bénéfices concrets. */
  atouts: readonly { titre: string; texte: string }[];
  /** Fonctions par module (clé du module de la spec, ou titre libre). */
  fonctions: readonly { module?: string; titre: string; texte: string; points: readonly string[] }[];
  /** Captures d'écran (dans public/vitrine/). Sans capture, un aperçu des modules est dessiné. */
  ecrans?: readonly { src: string; legende: string }[];
  /** Adapté au Cameroun : Mobile Money, WhatsApp, FCFA, hors connexion… */
  local: readonly string[];
  faq: readonly { q: string; r: string }[];
  /** Solution propriétaire : ce que comprend l'achat. */
  licence: { texte: string; inclus: readonly string[] };
  /** Sur mesure : exemples d'adaptations. */
  surMesure: { texte: string; exemples: readonly string[] };
  /** Documentation utilisateur. */
  guide: readonly PageGuide[];
}

/** Fiche de marque du produit : couleurs, slogan, symbole et mise en page du haut de la vitrine. */
export interface FicheMarque {
  nom: string;
  slogan: readonly string[];
  graisse: number;
  /** Taille du slogan en px sur grand écran. */
  taille: number;
  sol: string;
  forme: string;
  /** Couleur du carré IBTech dans le symbole. */
  noeud: string;
  clair: string;
  sombre: string;
  action: string;
  actionTexte: string;
  fondTelephone: string;
  fondObjet: string;
  decoupe: { regle: 'evenodd' | 'nonzero'; trace: string; noeud: readonly [number, number]; trait?: string };
  cadrageFenetre: string;
  cadragePhoto: string;
  photoAlt: string;
  objetAlt: string;
  /** 0 à 3 : composition du haut de page. */
  disposition: number;
  police: string;
}
