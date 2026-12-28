/**
 * Haut de la vitrine : la marque du produit en pleine largeur.
 * Le petit carré du logo IBTech prend un métier dans chaque produit ; la photo entre dans le symbole.
 * Données dans custom/marque.ts (générées depuis marques/<produit>/marque.json de l'usine).
 */
import type { CSSProperties, ReactNode } from 'react';
import { marque } from '../custom/marque';

const vars = {
  '--m-sol': marque.sol, '--m-forme': marque.forme, '--m-noeud': marque.noeud, '--m-clair': marque.clair, '--m-sombre': marque.sombre,
} as CSSProperties;

/** Alignement horizontal d'une image SVG, déduit du cadrage « x% y » de la fiche de marque. */
const aligner = (cadrage: string) => { const x = parseInt(cadrage, 10); return x > 62 ? 'xMax' : x < 38 ? 'xMin' : 'xMid'; };

export function SymboleFenetre() {
  const { decoupe: d } = marque;
  const y = marque.cadrageFenetre.endsWith('px') ? parseInt(marque.cadrageFenetre.split(' ')[1]!, 10) : 0;
  return (
    <svg viewBox="8 8 80 80" className="block w-full" role="img" aria-label={`Symbole ${marque.nom}, ouvert sur une photo du métier`}>
      <clipPath id="decoupe-marque"><path d={d.trace} clipRule={d.regle} /></clipPath>
      <image href="/marque/fenetre.webp" x="0" y={y} width="96" height="96" preserveAspectRatio={`${aligner(marque.cadrageFenetre)}YMid slice`} clipPath="url(#decoupe-marque)" />
      {d.trait && <path d={d.trait} fill="none" stroke={marque.sol} strokeWidth="3" />}
      <rect x={d.noeud[0]} y={d.noeud[1]} width="16" height="16" fill={marque.noeud} />
    </svg>
  );
}

function Tuile({ fond, className = '', children }: { fond: string; className?: string; children: ReactNode }) {
  return <div className={`relative overflow-hidden ${className}`} style={{ background: fond }}>{children}</div>;
}

export function HeroMarque({ surtitre, texte, actions, note, visuel, suite }: {
  surtitre?: string; texte: string; actions: ReactNode; note?: string;
  /** Remplace le symbole-fenêtre (ex. la mosaïque de la console). */
  visuel?: ReactNode;
  /** Remplace la seconde rangée (téléphone, photo, objet du métier). */
  suite?: ReactNode;
}) {
  const inverse = marque.disposition % 2 === 1;
  const photoEnHaut = marque.disposition >= 2;
  const taille = marque.taille;

  const bloc = (
    <Tuile key="texte" fond="var(--m-sol)" className={`flex flex-col justify-center px-4 py-14 sm:px-8 lg:min-h-[640px] lg:px-14 lg:py-16 ${inverse ? 'lg:order-2' : ''}`}>
      <div className="@container w-full max-w-[720px] text-[var(--m-forme)]">
        {surtitre && <p className="text-base font-semibold">{surtitre}</p>}
        <h1 className="mt-3 text-[var(--m-forme)]" style={{ fontSize: `clamp(2.25rem, ${(taille / 7.4).toFixed(2)}cqw, ${taille}px)`, lineHeight: 1.02, fontWeight: marque.graisse, letterSpacing: '-0.03em' }}>
          {marque.slogan.map((l) => <span key={l} className="block">{l}</span>)}
        </h1>
        <p className="mt-6 max-w-xl text-lg md:text-xl">{texte}</p>
        <div className="mt-8 flex flex-wrap gap-3">{actions}</div>
        {note && <p className="mt-5 text-sm">{note}</p>}
      </div>
    </Tuile>
  );
  const fenetre = (
    <Tuile key="fenetre" fond="var(--m-sol)" className="grid place-items-center p-8 lg:p-12">
      <div className="w-full max-w-[540px]">{visuel ?? <SymboleFenetre />}</div>
    </Tuile>
  );
  const photo = (
    <Tuile key="photo" fond="var(--m-sombre)" className="min-h-[340px] lg:min-h-[520px]">
      <img src="/marque/photo.webp" alt={marque.photoAlt} className="absolute inset-0 size-full object-cover" style={{ objectPosition: marque.cadragePhoto }} loading={photoEnHaut ? 'eager' : 'lazy'} />
    </Tuile>
  );
  const telephone = (
    <Tuile key="telephone" fond={marque.fondTelephone} className="grid min-h-[420px] place-items-center px-6 pt-10 lg:min-h-[520px]">
      <img src="/marque/telephone.webp" alt={`Illustration de ${marque.nom} sur téléphone, données d’exemple`} width={576} height={1104} className="-mb-24 h-auto w-[290px] self-start" loading="lazy" />
    </Tuile>
  );
  const objet = (
    <Tuile key="objet" fond={marque.fondObjet} className="grid min-h-[340px] place-items-center lg:min-h-[520px]">
      <img src="/marque/objet.webp" alt={`${marque.objetAlt}, données d’exemple`} width={1280} height={896} className="h-auto w-full max-w-[640px]" loading="lazy" />
    </Tuile>
  );
  // Quatre compositions : deux produits voisins n'ont pas la même page
  const rangee = [[telephone, photo, objet], [objet, telephone, photo], [telephone, fenetre, objet], [objet, fenetre, telephone]][marque.disposition] ?? [telephone, photo, objet];

  return (
    <section style={vars} aria-label={`Présentation de ${marque.nom}`}>
      <div className="grid lg:grid-cols-2">{bloc}{photoEnHaut ? photo : fenetre}</div>
      {suite ?? (
        <>
          <div className="grid md:grid-cols-3">{rangee}</div>
          <p className="bg-white px-4 pt-4 text-center text-sm text-ink-soft">Écran et documents d’illustration, avec des données d’exemple.</p>
        </>
      )}
    </section>
  );
}

/** Boutons du haut de page, aux couleurs de la marque (contrastes vérifiés dans la fiche). */
export const boutonPlein = 'inline-flex items-center justify-center gap-2 px-5 py-3.5 text-base font-semibold transition-transform active:scale-[0.98]';
export const stylePlein: CSSProperties = { background: marque.action, color: marque.actionTexte };
export const boutonContour = `${boutonPlein} text-[var(--m-forme)] shadow-[inset_0_0_0_2px_var(--m-forme)]`;
