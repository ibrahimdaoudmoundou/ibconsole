/**
 * Vitrine publique du produit (avant connexion) : présentation, tarifs, documentation, demandes.
 * Le contenu vient de custom/vitrine.ts ; l'apparence, des tokens de theme.css (propre à chaque produit).
 */
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation, useParams, useSearchParams } from 'react-router';
import { ArrowRight, Check, ChevronDown, Menu, X } from 'lucide-react';
import { spec } from '@ibconsole/shared';
import { SignatureIBTech } from '../components/Signature';
import { Logo } from '../components/ui';
import { Icon } from '../lib/icons';
import * as contenu from '../custom/vitrine';
import type { ComponentType } from 'react';
import { chargerTarifs, envoyerDemande, lienEssai, type Tarifs, type TypeDemande } from './console';

const vitrine = contenu.vitrine;
/** Un produit peut remplacer les liens du menu et l'adresse du bouton d'essai (ex. la console). */
const extra = contenu as { liens?: { to: string; label: string }[]; lienEssai?: string };
const essai = () => extra.lienEssai ?? lienEssai();
import { Markdown } from './Markdown';
import { SectionSecurite } from './Securite';

const fcfa = (n: number) => `${new Intl.NumberFormat('fr-FR').format(n).replace(/[  ]/g, ' ')} FCFA`;
const connexion = '/?connexion=1';

export function Section({ id, titre, intro, children, fond = '' }: { id?: string; titre: string; intro?: string; children: ReactNode; fond?: string }) {
  return (
    <section id={id} className={`scroll-mt-20 px-4 py-16 md:px-8 md:py-20 ${fond}`}>
      <div className="mx-auto max-w-6xl">
        <h2 className="max-w-3xl text-3xl font-semibold md:text-4xl">{titre}</h2>
        {intro && <p className="mt-3 max-w-2xl text-lg text-ink-soft">{intro}</p>}
        <div className="mt-10">{children}</div>
      </div>
    </section>
  );
}

export function VitrineShell() {
  const [ouvert, setOuvert] = useState(false);
  const loc = useLocation();
  useEffect(() => { setOuvert(false); if (!loc.hash) window.scrollTo(0, 0); }, [loc.pathname, loc.hash]);
  useEffect(() => { document.title = `${spec.name} · ${spec.tagline}`; }, []);
  const liens = extra.liens ?? [
    { to: '/#fonctions', label: 'Fonctions' },
    { to: '/tarifs', label: 'Tarifs' },
    { to: '/docs', label: 'Documentation' },
    { to: '/demande', label: 'Contact' },
  ];
  return (
    <div className="min-h-dvh bg-mist text-ink">
      <a href="#contenu" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">Aller au contenu</a>
      <header className="sticky top-0 z-30 border-b border-line bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 md:px-8">
          <Link to="/" aria-label={`${spec.name}, accueil`}><Logo /></Link>
          <nav aria-label="Navigation principale" className="hidden items-center gap-6 text-sm font-medium md:flex">
            {liens.map((l) => <Link key={l.to} to={l.to} className="text-ink-soft hover:text-navy-950">{l.label}</Link>)}
          </nav>
          <div className="hidden items-center gap-2 md:flex">
            <a href={connexion} className="btn-ghost">Se connecter</a>
            <a href={essai()} className="btn-accent">Essai gratuit</a>
          </div>
          <button className="btn-ghost px-2 md:hidden" aria-label="Menu" aria-expanded={ouvert} onClick={() => setOuvert(!ouvert)}>{ouvert ? <X className="size-5" /> : <Menu className="size-5" />}</button>
        </div>
        {ouvert && (
          <nav aria-label="Navigation principale" className="border-t border-line bg-white px-4 py-3 md:hidden">
            {liens.map((l) => <Link key={l.to} to={l.to} className="block py-2.5 font-medium">{l.label}</Link>)}
            <div className="mt-2 flex gap-2"><a href={connexion} className="btn-ghost flex-1 justify-center">Se connecter</a><a href={essai()} className="btn-accent flex-1 justify-center">Essai gratuit</a></div>
          </nav>
        )}
      </header>
      <main id="contenu"><Outlet /></main>
      <footer className="border-t border-line bg-white px-4 py-10 md:px-8">
        <div className="mx-auto grid max-w-6xl gap-8 text-sm md:grid-cols-[2fr_1fr_1fr]">
          <div className="space-y-3">
            <Logo />
            <p className="max-w-sm text-ink-soft">{spec.tagline} Une application IBTech, conçue et maintenue au Cameroun par IB GROUP SARL.</p>
          </div>
          <div className="space-y-2">
            <p className="font-semibold">{spec.name}</p>
            {liens.slice(0, 4).map((l) => <Link key={l.to} to={l.to} className="block text-ink-soft hover:text-navy-950">{l.label}</Link>)}
          </div>
          <div className="space-y-2">
            <p className="font-semibold">IBTech</p>
            <Link to="/demande" className="block text-ink-soft hover:text-navy-950">Demander une démo</Link>
            <Link to="/securite" className="block text-ink-soft hover:text-navy-950">Sécurité et conformité</Link>
            <a href={connexion} className="block text-ink-soft hover:text-navy-950">Se connecter</a>
            <a href="https://ibtech.click" className="block text-ink-soft hover:text-navy-950">ibtech.click</a>
          </div>
        </div>
        <SignatureIBTech className="mt-8 border-t border-line pb-0" />
      </footer>
    </div>
  );
}

