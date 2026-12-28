/**
 * Fiche d'une entreprise cliente : ses abonnements (un par application), leurs actions, les accès IBKeys de chacun,
 * ses factures et encaissements, l'historique des communications, son titulaire IBKeys.
 */
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { ExternalLink, FileText, Users } from 'lucide-react';
import { api, ouvrirPdf, type Page, type Row } from '../lib/api';
import { Bloc, date, dateHeure, Entete, erreur, Montant, Onglets, Tampon, useAction, useOnglet, Vide } from './commun';
import { ListeTickets, type TicketLigne } from './Assistance';

interface Abonnement { id: string; numero: string; etablissement: string; slug: string; statut: string; cycle: string; debut: string; fin: string; produit: string; produitCode: string; produitId: string; formuleId: string; adresse: string | null; formule: string; synchroErreur: string | null; synchroLe: string | null }
interface Facture { id: string; numero: string; objet: string; montant: number; statut: string; echeance: string | null; payeeLe: string | null; createdAt: string }
interface Communication { id: string; objet: string; canal: string; statut: string; automatique: string | null; envoyeLe: string | null; createdAt: string; auteur: string | null }
interface Fiche { client: Row & { nom: string; type: string | null; contact: string | null; telephone: string | null; email: string | null; ville: string | null; niu: string | null; proprietaireId: string | null; source: string | null }; abonnements: Abonnement[]; factures: Facture[]; communications: Communication[] }

export function FicheClient() {
  const { id = '' } = useParams();
  const f = useQuery({ queryKey: ['cs-client', id], queryFn: () => api<Fiche>(`/cs/clients/${id}`) });
  const [email, setEmail] = useState('');
  const titulaire = useAction([['cs-client', id]], () => [`/cs/clients/${id}/titulaire`, { email }]);
  const [onglet, choisir] = useOnglet('applications');
  const tickets = useQuery({ queryKey: ['cs-tickets', 'client', id], queryFn: () => api<{ tickets: TicketLigne[] }>(`/cs/tickets?statut=TOUS&client=${id}`) });
  if (f.error) return <p role="alert" className="text-danger">{erreur(f.error)}</p>;
  if (!f.data) return <p className="text-ink-soft">Ouverture de la fiche…</p>;
  const { client: c, abonnements, factures, communications } = f.data;
  const du = factures.filter((x) => x.statut === 'EMISE').reduce((s, x) => s + x.montant, 0);
  return (
    <div>
      <Entete surtitre={`Client · ${c.type?.toLowerCase() ?? 'type non précisé'}`} titre={c.nom} actions={<Link to={`/e/Client/${c.id}`} className="btn-ghost">Modifier la fiche</Link>}>
        <p className="mt-2 text-sm text-ink-soft">{[c.contact, c.telephone, c.email, c.ville, c.niu && `NIU ${c.niu}`].filter(Boolean).join(' · ')}</p>
      </Entete>
      <Onglets courant={onglet} choisir={choisir} onglets={[
        { cle: 'applications', label: 'Applications', compte: abonnements.length },
        { cle: 'factures', label: 'Factures', compte: factures.filter((x) => x.statut === 'EMISE').length, alerte: du > 0 },
        { cle: 'communications', label: 'Communications', compte: communications.length },
        { cle: 'assistance', label: 'Assistance', compte: tickets.data?.tickets.filter((t) => t.aRepondre).length },
        { cle: 'espace', label: 'Espace client' },
      ]} />

      {onglet === 'applications' && <Bloc titre={`Applications (${abonnements.length})`} actions={<Link to={`/abonnements/nouveau?client=${c.id}`} className="btn-ghost px-3 py-1.5 text-sm">Nouvel abonnement</Link>}>
        {abonnements.length ? <div className="space-y-4">{abonnements.map((a) => <LigneAbonnement key={a.id} a={a} clientId={c.id} />)}</div> : <Vide>Aucune application pour ce client.</Vide>}
      </Bloc>}

      {onglet === 'factures' && <Bloc titre="Factures" actions={du ? <span className="text-sm">Reste dû <Montant v={du} negatif className="font-bold" /> FCFA</span> : undefined}>
          {factures.length ? (
            <table className="w-full text-sm">
              <thead><tr className="border-b border-navy-950"><th className="colonne py-2 text-left">N°</th><th className="colonne py-2 text-left">Objet</th><th className="colonne py-2 text-right">FCFA</th><th className="colonne py-2" /></tr></thead>
              <tbody>{factures.map((x) => <LigneFacture key={x.id} f={x} clientId={c.id} />)}</tbody>
            </table>
          ) : <Vide>Aucune facture.</Vide>}
        </Bloc>}
        {onglet === 'communications' && <Bloc titre="Communications" actions={<Link to={`/e/Communication/nouveau`} className="text-sm underline">Écrire</Link>}>
          {communications.length ? (
            <ul className="divide-y divide-regle text-sm">
              {communications.map((m) => (
                <li key={m.id} className="flex items-start justify-between gap-3 py-2.5">
                  <span className="min-w-0"><Link to={`/e/Communication/${m.id}`} className="font-medium hover:underline">{m.objet}</Link><span className="block text-ink-soft">{m.canal === 'EMAIL' ? 'E-mail' : 'WhatsApp'}{m.automatique && m.automatique !== 'NON' ? ' · automatique' : ''} · {dateHeure(m.envoyeLe ?? m.createdAt)}</span></span>
                  <Tampon s={m.statut} />
                </li>
              ))}
            </ul>
          ) : <Vide>Aucun échange.</Vide>}
        </Bloc>}

      {onglet === 'assistance' && <Bloc titre="Tickets d'assistance">
        {tickets.data?.tickets.length ? <ListeTickets tickets={tickets.data.tickets} /> : <Vide>Aucun ticket de ce client.</Vide>}
      </Bloc>}

      {onglet === 'espace' && <Bloc titre="Accès à l'espace client IBTech">
        {c.proprietaireId ? <p className="text-sm">Un compte IBKeys est rattaché : le client voit ses abonnements, ses factures et paie en ligne sur console.ibtech.click/compte.</p> : (
          <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); titulaire.mutate(undefined); }}>
            <label className="min-w-64 flex-1 text-sm"><span className="label">E-mail du compte IBKeys du client</span><input type="email" required className="input" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
            <button className="btn-primary" disabled={titulaire.isPending}>Rattacher</button>
            {titulaire.error ? <p role="alert" className="w-full text-sm text-danger">{erreur(titulaire.error)}</p> : null}
          </form>
        )}
      </Bloc>}
    </div>
  );
}

