/**
 * /essais — demandes d'essai gratuit à valider par l'équipe IBTech (DIRECTION, COMMERCIAL).
 * Valider crée le compte IBKeys (e-mail « définir le mot de passe »), l'essai, la structure et son adresse.
 * Refuser exige un motif, envoyé à la personne.
 */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Check, ExternalLink, X } from 'lucide-react';
import { api } from '../lib/api';
import { dateHeure, Entete, erreur, Onglets, Tampon, useAction, useOnglet, Vide } from './commun';

interface Demande {
  id: string; numero: string; produit: string; formule: string; etablissement: string; slug: string; typeStructure: string | null; ville: string | null;
  nom: string; email: string; telephone: string; message: string | null; statut: string; motif: string | null; traitePar: string | null; traiteLe: string | null;
  erreur: string | null; createdAt: string;
}
const SOUS: Record<string, string> = { ibschool: 'school', ibsante: 'sante', ibcommerce: 'commerce', ibhotel: 'hotel', ibimmo: 'immo', ibeglise: 'eglise', ibong: 'ong', ibcabinet: 'cabinet', iblogistique: 'logistique', ibprod: 'prod', ibcourrier: 'courrier' };
const NOMS: Record<string, string> = { ibschool: 'IBSchool', ibsante: 'IBSanté', ibcommerce: 'IBCommerce', ibhotel: 'IBHotel', ibimmo: 'IBImmo', ibeglise: 'IBÉglise', ibong: 'IBONG', ibcabinet: 'IBCabinet', iblogistique: 'IBLogistique', ibprod: 'IBProd', ibcourrier: 'IBCourrier' };
const adresse = (d: Demande) => `${d.slug}.${SOUS[d.produit] ?? d.produit}.ibtech.click`;

export function DemandesEssai() {
  const [onglet, choisir] = useOnglet('EN_ATTENTE');
  const q = useQuery({ queryKey: ['essais'], queryFn: () => api<Demande[]>('/cs/essais'), refetchInterval: 60_000 });
  const liste = (q.data ?? []).filter((d) => (onglet === 'EN_ATTENTE' ? d.statut === 'EN_ATTENTE' || d.statut === 'EN_COURS' : d.statut === onglet));
  const compte = (s: string) => (q.data ?? []).filter((d) => d.statut === s || (s === 'EN_ATTENTE' && d.statut === 'EN_COURS')).length;
  return (
    <div style={{ ['--section' as string]: 'var(--color-s-commercial)', ['--section-50' as string]: 'var(--color-s-commercial-50)' }}>
      <Entete surtitre="Commercial" titre="Demandes d'essai">
        <p className="mt-2 max-w-3xl text-ink-soft">Rien n'est créé avant votre validation. Valider crée le compte IBKeys de la personne (elle reçoit un e-mail pour définir son mot de passe), son essai, sa structure et son adresse.</p>
      </Entete>
      <Onglets courant={onglet} choisir={choisir} onglets={[
        { cle: 'EN_ATTENTE', label: 'À traiter', compte: compte('EN_ATTENTE'), alerte: compte('EN_ATTENTE') > 0 },
        { cle: 'VALIDEE', label: 'Validées', compte: compte('VALIDEE') },
        { cle: 'REFUSEE', label: 'Refusées', compte: compte('REFUSEE') },
      ]} />
      {q.error && <p role="alert" className="text-danger">{erreur(q.error)}</p>}
      {!q.data && !q.error && <p className="text-ink-soft">Chargement…</p>}
      {q.data && !liste.length && <Vide>{onglet === 'EN_ATTENTE' ? 'Aucune demande à traiter.' : 'Aucune demande.'}</Vide>}
      <ul className="space-y-4">{liste.map((d) => <Carte key={d.id} d={d} />)}</ul>
    </div>
  );
}