function Apercu() {
  if (vitrine.ecrans?.length) {
    const e = vitrine.ecrans[0]!;
    return (
      <figure className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-white shadow-xl shadow-navy-950/10">
        <img src={e.src} alt={e.legende} className="block w-full" loading="eager" />
      </figure>
    );
  }
  return (
    <div className="rounded-[var(--radius-card)] border border-line bg-white p-5 shadow-xl shadow-navy-950/10" aria-hidden>
      <div className="mb-4 flex items-center gap-2"><span className="size-2.5 rounded-full bg-line" /><span className="size-2.5 rounded-full bg-line" /><span className="size-2.5 rounded-full bg-line" /></div>
      <ul className="grid gap-3 sm:grid-cols-2">
        {spec.modules.map((m) => (
          <li key={m.key} className="flex items-center gap-3 rounded-[var(--radius-control)] bg-pale px-3 py-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-[var(--radius-control)] bg-navy text-white"><Icon name={m.icon} className="size-4.5" /></span>
            <span className="font-medium text-navy-950">{m.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Accueil() {
  // Un produit peut remplacer la page d'accueil de sa vitrine (ex. la console : catalogue de tous les produits)
  const Remplacement = (contenu as { Accueil?: ComponentType }).Accueil;
  return Remplacement ? <Remplacement /> : <AccueilProduit />;
}

function AccueilProduit() {
  const { hash } = useLocation();
  useEffect(() => { if (hash) document.getElementById(hash.slice(1))?.scrollIntoView(); }, [hash]);
  return (
    <>
      <section className="px-4 pb-16 pt-12 md:px-8 md:pb-24 md:pt-20">
        <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[1.1fr_1fr]">
          <div>
            {spec.sector && <p className="text-sm font-semibold text-teal-600">{spec.sector}</p>}
            <h1 className="mt-3 text-4xl font-semibold leading-[1.05] md:text-6xl">{vitrine.titre}</h1>
            <p className="mt-5 max-w-xl text-lg text-ink-soft md:text-xl">{vitrine.sousTitre}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href={lienEssai()} className="btn-accent px-5 py-3 text-base">Essayer {spec.offre?.essaiJours ?? 30} jours gratuitement <ArrowRight className="size-4" /></a>
              <Link to="/demande?type=DEMO" className="btn-ghost px-5 py-3 text-base">Demander une démo</Link>
            </div>
            <p className="mt-4 text-sm text-ink-soft">Sans carte bancaire. Paiement ensuite par MTN MoMo ou Orange Money.</p>
          </div>
          <Apercu />
        </div>
      </section>

      <Section titre="Pour qui" fond="bg-white">
        <ul className="flex flex-wrap gap-2.5">
          {vitrine.pourQui.map((p) => <li key={p} className="rounded-full border border-line bg-mist px-4 py-2 font-medium text-navy-950">{p}</li>)}
        </ul>
        <div className="mt-12 grid gap-8 md:grid-cols-2 lg:grid-cols-4">
          {vitrine.atouts.map((a) => (
            <div key={a.titre}>
              <h3 className="text-lg font-semibold">{a.titre}</h3>
              <p className="mt-2 text-ink-soft">{a.texte}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section id="fonctions" titre="Tout ce que fait l'application" intro="Chaque fonction est disponible dès l'essai gratuit.">
        <div className="grid gap-5 md:grid-cols-2">
          {vitrine.fonctions.map((f) => {
            const m = spec.modules.find((x) => x.key === f.module);
            return (
              <article key={f.titre} className="card p-6">
                <div className="flex items-center gap-3">
                  {m && <span className="grid size-10 shrink-0 place-items-center rounded-[var(--radius-control)] bg-pale text-navy"><Icon name={m.icon} className="size-5" /></span>}
                  <h3 className="text-xl font-semibold">{f.titre}</h3>
                </div>
                <p className="mt-3 text-ink-soft">{f.texte}</p>
                <ul className="mt-4 space-y-2">
                  {f.points.map((p) => <li key={p} className="flex gap-2.5"><Check className="mt-0.5 size-4 shrink-0 text-teal-600" aria-hidden /><span>{p}</span></li>)}
                </ul>
              </article>
            );
          })}
        </div>
        {vitrine.ecrans && vitrine.ecrans.length > 1 && (
          <div className="mt-12 grid gap-6 md:grid-cols-2">
            {vitrine.ecrans.slice(1).map((e) => (
              <figure key={e.src}>
                <img src={e.src} alt={e.legende} loading="lazy" className="w-full rounded-[var(--radius-card)] border border-line bg-white" />
                <figcaption className="mt-2 text-sm text-ink-soft">{e.legende}</figcaption>
              </figure>
            ))}
          </div>
        )}
      </Section>

      <Section titre="Pensé pour travailler ici" fond="bg-navy-950 text-white [&_h2]:text-white">
        <ul className="grid gap-x-10 gap-y-4 md:grid-cols-2">
          {vitrine.local.map((l) => <li key={l} className="flex gap-3 text-lg"><Check className="mt-1 size-5 shrink-0 text-teal-300" aria-hidden /><span className="text-white/90">{l}</span></li>)}
        </ul>
      </Section>

      <SectionSecurite />

      <Offres />

      <Section titre="Questions fréquentes" fond="bg-white">
        <div className="divide-y divide-line rounded-[var(--radius-card)] border border-line">
          {vitrine.faq.map((f) => (
            <details key={f.q} className="group px-5 py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">{f.q}<ChevronDown className="size-5 shrink-0 transition group-open:rotate-180" aria-hidden /></summary>
              <p className="mt-3 text-ink-soft">{f.r}</p>
            </details>
          ))}
        </div>
      </Section>
    </>
  );
}

/** Les trois façons d'acquérir le produit. */
function Offres() {
  const t = useTarifs();
  const depuis = t ? Math.min(...t.formules.map((f) => f.prixMensuel)) : null;
  return (
    <Section id="offres" titre="Trois façons de l'adopter" intro="En ligne par abonnement, installée chez vous, ou adaptée à votre organisation.">
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="card flex flex-col p-6">
          <h3 className="text-xl font-semibold">Abonnement en ligne</h3>
          <p className="mt-2 text-ink-soft">Hébergé et sauvegardé par IBTech, mis à jour en continu. Vous l'utilisez depuis un navigateur ou un téléphone.</p>
          {depuis !== null && <p className="mt-5 text-sm text-ink-soft">À partir de <span className="block font-display text-3xl font-semibold text-navy-950">{fcfa(depuis)}<span className="text-base font-normal text-ink-soft"> / mois</span></span></p>}
          <div className="mt-auto pt-6"><Link to="/tarifs" className="btn-accent w-full justify-center">Voir les formules</Link></div>
        </div>
        <div className="card flex flex-col p-6">
          <h3 className="text-xl font-semibold">Solution propriétaire</h3>
          <p className="mt-2 text-ink-soft">{vitrine.licence.texte}</p>
          {t && t.licence > 0 && <p className="mt-5 text-sm text-ink-soft">Licence à partir de <span className="block font-display text-3xl font-semibold text-navy-950">{fcfa(t.licence)}</span></p>}
          <ul className="mt-4 space-y-1.5 text-sm">{vitrine.licence.inclus.map((i) => <li key={i} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-teal-600" aria-hidden />{i}</li>)}</ul>
          <div className="mt-auto pt-6"><Link to="/demande?type=LICENCE" className="btn-ghost w-full justify-center">Demander un devis</Link></div>
        </div>
        <div className="card flex flex-col p-6">
          <h3 className="text-xl font-semibold">Sur mesure</h3>
          <p className="mt-2 text-ink-soft">{vitrine.surMesure.texte}</p>
          <ul className="mt-4 space-y-1.5 text-sm">{vitrine.surMesure.exemples.map((i) => <li key={i} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-teal-600" aria-hidden />{i}</li>)}</ul>
          <div className="mt-auto pt-6"><Link to="/demande?type=SUR_MESURE" className="btn-ghost w-full justify-center">Décrire mon besoin</Link></div>
        </div>
      </div>
    </Section>
  );
}

function useTarifs() {
  const [t, setT] = useState<Tarifs | null>(null);
  useEffect(() => { let vivant = true; chargerTarifs().then((x) => vivant && setT(x)); return () => { vivant = false; }; }, []);
  return t;
}

export function TarifsPage() {
  const t = useTarifs();
  const [annuel, setAnnuel] = useState(false);
  return (
    <>
      <Section titre={`Tarifs ${spec.name}`} intro={`Essai gratuit de ${t?.essaiJours ?? 30} jours sur toutes les formules. Paiement par MTN MoMo, Orange Money ou virement.`}>
        <div role="radiogroup" aria-label="Périodicité" className="mb-8 inline-flex rounded-full border border-line bg-white p-1 text-sm font-medium">
          {[['Mensuel', false], ['Annuel · 2 mois offerts', true]].map(([l, v]) => (
            <button key={String(l)} role="radio" aria-checked={annuel === v} onClick={() => setAnnuel(v as boolean)} className={`rounded-full px-4 py-2 ${annuel === v ? 'bg-navy text-white' : 'text-ink-soft'}`}>{l as string}</button>
          ))}
        </div>
        {!t ? <p className="text-ink-soft">Chargement des tarifs…</p> : (
          <div className="grid gap-5 lg:grid-cols-3">
            {t.formules.map((f) => {
              const pro = f.code === 'PRO';
              return (
                <article key={f.code} className={`card flex flex-col p-6 ${pro ? 'ring-2 ring-teal' : ''}`}>
                  <div className="flex items-baseline justify-between gap-2"><h3 className="text-xl font-semibold">{f.nom}</h3>{pro && <span className="chip bg-teal-50 text-teal-600">Le plus choisi</span>}</div>
                  <p className="mt-4 font-display text-4xl font-semibold text-navy-950">{fcfa(annuel ? f.prixAnnuel : f.prixMensuel)}</p>
                  <p className="text-sm text-ink-soft">{annuel ? 'par an' : 'par mois'}</p>
                  <ul className="mt-5 space-y-2 text-sm">
                    <li className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-teal-600" aria-hidden />{f.utilisateursMax ? `Jusqu'à ${f.utilisateursMax} utilisateurs` : 'Utilisateurs illimités'}</li>
                    {(f.details ?? defautsFormule(f.code)).map((d) => <li key={d} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-teal-600" aria-hidden />{d}</li>)}
                  </ul>
                  <div className="mt-auto pt-6"><a href={lienEssai(f.code)} className={`${pro ? 'btn-accent' : 'btn-ghost'} w-full justify-center`}>Commencer l'essai</a></div>
                </article>
              );
            })}
          </div>
        )}
      </Section>
      <Offres />
      <Section titre="Bon à savoir" fond="bg-white">
        <ul className="grid gap-4 text-ink-soft md:grid-cols-2">
          <li>À la fin de l'essai, vos données sont conservées : choisissez une formule pour continuer à les modifier.</li>
          <li>Après l'échéance, 7 jours de grâce ; ensuite l'application passe en lecture seule, jamais vos données ne sont effacées.</li>
          <li>Changement de formule à tout moment depuis votre espace client IBTech.</li>
          <li>Prix en FCFA, hors taxes. Facture et reçu disponibles dans votre espace client.</li>
        </ul>
      </Section>
    </>
  );
}

function defautsFormule(code: string) {
  if (code === 'ESSENTIEL') return ['Toutes les fonctions de base', 'Sauvegarde quotidienne', 'Assistance par WhatsApp et e-mail'];
  if (code === 'PRO') return ['Toutes les fonctions', 'Paiements Mobile Money intégrés', 'Assistance prioritaire'];
  return ['Plusieurs établissements', 'Accompagnement à la mise en route', 'Assistance dédiée'];
}

export function DocsPage() {
  const { page } = useParams();
  const pages = vitrine.guide;
  const courante = pages.find((p) => p.slug === page) ?? pages[0];
  useEffect(() => { if (courante) document.title = `${courante.titre} · Documentation ${spec.name}`; }, [courante]);
  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 md:grid-cols-[240px_1fr] md:px-8">
      <nav aria-label="Documentation" className="md:sticky md:top-24 md:self-start">
        <p className="mb-3 text-sm font-semibold text-ink-soft">Documentation</p>
        <ul className="space-y-1">
          {pages.map((p) => (
            <li key={p.slug}><NavLink to={`/docs/${p.slug}`} className={({ isActive }) => `block rounded-[var(--radius-control)] px-3 py-2 text-sm ${isActive || (!page && p === courante) ? 'bg-white font-semibold text-navy-950 shadow-sm' : 'text-ink-soft hover:text-navy-950'}`}>{p.titre}</NavLink></li>
          ))}
        </ul>
      </nav>
      <article className="min-w-0 max-w-3xl">
        {courante ? (<><h1 className="text-3xl font-semibold md:text-4xl">{courante.titre}</h1><Markdown source={courante.contenu} /></>) : <p>Documentation à venir.</p>}
        <div className="mt-12 rounded-[var(--radius-card)] border border-line bg-white p-6">
          <p className="font-semibold">Une question qui n'est pas traitée ici ?</p>
          <p className="mt-1 text-ink-soft">Écrivez-nous, ou demandez une démonstration guidée.</p>
          <Link to="/demande?type=CONTACT" className="btn-ghost mt-4">Nous écrire</Link>
        </div>
      </article>
    </div>
  );
}

const TYPES: { v: TypeDemande; l: string }[] = [
  { v: 'DEMO', l: 'Une démonstration' },
  { v: 'LICENCE', l: 'Acheter la solution (installation chez nous)' },
  { v: 'SUR_MESURE', l: 'Une version adaptée à notre organisation' },
  { v: 'CONTACT', l: 'Une autre question' },
];

export function DemandePage() {
  const [sp] = useSearchParams();
  const init = (TYPES.find((t) => t.v === sp.get('type'))?.v ?? 'DEMO') as TypeDemande;
  const [f, setF] = useState({ type: init, nom: '', organisation: '', telephone: '', email: '', ville: '', message: '', site: '' });
  const [etat, setEtat] = useState<'saisie' | 'envoi' | 'ok'>('saisie');
  const [erreur, setErreur] = useState<string | null>(null);
  const [numero, setNumero] = useState('');
  const maj = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  async function envoyer(e: FormEvent) {
    e.preventDefault();
    setErreur(null);
    setEtat('envoi');
    try {
      const r = await envoyerDemande({ ...f, organisation: f.organisation || undefined, email: f.email || undefined, ville: f.ville || undefined, message: f.message || undefined });
      setNumero(r.numero);
      setEtat('ok');
    } catch (x) {
      setErreur(x instanceof Error && x.name !== 'TimeoutError' ? x.message : 'Le service ne répond pas. Réessayez dans une minute.');
      setEtat('saisie');
    }
  }
  if (etat === 'ok') {
    return (
      <Section titre="Demande envoyée" intro={`Merci. Votre demande ${numero} est enregistrée : un conseiller IBTech vous contacte par téléphone ou WhatsApp.`}>
        <Link to="/" className="btn-ghost">Retour à la présentation</Link>
      </Section>
    );
  }
  return (
    <Section titre="Parlons de votre projet" intro={`Démonstration, achat de ${spec.name} ou version sur mesure : laissez vos coordonnées, nous vous rappelons.`}>
      <form onSubmit={envoyer} className="card grid max-w-3xl gap-4 p-6 md:grid-cols-2">
        <fieldset className="md:col-span-2">
          <legend className="label">Vous souhaitez</legend>
          <div className="mt-1 grid gap-2 sm:grid-cols-2">
            {TYPES.map((t) => (
              <label key={t.v} className={`flex cursor-pointer items-center gap-2 rounded-[var(--radius-control)] border px-3 py-2.5 text-sm ${f.type === t.v ? 'border-navy bg-pale font-medium' : 'border-line'}`}>
                <input type="radio" name="type" value={t.v} checked={f.type === t.v} onChange={() => setF({ ...f, type: t.v })} />{t.l}
              </label>
            ))}
          </div>
        </fieldset>
        <div><label className="label" htmlFor="d-nom">Nom et prénom</label><input id="d-nom" className="input" required minLength={2} autoComplete="name" value={f.nom} onChange={maj('nom')} /></div>
        <div><label className="label" htmlFor="d-org">Organisation</label><input id="d-org" className="input" autoComplete="organization" value={f.organisation} onChange={maj('organisation')} /></div>
        <div><label className="label" htmlFor="d-tel">Téléphone (WhatsApp)</label><input id="d-tel" className="input" required type="tel" inputMode="tel" autoComplete="tel" placeholder="6XX XX XX XX" value={f.telephone} onChange={maj('telephone')} /></div>
        <div><label className="label" htmlFor="d-mail">E-mail</label><input id="d-mail" className="input" type="email" autoComplete="email" value={f.email} onChange={maj('email')} /></div>
        <div className="md:col-span-2"><label className="label" htmlFor="d-ville">Ville</label><input id="d-ville" className="input" autoComplete="address-level2" value={f.ville} onChange={maj('ville')} /></div>
        <div className="md:col-span-2"><label className="label" htmlFor="d-msg">Votre besoin</label><textarea id="d-msg" className="input min-h-28" value={f.message} onChange={maj('message')} placeholder="Nombre d'utilisateurs, sites, fonctions attendues…" /></div>
        <div className="hidden" aria-hidden><label>Site<input tabIndex={-1} autoComplete="off" value={f.site} onChange={maj('site')} /></label></div>
        {erreur && <p role="alert" className="text-sm text-danger md:col-span-2">{erreur}</p>}
        <div className="md:col-span-2"><button className="btn-accent" disabled={etat === 'envoi'}>{etat === 'envoi' ? 'Envoi…' : 'Envoyer ma demande'}</button></div>
      </form>
    </Section>
  );
}
