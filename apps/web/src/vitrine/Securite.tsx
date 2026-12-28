/**
 * Sécurité et conformité : section de l'accueil et page /securite de la vitrine.
 * Règle : n'affirmer que ce que l'application fait réellement (vérifiable dans le code et les tests).
 * Aucune certification n'est revendiquée : les référentiels cités guident les pratiques d'IBTech.
 */
import { useEffect, type ComponentType } from 'react';
import { Link } from 'react-router';
import { ArrowRight, Check, Fingerprint, KeyRound, Lock, ScrollText, ShieldCheck, UsersRound } from 'lucide-react';
import { spec } from '@ibconsole/shared';
import * as contenu from '../custom/vitrine';

/** Points propres au produit (ex. dossiers médicaux), rédigés dans custom/vitrine.ts : vitrine.securite. */
// Lu à l'affichage (pas au chargement du module) : custom/vitrine peut importer ce fichier.
const propres = () => (contenu.vitrine as { securite?: readonly string[] } | undefined)?.securite ?? [];

const LOI = 'loi n° 2024/017 du 23 décembre 2024 relative à la protection des données à caractère personnel au Cameroun';
const REFERENTIELS = 'OWASP, NIST, ISO/IEC 27001 et CIS';

const GARANTIES: { icone: ComponentType<{ className?: string }>; titre: string; texte: string }[] = [
  { icone: KeyRound, titre: 'Connexion protégée', texte: 'Comptes gérés par IBKeys, le service d’identité d’IBTech (standard OpenID Connect). Double authentification avec l’application IBAuth demandée à l’activation, clés d’accès et codes de secours.' },
  { icone: Lock, titre: 'Données cloisonnées', texte: 'Chaque organisation ne voit que ses propres données. Ce cloisonnement est vérifié par des tests automatiques avant chaque mise en ligne.' },
  { icone: UsersRound, titre: 'Droits au plus juste', texte: 'Rôles et permissions par fonction (voir, créer, modifier, supprimer), rôles personnalisés, blocage immédiat ou temporaire d’un compte.' },
  { icone: ScrollText, titre: 'Tout est tracé', texte: 'Les opérations importantes sont inscrites dans un journal : qui a fait quoi, et quand.' },
  { icone: ShieldCheck, titre: 'Échanges chiffrés', texte: 'HTTPS partout, en-têtes de sécurité stricts et limitation des tentatives répétées contre les attaques automatisées.' },
  { icone: Fingerprint, titre: 'Données personnelles', texte: `Conçu pour vous aider à respecter la ${LOI}.` },
];

/** Section de la page d'accueil. */
export function SectionSecurite() {
  return (
    <section id="securite" className="scroll-mt-20 bg-white px-4 py-16 md:px-8 md:py-20">
      <div className="mx-auto max-w-6xl">
        <p className="text-sm font-semibold text-teal-600">Sécurité et conformité</p>
        <h2 className="mt-2 max-w-3xl text-3xl font-semibold md:text-4xl">Sécurisé dès la conception</h2>
        <p className="mt-3 max-w-2xl text-lg text-ink-soft">Vos données sont votre patrimoine. Voici ce que les applications IBTech font concrètement pour les protéger.</p>
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {GARANTIES.map((g) => (
            <div key={g.titre} className="rounded-[var(--radius-card)] border border-line bg-mist p-6">
              <span className="grid size-10 place-items-center rounded-[var(--radius-control)] bg-navy text-white"><g.icone className="size-5" aria-hidden /></span>
              <h3 className="mt-4 text-lg font-semibold">{g.titre}</h3>
              <p className="mt-2 text-ink-soft">{g.texte}</p>
            </div>
          ))}
        </div>
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-card)] border border-line px-6 py-5">
          <p className="max-w-3xl text-ink-soft">Développé selon la directive de sécurité d’IBTech (IBTECH-SSDCP-001), alignée sur les référentiels {REFERENTIELS}.</p>
          <Link to="/securite" className="btn-ghost">Tout savoir sur la sécurité <ArrowRight className="size-4" /></Link>
        </div>
      </div>
    </section>
  );
}

