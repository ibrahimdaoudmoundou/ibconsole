/** Bandeau d'abonnement (essai, échéance proche, grâce, lecture seule) en tête de l'application. */
import { AlertTriangle, Clock } from 'lucide-react';
import { useSession } from '../lib/session';

const jourDouala = () => new Date(Date.now() + 3600_000).toISOString().slice(0, 10);
const ecart = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);

export function etat(statut?: string | null, fin?: string | null) {
  if (!statut) return null;
  const r = fin ? ecart(jourDouala(), fin) : null;
  const bloque = statut === 'SUSPENDU' || statut === 'RESILIE' || (r !== null && r < -7);
  return { bloque, restants: r, essai: statut === 'ESSAI' };
}

export function BandeauAbonnement() {
  const { org, me } = useSession();
  const e = etat(org?.abonnementStatut, org?.abonnementFin);
  if (!org || !e) return null;
  const lien = `${me.consoleUrl ?? 'https://console.ibtech.click'}/compte`;
  const r = e.restants ?? 0;
  let ton: 'info' | 'alerte' | 'bloque' | null = null;
  let texte = '';
  if (e.bloque) { ton = 'bloque'; texte = 'Abonnement expiré : vos données restent consultables, mais la saisie est suspendue jusqu’au renouvellement.'; }
  else if (r < 0) { ton = 'alerte'; texte = `Abonnement échu depuis ${-r} jour${-r > 1 ? 's' : ''} : la saisie sera suspendue dans ${7 + r} jour${7 + r > 1 ? 's' : ''}.`; }
  else if (e.essai) { ton = r <= 7 ? 'alerte' : 'info'; texte = r === 0 ? 'Dernier jour de votre essai gratuit.' : `Essai gratuit : encore ${r} jour${r > 1 ? 's' : ''}.`; }
  else if (r <= 7) { ton = 'alerte'; texte = `Votre abonnement arrive à échéance dans ${r} jour${r > 1 ? 's' : ''}.`; }
  if (!ton) return null;
  const cls = ton === 'bloque' ? 'border-danger bg-danger text-white' : ton === 'alerte' ? 'border-amber bg-amber-50 text-ink' : 'border-line bg-white text-ink';
  return (
    <div role={ton === 'info' ? 'status' : 'alert'} className={`mb-6 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-control)] border px-4 py-3 text-sm ${cls}`}>
      <span className="flex items-center gap-2">{ton === 'info' ? <Clock className="size-4 shrink-0" aria-hidden /> : <AlertTriangle className="size-4 shrink-0" aria-hidden />}{texte}</span>
      <a href={lien} className={`rounded-full px-3 py-1.5 font-semibold ${ton === 'bloque' ? 'bg-white text-danger' : 'bg-navy text-white'}`}>{e.essai ? 'Choisir une formule' : 'Renouveler'}</a>
    </div>
  );
}
