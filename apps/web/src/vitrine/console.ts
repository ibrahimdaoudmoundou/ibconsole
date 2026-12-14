/** Liens et appels vers IBTech Console (abonnements, demandes, tarifs à jour). */
import { spec, type FormuleSpec } from '@ibconsole/shared';

export const CONSOLE_URL = (import.meta.env.VITE_CONSOLE_URL as string | undefined) || 'https://console.ibtech.click';
export const lienEssai = (formule = 'PRO') => `${CONSOLE_URL}/essai?produit=${spec.slug}&formule=${formule}`;
export const lienCompte = () => `${CONSOLE_URL}/compte`;

export interface Tarifs { formules: FormuleSpec[]; licence: number; maintenanceAnnuelle: number; essaiJours: number; source: 'console' | 'defaut' }

const defaut = (): Tarifs => ({ formules: [...(spec.offre?.formules ?? [])], licence: spec.offre?.licence ?? 0, maintenanceAnnuelle: spec.offre?.maintenanceAnnuelle ?? 0, essaiJours: spec.offre?.essaiJours ?? 30, source: 'defaut' });

/** Tarifs à jour depuis la console ; si elle ne répond pas en 4 s (veille), tarifs de la fiche produit. */
export async function chargerTarifs(): Promise<Tarifs> {
  try {
    const r = await fetch(`${CONSOLE_URL}/api/public/catalogue/${spec.slug}`, { signal: AbortSignal.timeout(4000) });
    if (!r.ok) return defaut();
    const b = await r.json();
    if (!Array.isArray(b.formules) || !b.formules.length) return defaut();
    return { formules: b.formules, licence: b.licence ?? defaut().licence, maintenanceAnnuelle: b.maintenanceAnnuelle ?? defaut().maintenanceAnnuelle, essaiJours: b.essaiJours ?? 30, source: 'console' };
  } catch {
    return defaut();
  }
}

export type TypeDemande = 'DEMO' | 'LICENCE' | 'SUR_MESURE' | 'CONTACT';
export async function envoyerDemande(d: { type: TypeDemande; nom: string; organisation?: string; telephone: string; email?: string; ville?: string; message?: string; site?: string }) {
  const r = await fetch(`${CONSOLE_URL}/api/public/demandes`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...d, produit: spec.slug }), signal: AbortSignal.timeout(90_000) });
  const b = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(b.error ?? 'Envoi impossible pour le moment');
  return b as { numero: string };
}
