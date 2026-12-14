/** Outils partagés de la console : montants, dates, statuts, en-têtes de page, appels d'action. */
import type { ReactNode } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '../lib/api';

export const nombre = (n: number) => new Intl.NumberFormat('fr-FR').format(n).replace(/[  ]/g, ' ');
export const fcfa = (n: number | null | undefined) => (n === null || n === undefined ? '—' : `${nombre(n)} FCFA`);
export const jourDouala = () => new Date(Date.now() + 3600_000).toISOString().slice(0, 10);
export const ecart = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
export const date = (j: string | null | undefined, long = false) => {
  if (!j) return '—';
  const d = new Date(j.length > 10 ? j.replace(' ', 'T').replace(/([+-]\d{2})$/, '$1:00') : `${j}T12:00:00Z`);
  return d.toLocaleDateString('fr-FR', long ? { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Douala' } : { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Africa/Douala' });
};
export const dateHeure = (iso: string | null | undefined) => (iso ? new Date(iso.replace(' ', 'T').replace(/([+-]\d{2})$/, '$1:00')).toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Douala' }) : '—');
export const erreur = (e: unknown) => (e instanceof ApiError || e instanceof Error ? e.message : e ? String(e) : null);

const STATUTS: Record<string, [string, string]> = {
  ESSAI: ['Essai', 'border-teal text-teal-600'],
  ACTIF: ['Actif', 'border-teal bg-teal text-white'],
  EN_RETARD: ['En retard', 'border-amber bg-amber-50 text-ink'],
  SUSPENDU: ['Suspendu', 'border-danger bg-danger text-white'],
  RESILIE: ['Résilié', 'border-line text-ink-soft'],
  EMISE: ['À payer', 'border-amber bg-amber-50 text-ink'],
  PAYEE: ['Payée', 'border-teal bg-teal text-white'],
  ANNULEE: ['Annulée', 'border-line text-ink-soft line-through'],
  NOUVELLE: ['Nouvelle', 'border-danger text-danger'],
  BROUILLON: ['Brouillon', 'border-line text-ink-soft'],
  ENVOYE: ['Envoyé', 'border-teal text-teal-600'],
  ECHEC: ['Échec', 'border-danger text-danger'],
};
/** Tampon de statut, comme sur une pièce comptable. */
export function Tampon({ s }: { s: string }) {
  const [l, c] = STATUTS[s] ?? [s.replaceAll('_', ' ').toLowerCase(), 'border-line text-ink-soft'];
  return <span className={`inline-flex items-center border-2 px-1.5 py-px text-[11px] font-bold uppercase tracking-wider ${c}`}>{l}</span>;
}

export function Montant({ v, negatif = false, className = '' }: { v: number | null | undefined; negatif?: boolean; className?: string }) {
  if (v === null || v === undefined) return <span className={`montant ${className}`}>—</span>;
  return <span className={`montant whitespace-nowrap ${negatif ? 'text-danger' : ''} ${className}`}>{negatif ? '− ' : ''}{nombre(Math.abs(v))}</span>;
}

export function Entete({ surtitre, titre, actions, children }: { surtitre?: string; titre: string; actions?: ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b-2 border-navy-950 pb-4">
      <div className="min-w-0">
        {surtitre && <p className="colonne">{surtitre}</p>}
        <h1 className="mt-1 font-display text-3xl text-navy-950 md:text-4xl">{titre}</h1>
        {children}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export function Bloc({ titre, actions, children }: { titre: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2 border-b border-navy-950 pb-1.5">
        <h2 className="font-display text-xl text-navy-950">{titre}</h2>
        {actions}
      </div>
      {children}
    </section>
  );
}

export function Vide({ children }: { children: ReactNode }) {
  return <p className="border border-dashed border-regle px-4 py-5 text-center text-sm text-ink-soft">{children}</p>;
}

/** Action POST avec rafraîchissement des requêtes indiquées. */
export function useAction<T = unknown>(cles: unknown[][], fn: (corps?: unknown) => [string, unknown?]) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (corps?: unknown) => { const [chemin, b] = fn(corps); return api<T>(chemin, { method: 'POST', body: JSON.stringify(b ?? {}) }); },
    onSuccess: () => { for (const k of cles) qc.invalidateQueries({ queryKey: k }); },
  });
}
