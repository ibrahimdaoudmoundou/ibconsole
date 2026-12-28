/**
 * Accueil public de console.ibtech.click : le relevé de toutes les applications IBTech, leurs prix,
 * les trois façons de les acquérir. Le relevé du haut se coche : le total se calcule puis se souligne deux fois.
 */
import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { ArrowRight, ExternalLink } from 'lucide-react';
import { apiPublic } from '../lib/api';
import { Section } from '../vitrine/Vitrine';
import { SectionSecurite } from '../vitrine/Securite';
import { vitrine } from '../custom/vitrine';
import { Montant, nombre } from './commun';
import { HeroMarque, boutonContour, boutonPlein, stylePlein } from '../vitrine/HeroMarque';
import type { ProduitCat } from './EspaceClient';

function useCatalogue() {
  const [c, setC] = useState<ProduitCat[] | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => { let v = true; apiPublic<ProduitCat[]>('/catalogue').then((x) => v && setC(x)).catch(() => v && setErr(true)); return () => { v = false; }; }, []);
  return { c, err };
}

const depuis = (p: ProduitCat) => Math.min(...p.formules.map((f) => f.prixMensuel));

/** Les onze applications forment le symbole de la console ; le carré blanc est la porte d'entrée. */
const CASES = [
  ['ibschool', 'IBSchool', 1, 1], ['ibsante', 'IBSanté', 2, 1], ['ibcommerce', 'IBCommerce', 3, 1], ['ibhotel', 'IBHotel', 4, 1],
  ['ibong', 'IBONG', 1, 2], ['ibimmo', 'IBImmo', 4, 2], ['ibcabinet', 'IBCabinet', 1, 3], ['ibeglise', 'IBÉglise', 4, 3],
  ['iblogistique', 'IBLogistique', 1, 4], ['ibprod', 'IBProd', 2, 4], ['ibcourrier', 'IBCourrier', 3, 4],
] as const;
const icone = (nom: string) => CASES.find(([, n]) => n.toLowerCase() === nom.toLowerCase())?.[0];

function Mosaique() {
  return (
    <div className="mx-auto grid aspect-square w-full max-w-[480px] grid-cols-4 grid-rows-4">
      {CASES.map(([slug, nom, x, y]) => <img key={slug} src={`/marque/apps/${slug}.svg`} alt={nom} className="block size-full" style={{ gridColumn: x, gridRow: y }} />)}
      <span aria-hidden="true" className="bg-white" style={{ gridColumn: 4, gridRow: 4 }} />
    </div>
  );
}

/** Le relevé : une ligne par application, cochable ; le total en bas avec son double trait. */
function Releve({ produits }: { produits: ProduitCat[] }) {
  const [coches, setCoches] = useState<string[]>(() => produits.slice(0, 2).map((p) => p.code));
  const [cle, setCle] = useState(0);
  const total = useMemo(() => produits.filter((p) => coches.includes(p.code)).reduce((s, p) => s + depuis(p), 0), [coches, produits]);
  const basculer = (code: string) => { setCoches((x) => (x.includes(code) ? x.filter((y) => y !== code) : [...x, code])); setCle((k) => k + 1); };
  return (
    <div className="border-2 border-navy-950 bg-surface">
      <div className="flex items-baseline justify-between border-b-2 border-navy-950 px-4 py-2.5">
        <p className="font-display text-lg text-navy-950">Relevé des applications</p>
        <p className="colonne">FCFA / mois</p>
      </div>
      <ul>
        {produits.map((p) => (
          <li key={p.code} className="regle">
            <label className="flex cursor-pointer items-baseline gap-3 px-4 py-2 text-sm hover:bg-mist">
              <input type="checkbox" checked={coches.includes(p.code)} onChange={() => basculer(p.code)} />
              <span className="min-w-0 flex-1 truncate"><span className="font-semibold">{p.nom}</span><span className="text-ink-soft"> · {p.secteur}</span></span>
              <Montant v={depuis(p)} className={coches.includes(p.code) ? '' : 'text-ink-soft'} />
            </label>
          </li>
        ))}
      </ul>
      <div className="flex items-baseline justify-between gap-3 border-t-2 border-navy-950 px-4 py-3">
        <p className="min-w-0 text-sm">Total, formule Essentiel <span className="text-ink-soft">({coches.length} application{coches.length > 1 ? 's' : ''})</span></p>
        <p key={cle} className="total-trace whitespace-nowrap font-display text-2xl text-navy-950"><span className="montant">{nombre(total)}</span></p>
      </div>
    </div>
  );
}