function LigneAbonnement({ a, clientId }: { a: Abonnement; clientId: string }) {
  const [action, setAction] = useState<string>('');
  const [motif, setMotif] = useState('');
  const [jours, setJours] = useState(30);
  const [formuleId, setFormuleId] = useState(a.formuleId);
  const [cycle, setCycle] = useState(a.cycle);
  const formules = useQuery({ queryKey: ['cs-formules', a.produitId], queryFn: () => api<Page<Row>>(`/e/Formule?f.produitId=${a.produitId}&pageSize=10`), enabled: action === 'formule' || action === 'facturer' });
  const act = useAction([['cs-client', clientId], ['cs-tableau']], (b) => [`/cs/abonnements/${a.id}/${action}`, b]);
  const envoyer = () => act.mutate(action === 'prolonger' ? { jours, motif } : action === 'suspendre' || action === 'resilier' ? { motif } : action === 'formule' ? { formuleId } : action === 'facturer' ? { cycle, formuleId } : {}, { onSuccess: () => { setAction(''); setMotif(''); } });
  const actions: [string, string][] = [['facturer', 'Facturer'], ['prolonger', 'Prolonger'], ['formule', 'Changer de formule'], ...(a.statut === 'SUSPENDU' ? [['reactiver', 'Réactiver'] as [string, string]] : [['suspendre', 'Suspendre'] as [string, string]]), ['resilier', 'Résilier'], ['synchroniser', 'Synchroniser']];
  return (
    <article className="border border-line bg-white">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-regle px-4 py-3">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2"><span className="font-display text-lg font-bold text-navy-950">{a.produit}</span><Tampon s={a.statut} /><span className="montant text-xs text-ink-soft">{a.numero}</span></p>
          <p className="text-sm text-ink-soft">{a.etablissement} · <span className="montant">{a.slug}</span> · formule {a.formule} · {a.cycle === 'ANNUEL' ? 'annuel' : 'mensuel'} · jusqu'au <span className="montant">{date(a.fin)}</span></p>
          {a.synchroErreur && <p className="mt-1 text-sm text-danger">Produit non synchronisé : {a.synchroErreur}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to={`/acces/${a.id}`} className="btn-ghost px-3 py-1.5 text-sm"><Users className="size-4" />Accès et rôles</Link>
          {a.adresse && <a href={a.adresse} target="_blank" rel="noreferrer" className="btn-ghost px-3 py-1.5 text-sm"><ExternalLink className="size-4" />Ouvrir</a>}
        </div>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 px-4 py-2 text-sm">
        {actions.map(([k, l]) => <button key={k} className={`underline-offset-4 hover:underline ${action === k ? 'font-bold underline' : ''} ${k === 'resilier' || k === 'suspendre' ? 'text-danger' : ''}`} onClick={() => { setAction(action === k ? '' : k); act.reset(); }}>{l}</button>)}
      </div>
      {action && (
        <form className="flex flex-wrap items-end gap-3 border-t border-regle bg-pale px-4 py-3 text-sm" onSubmit={(e) => { e.preventDefault(); envoyer(); }}>
          {action === 'prolonger' && <label><span className="label">Jours offerts</span><input type="number" min={1} max={366} className="input w-28" value={jours} onChange={(e) => setJours(Number(e.target.value))} /></label>}
          {(action === 'formule' || action === 'facturer') && <label><span className="label">Formule</span><select className="input" value={formuleId} onChange={(e) => setFormuleId(e.target.value)}>{formules.data?.data.map((f) => <option key={f.id} value={f.id}>{String(f.nom)}</option>)}</select></label>}
          {action === 'facturer' && <label><span className="label">Période</span><select className="input" value={cycle} onChange={(e) => setCycle(e.target.value)}><option value="MENSUEL">1 mois</option><option value="ANNUEL">12 mois</option></select></label>}
          {['prolonger', 'suspendre', 'resilier'].includes(action) && <label className="min-w-64 flex-1"><span className="label">Motif (gardé dans le journal)</span><input className="input" required minLength={3} value={motif} onChange={(e) => setMotif(e.target.value)} /></label>}
          <button className={action === 'resilier' || action === 'suspendre' ? 'btn-danger' : 'btn-primary'} disabled={act.isPending}>{act.isPending ? 'En cours…' : 'Confirmer'}</button>
          {act.error ? <p role="alert" className="w-full text-danger">{erreur(act.error)}</p> : null}
          {action === 'synchroniser' && act.data ? <p role="status" className="w-full">{(act.data as { ok: boolean; erreur?: string }).ok ? 'Le produit est à jour.' : `Échec : ${(act.data as { erreur?: string }).erreur}`}</p> : null}
        </form>
      )}
    </article>
  );
}

function LigneFacture({ f, clientId }: { f: Facture; clientId: string }) {
  const [ouvert, setOuvert] = useState(false);
  const [methode, setMethode] = useState('VIREMENT');
  const [reference, setReference] = useState('');
  const enc = useAction([['cs-client', clientId], ['cs-tableau']], () => [`/cs/factures/${f.id}/encaisser`, { methode, montant: f.montant, reference: reference || null }]);
  return (
    <>
      <tr className="regle align-top">
        <td className="py-2.5"><span className="montant">{f.numero}</span><span className="block"><Tampon s={f.statut} /></span></td>
        <td className="py-2.5 pr-2">{f.objet}<span className="block text-ink-soft">{f.statut === 'PAYEE' ? `payée le ${date(f.payeeLe)}` : f.echeance ? `échéance ${date(f.echeance)}` : ''}</span></td>
        <td className="py-2.5 text-right"><Montant v={f.montant} negatif={f.statut === 'EMISE'} /></td>
        <td className="py-2.5 text-right">
          <span className="flex justify-end gap-2">
            <button aria-label={`PDF de la facture ${f.numero}`} className="p-1 hover:text-teal" onClick={() => ouvrirPdf(`/cs/factures/${f.id}/pdf`)}><FileText className="size-4" /></button>
            {f.statut === 'EMISE' && <button className="text-sm underline" onClick={() => setOuvert(!ouvert)}>Encaisser</button>}
          </span>
        </td>
      </tr>
      {ouvert && f.statut === 'EMISE' && (
        <tr><td colSpan={4} className="bg-pale px-2 py-3">
          <form className="flex flex-wrap items-end gap-2 text-sm" onSubmit={(e) => { e.preventDefault(); enc.mutate(undefined); }}>
            <label><span className="label">Mode</span><select className="input" value={methode} onChange={(e) => setMethode(e.target.value)}><option value="VIREMENT">Virement</option><option value="ESPECES">Espèces</option><option value="MTN_MOMO">MTN MoMo (hors ligne)</option><option value="ORANGE_MONEY">Orange Money (hors ligne)</option></select></label>
            <label className="min-w-48 flex-1"><span className="label">Référence</span><input className="input" value={reference} onChange={(e) => setReference(e.target.value)} /></label>
            <button className="btn-primary" disabled={enc.isPending}>Encaisser <Montant v={f.montant} /> FCFA</button>
            {enc.error ? <p role="alert" className="w-full text-danger">{erreur(enc.error)}</p> : null}
          </form>
        </td></tr>
      )}
    </>
  );
}

