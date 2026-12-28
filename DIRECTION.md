# Direction artistique — IBTech Console

**Direction : `registre-comptable`** (tirée et enregistrée dans l'historique IBTech).

> Dans IBTech Console, **le relevé des abonnements** devient **un grand livre** : chaque application est une ligne réglée,
> chaque montant s'aligne à droite en chiffres à chasse fixe, et le total se trace sous un double trait.

- Palette : fond `oklch(0.975 0.012 150)`, surface `oklch(0.995 0.004 150)`, encre `oklch(0.24 0.03 160)`,
  barre latérale `oklch(0.21 0.03 160)`, accent `oklch(0.42 0.1 160)`, négatif `oklch(0.52 0.19 27)`. Contrastes mesurés (contrast.py) : OK.
- Typo : Libre Caslon Text (titres), Hanken Grotesk (texte), Sometype Mono (montants, références). Auto-hébergées, licences OFL.
- Axes : rayon net (0-2 px) ; densité standard ; vitrine à menu simple ; application à barre latérale pleine ; boutons à contour épais ;
  sections en alternance fond / bande pleine encadrée de filets.
- Signature : le relevé cochable de l'accueil public — le total se recalcule puis le double trait se trace (`.total-trace`).
  Mouvement réduit respecté.
- Statuts : tampons encadrés (Essai, Actif, En retard, Suspendu…), comme sur une pièce comptable.

## WARN slop_lint assumés
- `eyebrow` sur `.colonne` et `Tampon` : en-têtes de colonnes en petites capitales et tampons de statut font partie du registre.
- `glass` sur l'en-tête de la vitrine : fichier commun de l'usine (toutes les vitrines), à reprendre au niveau du modèle.

## Marque (décembre 2026)

Kit de marque IBTech « Un carré, douze métiers » : le carré du logo IBTech prend un métier dans chaque produit.
IBTech Console : slogan « Une seule porte pour onze métiers. », couleur #D2CEC2, carré #FFFFFF. Les valeurs sont dans `apps/web/src/marque.css` (couleurs, elles priment sur
`theme.css`) et `apps/web/src/custom/marque.ts` (slogan, symbole, composition du haut de page) ; toutes deux sont générées
depuis `marques/ibconsole/` de l'usine. Les noms de produits s'écrivent en Funnel Display. Les visuels `public/marque/telephone.webp`
et `objet.webp` sont des illustrations avec des données d'exemple. Photos : licence Pexels.
