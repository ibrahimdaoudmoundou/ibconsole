/** Tableau de bord IBTech : le grand livre du mois (revenus récurrents, encaissé, impayé), échéances, demandes. */
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { api } from '../lib/api';
import { Bloc, date, ecart, Entete, erreur, Montant, Onglets, Tampon, useAction, useOnglet, Vide } from './commun';

interface Tableau {
  jour: string; mrr: number; arr: number; encaisseMois: number; impaye: number; clients: number; ticketsOuverts: number;
  parStatut: Record<string, number>;
  produits: { produit: string; actifs: number; essais: number; mrr: number }[];
  echeances: { id: string; numero: string; etablissement: string; statut: string; fin: string; produit: string; client: string; clientId: string }[];
  demandes: { id: string; numero: string; type: string; nom: string; organisation: string | null; telephone: string; createdAt: string; produit: string | null }[];
  synchro: { id: string; numero: string; etablissement: string; erreur: string }[];
}
const TYPES: Record<string, string> = { DEMO: 'Démo', LICENCE: 'Achat de licence', SUR_MESURE: 'Sur mesure', CONTACT: 'Contact', ESSAI: 'Essai' };

export function Pilotage() {
  const t = useQuery({ queryKey: ['cs-tableau'], queryFn: () => api<Tableau>('/cs/tableau') });
  const echeances = useAction([['cs-tableau']], () => ['/cs/echeances']);
  const d = t.data;
  const [onglet, choisir] = useOnglet('apercu');
  return (
    <div>
      <Entete surtitre={d ? `Situation au ${date(d.jour, true)}` : 'Pilotage'} titre="Grand livre IBTech"
        actions={<button className="btn-ghost" disabled={echeances.isPending} onClick={() => echeances.mutate(undefined)}><RefreshCw className={`size-4 ${echeances.isPending ? 'animate-spin' : ''}`} />Passer les échéances</button>}>
        {echeances.data ? <p className="mt-2 text-sm text-ink-soft" role="status">{(echeances.data as { changes: number; rappels: number }).changes} statut(s) mis à jour, {(echeances.data as { rappels: number }).rappels} rappel(s) envoyé(s).</p> : null}
        {echeances.error ? <p role="alert" className="mt-2 text-sm text-danger">{erreur(echeances.error)}</p> : null}
      </Entete>

      {d && (
        <Onglets courant={onglet} choisir={choisir} onglets={[
          { cle: 'apercu', label: 'Vue d’ensemble' },
          { cle: 'echeances', label: 'Échéances', compte: d.echeances.length, alerte: d.echeances.some((e) => ecart(d.jour, e.fin) < 0) },
          { cle: 'demandes', label: 'Nouvelles demandes', compte: d.demandes.length },
          { cle: 'synchro', label: 'Synchronisation', compte: d.synchro.length, alerte: d.synchro.length > 0 },
        ]} />
      )}
      {d && onglet === 'apercu' && (
        <div className="grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,4fr)]">
          <Bloc titre="Revenus récurrents par produit">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-navy-950"><th className="colonne py-2 text-left">Produit</th><th className="colonne py-2 text-right">Essais</th><th className="colonne py-2 text-right">Abonnés</th><th className="colonne py-2 text-right">Par mois (FCFA)</th></tr></thead>
              <tbody>
                {d.produits.map((p) => (
                  <tr key={p.produit} className="regle"><td className="py-2.5 font-medium">{p.produit}</td><td className="py-2.5 text-right"><Montant v={p.essais} /></td><td className="py-2.5 text-right"><Montant v={p.actifs} /></td><td className="py-2.5 text-right"><Montant v={p.mrr} /></td></tr>
                ))}
                {!d.produits.length && <tr><td colSpan={4} className="py-4"><Vide>Aucun abonnement pour l'instant : les essais ouverts depuis les vitrines apparaîtront ici.</Vide></td></tr>}
              </tbody>
              <tfoot>
                <tr><td className="pt-4 font-display text-lg font-bold">Total mensuel récurrent</td><td /><td className="pt-4 text-right"><Montant v={d.produits.reduce((s, p) => s + p.actifs, 0)} /></td><td className="pt-4 text-right"><span className="total-trace inline-block text-lg font-bold"><Montant v={d.mrr} /></span></td></tr>
                <tr><td className="pt-2 text-ink-soft">Soit sur douze mois</td><td /><td /><td className="pt-2 text-right text-ink-soft"><Montant v={d.arr} /></td></tr>
              </tfoot>
            </table>
          </Bloc>

          <Bloc titre="Ce mois-ci">
            <dl className="divide-y divide-regle text-sm">
              <div className="flex justify-between py-2.5"><dt>Encaissé depuis le 1er</dt><dd><Montant v={d.encaisseMois} className="font-bold" /></dd></div>
              <div className="flex justify-between py-2.5"><dt>Factures en attente de paiement</dt><dd><Montant v={d.impaye} negatif={d.impaye > 0} className="font-bold" /></dd></div>
              <div className="flex justify-between py-2.5"><dt>Clients</dt><dd><Montant v={d.clients} /></dd></div>
              <div className="flex justify-between py-2.5"><dt>Tickets d'assistance ouverts</dt><dd><Link to="/assistance" className="underline"><Montant v={d.ticketsOuverts} /></Link></dd></div>
            </dl>
            <div className="flex flex-wrap gap-2 pt-2">
              {Object.entries(d.parStatut).map(([s, n]) => <Link key={s} to={`/e/Abonnement?f.statut=${s}`} className="flex items-center gap-2 border border-line bg-white px-2.5 py-1.5 text-sm hover:border-navy-950"><Tampon s={s} /><Montant v={n} /></Link>)}
            </div>
          </Bloc>
        </div>
      )}
      {d && onglet === 'echeances' && (
          <Bloc titre="Échéances des 14 prochains jours">
            {d.echeances.length ? (
              <ul className="divide-y divide-regle text-sm">
                {d.echeances.map((e) => {
                  const r = ecart(d.jour, e.fin);
                  return (
                    <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                      <span className="min-w-0"><Link to={`/clients/${e.clientId}`} className="font-medium hover:underline">{e.client}</Link><span className="block text-ink-soft">{e.produit} · {e.etablissement}</span></span>
                      <span className="flex items-center gap-3"><Tampon s={e.statut} /><span className={`montant ${r < 0 ? 'text-danger' : ''}`}>{r < 0 ? `échu depuis ${-r} j` : r === 0 ? "aujourd'hui" : `dans ${r} j`}</span></span>
                    </li>
                  );
                })}
              </ul>
            ) : <Vide>Aucune échéance dans les 14 jours.</Vide>}
          </Bloc>
      )}
      {d && onglet === 'demandes' && (
          <Bloc titre="Nouvelles demandes" actions={<Link to="/e/Demande?f.statut=NOUVELLE" className="text-sm underline">Toutes</Link>}>
            {d.demandes.length ? (
              <ul className="divide-y divide-regle text-sm">
                {d.demandes.map((x) => (
                  <li key={x.id} className="py-2.5">
                    <Link to={`/e/Demande/${x.id}`} className="font-medium hover:underline">{x.organisation || x.nom}</Link>
                    <span className="block text-ink-soft">{TYPES[x.type] ?? x.type}{x.produit ? ` · ${x.produit}` : ''} · {x.telephone} · reçue le {date(x.createdAt)}</span>
                  </li>
                ))}
              </ul>
            ) : <Vide>Pas de demande en attente.</Vide>}
          </Bloc>
      )}
      {d && onglet === 'synchro' && (
        <Bloc titre="Synchronisation avec les produits à reprendre">
          {d.synchro.length ? <ul className="space-y-2 text-sm">{d.synchro.map((s) => <li key={s.id} className="border-2 border-danger bg-surface px-3 py-2"><Link to={`/e/Abonnement/${s.id}`} className="font-medium underline">{s.numero} · {s.etablissement}</Link><span className="block text-ink-soft">{s.erreur}</span></li>)}</ul> : <Vide>Toutes les applications sont à jour.</Vide>}
        </Bloc>
      )}
      {t.error ? <p role="alert" className="text-danger">{erreur(t.error)}</p> : null}
      {!d && !t.error && <p className="text-ink-soft">Ouverture du grand livre…</p>}
    </div>
  );
}