export function AccueilConsole() {
  const { c, err } = useCatalogue();
  const { hash } = useLocation();
  useEffect(() => { if (hash && c) document.getElementById(hash.slice(1))?.scrollIntoView(); }, [hash, c]);
  const enLigne = (c ?? []).filter((p) => p.statut !== 'RETIRE');
  return (
    <>
      <HeroMarque
        surtitre="IBTech · Yaoundé, Cameroun"
        texte={vitrine.sousTitre}
        actions={<>
          <a href="/essai" className={boutonPlein} style={stylePlein}>Essayer 30 jours gratuitement <ArrowRight className="size-4" /></a>
          <Link to="/demande?type=DEMO" className={boutonContour}>Demander une démo</Link>
        </>}
        note="Un seul compte IBKeys pour toutes les applications. Paiement par MTN MoMo ou Orange Money."
        visuel={<Mosaique />}
        suite={(
          <div className="grid lg:grid-cols-[1fr_1.35fr]">
            <div className="relative min-h-[360px] bg-navy-950">
              <img src="/marque/photo.webp" alt="Un entrepreneur avec son ordinateur" className="absolute inset-0 size-full object-cover object-[50%_25%]" loading="lazy" />
            </div>
            <div className="bg-[#8A877F] px-4 py-12 sm:px-8 lg:p-14">
              {c ? <Releve produits={enLigne} /> : <div className="bg-surface p-8 text-sm text-ink-soft">{err ? 'Le catalogue ne répond pas pour le moment. Réessayez dans une minute.' : 'Ouverture du relevé…'}</div>}
            </div>
          </div>
        )}
      />

      <Section id="produits" titre="Les applications" intro="Chacune a son site, sa documentation et son essai gratuit. Une entreprise peut en utiliser plusieurs avec le même compte." fond="bg-surface border-y-2 border-navy-950">
        <div className="grid gap-px border-2 border-navy-950 bg-navy-950 sm:grid-cols-2 lg:grid-cols-3">
          {enLigne.map((p) => (
            <article key={p.code} className="flex flex-col bg-surface p-5">
              {icone(p.nom) && <img src={`/marque/apps/${icone(p.nom)}.svg`} alt="" className="mb-4 size-14" />}
              <p className="colonne">{p.secteur}</p>
              <h3 className="mt-1 font-display text-2xl text-navy-950">{p.nom}</h3>
              <p className="mt-2 flex-1 text-sm text-ink-soft">{p.accroche}</p>
              <p className="mt-4 text-sm">dès <Montant v={depuis(p)} className="font-bold" /> FCFA / mois</p>
              <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm">
                {p.adresse && <a href={p.adresse} className="inline-flex items-center gap-1 font-semibold underline">Découvrir<ExternalLink className="size-3.5" aria-hidden /></a>}
                {p.abonnementEnLigne && p.statut === 'EN_LIGNE' && <a href={`/essai?produit=${p.code}`} className="underline">Essai gratuit</a>}
              </div>
            </article>
          ))}
        </div>
      </Section>

      <Section id="offres" titre="Trois façons de les acquérir">
        <div className="grid gap-6 lg:grid-cols-3">
          {[
            { t: 'Abonnement en ligne', x: 'Hébergée, sauvegardée et mise à jour par IBTech. Mensuel ou annuel (deux mois offerts), sans engagement.', a: <a href="/essai" className="btn-primary">Commencer l'essai</a> },
            { t: 'Solution propriétaire', x: vitrine.licence.texte, a: <Link to="/demande?type=LICENCE" className="btn-ghost">Demander un devis</Link> },
            { t: 'Sur mesure', x: vitrine.surMesure.texte, a: <Link to="/demande?type=SUR_MESURE" className="btn-ghost">Décrire mon besoin</Link> },
          ].map((o, i) => (
            <div key={o.t} className="flex flex-col border-t-4 border-navy-950 pt-4">
              <p className="montant text-sm text-ink-soft">0{i + 1}</p>
              <h3 className="mt-1 font-display text-2xl text-navy-950">{o.t}</h3>
              <p className="mt-2 flex-1 text-ink-soft">{o.x}</p>
              <div className="mt-5">{o.a}</div>
            </div>
          ))}
        </div>
      </Section>

      <Section id="tarifs" titre="Tarifs" intro="Prix hors taxes, en FCFA. L'abonnement annuel vaut dix mois. La licence s'achète une fois ; la maintenance annuelle est en option." fond="bg-surface border-y-2 border-navy-950">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b-2 border-navy-950">
                <th className="colonne py-2 text-left">Application</th>
                <th className="colonne py-2 text-right">Essentiel / mois</th><th className="colonne py-2 text-right">Pro / mois</th><th className="colonne py-2 text-right">Entreprise / mois</th>
                <th className="colonne py-2 text-right">Licence</th><th className="colonne py-2 text-right">Maintenance / an</th>
              </tr>
            </thead>
            <tbody>
              {enLigne.map((p) => {
                const f = (code: string) => p.formules.find((x) => x.code === code)?.prixMensuel;
                return (
                  <tr key={p.code} className="regle">
                    <td className="py-2.5"><span className="font-semibold">{p.nom}</span></td>
                    <td className="py-2.5 text-right"><Montant v={f('ESSENTIEL')} /></td><td className="py-2.5 text-right"><Montant v={f('PRO')} /></td><td className="py-2.5 text-right"><Montant v={f('ENTREPRISE')} /></td>
                    <td className="py-2.5 text-right"><Montant v={p.licence || null} /></td><td className="py-2.5 text-right"><Montant v={p.maintenanceAnnuelle || null} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-4 text-sm text-ink-soft">Essentiel : 5 utilisateurs. Pro : 15 utilisateurs. Entreprise : sans limite.</p>
      </Section>

      <Section titre="Comment ça se passe">
        <ol className="grid gap-6 md:grid-cols-4">
          {[
            ['Créez votre compte', 'Un compte IBKeys (e-mail et mot de passe), valable pour toutes les applications IBTech.'],
            ['Ouvrez l’essai', 'Choisissez l’application et le nom de votre établissement : il est prêt en une minute.'],
            ['Invitez l’équipe', 'Chaque personne reçoit son rôle et ne voit que ce qui la concerne.'],
            ['Payez quand vous continuez', 'Depuis votre espace client, par MTN MoMo ou Orange Money. Facture et reçu en PDF.'],
          ].map(([t, x], i) => (
            <li key={t} className="border-l-2 border-navy-950 pl-4">
              <p className="montant text-sm text-ink-soft">Étape {i + 1}</p>
              <p className="mt-1 font-semibold">{t}</p>
              <p className="mt-1 text-sm text-ink-soft">{x}</p>
            </li>
          ))}
        </ol>
      </Section>

      <SectionSecurite />

      <Section titre="Questions fréquentes" fond="bg-surface border-t-2 border-navy-950">
        <div className="divide-y divide-regle border-y-2 border-navy-950">
          {vitrine.faq.map((f) => (
            <details key={f.q} className="group py-4">
              <summary className="cursor-pointer list-none font-semibold">{f.q}</summary>
              <p className="mt-2 max-w-3xl text-ink-soft">{f.r}</p>
            </details>
          ))}
        </div>
      </Section>
    </>
  );
}
