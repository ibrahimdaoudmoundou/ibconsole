/**
 * Valeurs d'exemple métier pour le test d'intégration générique (fichier conservé par le générateur).
 * Forme : { Entite: { champ: valeur | (n) => valeur } }
 */
export const exemplesMetier: Record<string, Record<string, unknown | ((n: number) => unknown)>> = {
  Client: { proprietaireId: null },
  Produit: { code: (n: number) => `produit-${n}` },
};