const BLOCS: { titre: string; points: string[] }[] = [
  { titre: 'Identité et accès', points: [
    'Connexion par IBKeys, le service d’identité d’IBTech, sur le standard ouvert OpenID Connect : votre mot de passe n’est jamais transmis à l’application.',
    'Double authentification avec IBAuth (code à usage unique) demandée à l’activation du compte ; clés d’accès (passkeys) et codes de secours en cas de perte du téléphone.',
    'Politique de mot de passe et blocage automatique après plusieurs tentatives échouées.',
    'Session vérifiée à chaque requête : un compte bloqué ou retiré perd l’accès immédiatement.',
  ] },
  { titre: 'Cloisonnement et droits', points: [
    'Chaque organisation ne voit que ses propres données ; ce cloisonnement fait partie des tests automatiques exécutés avant chaque mise en ligne.',
    'Rôles et permissions par fonction (voir, créer, modifier, supprimer) et rôles personnalisés pour coller à votre organisation.',
    'Le gérant bloque un compte tout de suite ou jusqu’à une date, le débloque ou le retire, sans passer par IBTech.',
    'Journal des opérations importantes : qui a fait quoi, et quand.',
  ] },
  { titre: 'Protection technique', points: [
    'Échanges chiffrés en HTTPS de bout en bout.',
    'En-têtes de sécurité stricts (politique de contenu, protection contre l’affichage dans un cadre tiers…).',
    'Limitation du nombre de requêtes sur les pages publiques contre les robots et les attaques automatisées.',
    'Contrôle systématique des données reçues ; tests automatiques avant chaque version.',
  ] },
  { titre: 'Paiements', points: [
    'Abonnements réglés par MTN Mobile Money ou Orange Money, validés par l’opérateur sur votre téléphone.',
    'Aucune donnée de carte bancaire n’est demandée ni conservée.',
    'Facture PDF envoyée par e-mail après chaque paiement.',
  ] },
  { titre: 'Données personnelles', points: [
    `Conçu pour vous aider à respecter la ${LOI} : accès limité aux personnes autorisées, traçabilité, données de chaque organisation séparées.`,
    'Vous restez propriétaire de vos données. IBTech ne les vend pas et ne les utilise pas à d’autres fins que le fonctionnement du service.',
    'Pour toute demande d’accès, de rectification ou de suppression : contact@ibtech.click.',
  ] },
];

/** Page /securite. */
export function SecuritePage() {
  useEffect(() => { document.title = `Sécurité et conformité · ${spec.name}`; }, []);
  const p = propres();
  const blocs = p.length ? [{ titre: `Spécifique à ${spec.name}`, points: [...p] }, ...BLOCS] : BLOCS;
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 md:px-8 md:py-16">
      <p className="text-sm font-semibold text-teal-600">Sécurité et conformité</p>
      <h1 className="mt-2 text-4xl font-semibold md:text-5xl">Comment les applications IBTech protègent vos données</h1>
      <p className="mt-4 text-lg text-ink-soft">
        Chaque application est développée par IBTech (IB GROUP SARL, Yaoundé) selon sa directive de sécurité IBTECH-SSDCP-001 et son manuel
        de normes techniques IBTECH-TSH-001, alignés sur les référentiels {REFERENTIELS}.
      </p>
      <div className="mt-10 space-y-8">
        {blocs.map((b) => (
          <section key={b.titre} className="rounded-[var(--radius-card)] border border-line bg-white p-6">
            <h2 className="text-xl font-semibold">{b.titre}</h2>
            <ul className="mt-4 space-y-3">
              {b.points.map((p) => <li key={p} className="flex gap-3"><Check className="mt-0.5 size-5 shrink-0 text-teal-600" aria-hidden /><span>{p}</span></li>)}
            </ul>
          </section>
        ))}
      </div>
      <div className="mt-10 rounded-[var(--radius-card)] border border-line bg-mist p-6 text-ink-soft">
        <p><strong className="text-navy-950">Signaler une faille.</strong> Si vous pensez avoir découvert un problème de sécurité, écrivez à contact@ibtech.click : nous répondons et corrigeons en priorité.</p>
        <p className="mt-3 text-sm">Les référentiels cités guident les pratiques d’IBTech ; ils ne valent pas certification.</p>
      </div>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link to="/demande?type=DEMO" className="btn-accent">Demander une démonstration</Link>
        <Link to="/demande?type=CONTACT" className="btn-ghost">Poser une question</Link>
      </div>
    </div>
  );
}
