/**
 * Identité de la structure (locataire) dans l'interface : son logo ou ses initiales, à sa couleur, et son nom.
 * Réglée par IBTech Console à la création, puis par la direction dans « Ma structure ».
 */
import type { Organisation } from '../lib/api';

const initiales = (o: Pick<Organisation, 'nom' | 'sigle'>) =>
  (o.sigle?.trim() || o.nom.split(/[\s'’-]+/).filter((m) => m.length > 2 || /^[A-Z]/.test(m)).map((m) => m[0]).join('')).slice(0, 3).toUpperCase();

export function Embleme({ org, taille = 'md' }: { org: Pick<Organisation, 'nom' | 'sigle' | 'logo' | 'couleur'>; taille?: 'sm' | 'md' | 'lg' }) {
  const t = taille === 'sm' ? 'size-7 text-[10px]' : taille === 'lg' ? 'size-16 text-lg' : 'size-10 text-xs';
  if (org.logo) return <img src={org.logo} alt="" className={`${t} shrink-0 rounded-[var(--radius-control,6px)] bg-white object-contain p-0.5`} />;
  return (
    <span aria-hidden className={`${t} grid shrink-0 place-items-center rounded-[var(--radius-control,6px)] font-bold text-white`} style={{ backgroundColor: org.couleur ?? 'var(--color-teal)' }}>
      {initiales(org)}
    </span>
  );
}

/** Logo + nom de la structure, pour les en-têtes. */
export function NomStructure({ org, light = false, sousTitre }: { org: Organisation; light?: boolean; sousTitre?: string }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <Embleme org={org} taille="sm" />
      <span className="min-w-0 leading-tight">
        <span className={`block truncate text-sm font-semibold ${light ? 'text-white' : 'text-navy-950'}`}>{org.nom}</span>
        {sousTitre && <span className={`block truncate text-xs ${light ? 'text-navy-300' : 'text-ink-soft'}`}>{sousTitre}</span>}
      </span>
    </span>
  );
}