function Carte({ d }: { d: Demande }) {
  const [refus, setRefus] = useState(false);
  const [motif, setMotif] = useState('');
  const valider = useAction<{ adresse: string; nouveauCompte: boolean }>([['essais']], () => [`/cs/essais/${d.id}/valider`]);
  const refuser = useAction([['essais']], () => [`/cs/essais/${d.id}/refuser`, { motif }]);
  const enAttente = d.statut === 'EN_ATTENTE';
  return (
    <li className="border border-regle bg-surface p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-ink-soft">{d.numero} · reçue le {dateHeure(d.createdAt)}</p>
          <h2 className="font-display text-xl text-navy-950">{d.etablissement}</h2>
          <p className="text-sm"><span className="font-semibold">{NOMS[d.produit] ?? d.produit}</span> · formule {d.formule.toLowerCase()} · <span className="montant">{adresse(d)}</span></p>
        </div>
        <Tampon s={d.statut} />
      </div>
      <dl className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
        <div><dt className="inline text-ink-soft">Contact : </dt><dd className="inline">{d.nom}</dd></div>
        <div><dt className="inline text-ink-soft">E-mail : </dt><dd className="inline"><a className="underline" href={`mailto:${d.email}`}>{d.email}</a></dd></div>
        <div><dt className="inline text-ink-soft">Téléphone : </dt><dd className="inline"><a className="underline" href={`https://wa.me/${d.telephone.replace(/\D/g, '').replace(/^(?!237)(\d{9})$/, '237$1')}`} target="_blank" rel="noopener noreferrer">{d.telephone}</a></dd></div>
        <div><dt className="inline text-ink-soft">Ville / type : </dt><dd className="inline">{[d.ville, d.typeStructure?.toLowerCase()].filter(Boolean).join(' · ') || '—'}</dd></div>
      </dl>
      {d.message && <p className="mt-2 border-l-2 border-regle pl-3 text-sm italic">{d.message}</p>}
      {d.erreur && <p role="alert" className="mt-2 text-sm text-danger">Dernier essai de validation : {d.erreur}</p>}
      {d.statut === 'VALIDEE' && <p className="mt-2 text-sm text-ink-soft">Validée par {d.traitePar} le {dateHeure(d.traiteLe)} · <a className="inline-flex items-center gap-1 underline" href={`https://${adresse(d)}`} target="_blank" rel="noopener noreferrer">ouvrir la vitrine <ExternalLink className="size-3" /></a></p>}
      {d.statut === 'REFUSEE' && <p className="mt-2 text-sm text-ink-soft">Refusée par {d.traitePar} le {dateHeure(d.traiteLe)} · motif : {d.motif}</p>}
      {valider.data && <p className="mt-2 text-sm text-teal">Essai ouvert sur {valider.data.adresse.replace('https://', '')}. {valider.data.nouveauCompte ? 'Compte IBKeys créé : la personne reçoit l\'e-mail pour définir son mot de passe.' : 'Compte IBKeys existant rattaché.'}</p>}
      {(valider.error || refuser.error) && <p role="alert" className="mt-2 text-sm text-danger">{erreur(valider.error || refuser.error)}</p>}
      {enAttente && !refus && (
        <div className="mt-4 flex flex-wrap gap-2">
          <button className="btn-primary" disabled={valider.isPending} onClick={() => { if (confirm(`Valider l'essai de « ${d.etablissement} » ?\n\nCela crée le compte IBKeys de ${d.email}, la structure et l'adresse ${adresse(d)}.`)) valider.mutate(undefined); }}>
            <Check className="size-4" /> {valider.isPending ? 'Création en cours… (jusqu\'à une minute)' : 'Valider l\'essai'}
          </button>
          <button className="btn-ghost" onClick={() => setRefus(true)}><X className="size-4" /> Refuser</button>
        </div>
      )}
      {enAttente && refus && (
        <form className="mt-4 space-y-2" onSubmit={(e) => { e.preventDefault(); refuser.mutate(undefined); }}>
          <label className="label" htmlFor={`m-${d.id}`}>Motif du refus (envoyé à la personne)</label>
          <textarea id={`m-${d.id}`} className="input min-h-20" required minLength={3} maxLength={1000} value={motif} onChange={(e) => setMotif(e.target.value)} />
          <div className="flex gap-2"><button className="btn-primary" disabled={refuser.isPending}>{refuser.isPending ? 'Envoi…' : 'Confirmer le refus'}</button><button type="button" className="btn-ghost" onClick={() => setRefus(false)}>Annuler</button></div>
        </form>
      )}
    </li>
  );
}
