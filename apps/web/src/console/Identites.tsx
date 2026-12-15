/**
 * Identités (IBKeys) depuis la console :
 *  - /identites                    toutes les applications IBKeys, avec le produit et ses abonnements
 *  - /identites/app/:clientId      rôles, comptes et connexions récentes d'une application
 *  - /identites/compte/:id         un compte : double authentification, sessions, rôles, actions
 *  - /acces/:abonnementId          une entreprise × une application : membres de la structure et leur compte
 * Chaque élément mène à la page correspondante de la console IBKeys.
 */
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, ShieldAlert, ShieldCheck } from 'lucide-react';
import { api } from '../lib/api';
import { useSession } from '../lib/session';
import { ProfilEtablissement } from './ProfilEtablissement';
import { Confirmation } from './Coquille';
import { Bloc, date, dateHeure, Entete, erreur, Onglets, Tampon, useAction, useOnglet, Vide } from './commun';

interface Etat { configure: boolean; liens: { comptes: string; evenements: string } }
interface App { id: string; clientId: string; nom: string; type: string; actif: boolean; adresse: string | null; lien: string; produit: { code: string; nom: string; abonnements: number } | null }
interface Compte { id: string; identifiant: string; email: string | null; nom: string; actif: boolean; lien: string; roles?: string[] }
interface Connexion { date: string; type: string; application: string | null; compte: string | null; ip: string | null; erreur: string | null }

const LienIbkeys = ({ href, children = 'Ouvrir dans IBKeys' }: { href: string; children?: string }) => (
  <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm underline underline-offset-4">{children}<ExternalLink className="size-3.5" aria-hidden /></a>
);

function useEtat() {
  return useQuery({ queryKey: ['cs-ibkeys-etat'], queryFn: () => api<Etat>('/cs/identites/etat'), staleTime: 300_000 });
}
function NonConfigure() {
  return (
    <div className="border-2 border-amber bg-amber-50 px-4 py-3 text-sm">
      <p className="font-semibold">Liaison IBKeys à activer</p>
      <p className="mt-1">La console a besoin du compte de service <span className="montant">ibconsole-gestion</span> (droits : view-users, manage-users, view-clients, view-events, query-groups) et de son secret dans la variable <span className="montant">IBKEYS_ADMIN_CLIENT_SECRET</span>.</p>
    </div>
  );
}

function Connexions({ xs }: { xs: Connexion[] }) {
  if (!xs.length) return <Vide>Aucune connexion récente enregistrée.</Vide>;
  return (
    <ul className="divide-y divide-regle text-sm">
      {xs.map((c, i) => <li key={i} className="flex flex-wrap justify-between gap-2 py-2"><span>{c.type === 'LOGIN' ? <ShieldCheck className="mr-1 inline size-4 text-teal" aria-hidden /> : <ShieldAlert className="mr-1 inline size-4 text-danger" aria-hidden />}{c.compte ?? '—'}{c.application ? ` · ${c.application}` : ''}{c.erreur ? ` · ${c.erreur}` : ''}</span><span className="montant text-ink-soft">{dateHeure(c.date)}{c.ip ? ` · ${c.ip}` : ''}</span></li>)}
    </ul>
  );
}

export function Applications() {
  const etat = useEtat();
  const apps = useQuery({ queryKey: ['cs-ibkeys-apps'], queryFn: () => api<App[]>('/cs/identites/applications'), enabled: !!etat.data?.configure });
  return (
    <div className="space-y-8">
      <Entete surtitre="IBKeys" titre="Applications et comptes" actions={etat.data ? <><LienIbkeys href={etat.data.liens.comptes}>Tous les comptes</LienIbkeys><LienIbkeys href={etat.data.liens.evenements}>Journal des connexions</LienIbkeys></> : undefined} />
      {etat.data && !etat.data.configure && <NonConfigure />}
      {apps.error ? <p role="alert" className="text-danger">{erreur(apps.error)}</p> : null}
      {apps.data && (
        <table className="w-full text-sm">
          <thead><tr className="border-b border-navy-950"><th className="colonne py-2 text-left">Application</th><th className="colonne py-2 text-left">Type</th><th className="colonne py-2 text-left">Produit IBTech</th><th className="colonne py-2 text-right">Abonnements</th><th className="colonne py-2" /></tr></thead>
          <tbody>
            {apps.data.map((a) => (
              <tr key={a.id} className="regle">
                <td className="py-2.5"><Link to={`/identites/app/${a.clientId}`} className="font-medium hover:underline">{a.nom}</Link><span className="montant block text-xs text-ink-soft">{a.clientId}{a.actif ? '' : ' · désactivée'}</span></td>
                <td className="py-2.5">{a.type === 'spa' ? 'Application web' : a.type === 'service' ? 'Compte de service' : 'Serveur'}</td>
                <td className="py-2.5">{a.produit?.nom ?? '—'}</td>
                <td className="py-2.5 text-right"><span className="montant">{a.produit?.abonnements ?? '—'}</span></td>
                <td className="py-2.5 text-right"><LienIbkeys href={a.lien}>IBKeys</LienIbkeys></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export function Application() {
  const { clientId = '' } = useParams();
  const [onglet, choisir] = useOnglet('comptes');
  const d = useQuery({ queryKey: ['cs-ibkeys-app', clientId], queryFn: () => api<{ application: App & { lienRoles: string }; roles: string[]; comptes: Compte[]; connexions: Connexion[] }>(`/cs/identites/applications/${clientId}`) });
  if (d.error) return <p role="alert" className="text-danger">{erreur(d.error)}</p>;
  if (!d.data) return <p className="text-ink-soft">Lecture d'IBKeys…</p>;
  const { application: a, roles, comptes, connexions } = d.data;
  return (
    <div>
      <Entete surtitre={`IBKeys · ${a.clientId}`} titre={a.nom} actions={<><LienIbkeys href={a.lien}>Réglages</LienIbkeys><LienIbkeys href={a.lienRoles}>Rôles</LienIbkeys></>}>
        <p className="mt-2 text-sm text-ink-soft">Rôles : {roles.join(', ') || 'aucun'}</p>
      </Entete>
      <Onglets courant={onglet} choisir={choisir} onglets={[{ cle: 'comptes', label: 'Comptes', compte: comptes.length }, { cle: 'connexions', label: 'Connexions récentes', compte: connexions.length }]} />
      {onglet === 'comptes' && (
        <Bloc titre={`Comptes ayant un rôle (${comptes.length})`}>
          {comptes.length ? (
            <ul className="divide-y divide-regle text-sm">
              {comptes.map((c) => <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5"><span><Link to={`/identites/compte/${c.id}`} className="font-medium hover:underline">{c.nom}</Link><span className="block text-ink-soft">{c.email ?? c.identifiant}{c.actif ? '' : ' · compte désactivé'}</span></span><span className="flex flex-wrap gap-1">{c.roles?.map((r) => <span key={r} className="border border-line px-1.5 text-xs font-semibold">{r}</span>)}</span></li>)}
            </ul>
          ) : <Vide>Aucun compte n'a encore de rôle dans cette application. Les membres des structures sont gérés par établissement (Clients › Accès et rôles).</Vide>}
        </Bloc>
      )}
      {onglet === 'connexions' && <Bloc titre="Connexions récentes"><Connexions xs={connexions} /></Bloc>}
    </div>
  );
}

interface Detail { compte: Compte & { doubleAuth: boolean; cleSecurite: boolean; actionsRequises: string[]; sessions: { debut: string; derniere: string; ip: string; applications: string[] }[]; rolesParApplication: Record<string, string[]>; creeLe: string | null; emailVerifie: boolean }; connexions: Connexion[] }

export function CompteIbkeys() {
  const { id = '' } = useParams();
  const { org } = useSession();
  const peut = ['ADMIN', 'DIRECTION', 'SUPPORT'].includes(org?.role ?? '');
  const d = useQuery({ queryKey: ['cs-ibkeys-compte', id], queryFn: () => api<Detail>(`/cs/identites/comptes/${id}`) });
  const [mdp, setMdp] = useState<string | null>(null);
  const act = useAction([['cs-ibkeys-compte', id]], (a) => [`/cs/identites/comptes/${id}/${a}`]);
  const [app, setApp] = useState('');
  const [role, setRole] = useState('');
  const [onglet, choisir] = useOnglet('securite');
  const roleAct = useAction([['cs-ibkeys-compte', id]], (retirer) => [`/cs/identites/comptes/${id}/roles`, { application: app, role, retirer: !!retirer }]);
  if (d.error) return <p role="alert" className="text-danger">{erreur(d.error)}</p>;
  if (!d.data) return <p className="text-ink-soft">Lecture d'IBKeys…</p>;
  const c = d.data.compte;
  const faire = (a: string, question: string) => { if (window.confirm(question)) act.mutate(a, { onSuccess: (r) => setMdp((r as { motDePasse?: string }).motDePasse ?? null) }); };
  return (
    <div>
      <Entete surtitre="Compte IBKeys" titre={c.nom} actions={<LienIbkeys href={c.lien} />}>
        <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-ink-soft">{c.email ?? c.identifiant}{c.actif ? null : <Tampon s="SUSPENDU" />}{c.emailVerifie ? ' · e-mail vérifié' : ' · e-mail non vérifié'} · créé le {date(c.creeLe)}</p>
      </Entete>
      <Onglets courant={onglet} choisir={choisir} onglets={[
        { cle: 'securite', label: 'Sécurité', alerte: !c.doubleAuth, compte: c.doubleAuth ? undefined : 1 },
        { cle: 'roles', label: 'Rôles par application', compte: Object.keys(c.rolesParApplication).length },
        { cle: 'sessions', label: 'Sessions', compte: c.sessions.length },
        { cle: 'connexions', label: 'Connexions récentes' },
      ]} />
      <div className="max-w-3xl">
        {onglet === 'securite' && <Bloc titre="Sécurité">
          <dl className="divide-y divide-regle text-sm">
            <div className="flex justify-between py-2.5"><dt>Double authentification (IBAuth)</dt><dd className={c.doubleAuth ? 'font-semibold text-teal-600' : 'font-semibold text-danger'}>{c.doubleAuth ? 'activée' : 'non configurée'}</dd></div>
            <div className="flex justify-between py-2.5"><dt>Clé de sécurité / empreinte</dt><dd>{c.cleSecurite ? 'oui' : 'non'}</dd></div>
            <div className="flex justify-between py-2.5"><dt>Actions demandées à la prochaine connexion</dt><dd>{c.actionsRequises.length ? c.actionsRequises.join(', ').toLowerCase().replaceAll('_', ' ') : 'aucune'}</dd></div>
          </dl>
          {peut && (
            <div className="flex flex-wrap gap-2 pt-2">
              <button className="btn-ghost px-3 py-1.5 text-sm" onClick={() => faire('reinitialiser-2fa', 'Retirer la double authentification ? IBKeys demandera de la reconfigurer (IBAuth) à la prochaine connexion.')}>Réinitialiser la double authentification</button>
              <button className="btn-ghost px-3 py-1.5 text-sm" onClick={() => faire('deconnecter', 'Fermer toutes les sessions de ce compte ?')}>Déconnecter partout</button>
              <button className="btn-ghost px-3 py-1.5 text-sm" onClick={() => faire('mot-de-passe', 'Définir un mot de passe provisoire (à changer à la prochaine connexion) ?')}>Mot de passe provisoire</button>
              {c.actif ? <button className="btn-danger px-3 py-1.5 text-sm" onClick={() => faire('desactiver', 'Désactiver ce compte ? Il ne pourra plus se connecter à AUCUNE application IBTech.')}>Désactiver le compte</button>
                : <button className="btn-primary px-3 py-1.5 text-sm" onClick={() => faire('activer', 'Réactiver ce compte ?')}>Réactiver le compte</button>}
            </div>
          )}
          {mdp && <p role="status" className="mt-3 border-2 border-navy-950 bg-white px-3 py-2 text-sm">Mot de passe provisoire : <span className="montant select-all font-bold">{mdp}</span> — transmettez-le en main propre ; il ne sera plus affiché.</p>}
          {act.error ? <p role="alert" className="mt-2 text-sm text-danger">{erreur(act.error)}</p> : null}
        </Bloc>}
        {onglet === 'roles' && <Bloc titre="Rôles par application">
          {Object.keys(c.rolesParApplication).length ? (
            <ul className="divide-y divide-regle text-sm">{Object.entries(c.rolesParApplication).map(([a, rs]) => <li key={a} className="flex justify-between gap-2 py-2.5"><span className="montant">{a}</span><span>{rs.join(', ')}</span></li>)}</ul>
          ) : <Vide>Aucun rôle d'application IBKeys (les rôles dans un établissement sont gérés par le produit).</Vide>}
          {peut && (
            <form className="flex flex-wrap items-end gap-2 pt-2 text-sm" onSubmit={(e) => { e.preventDefault(); roleAct.mutate(false); }}>
              <label><span className="label">Application</span><input className="input w-36" required value={app} onChange={(e) => setApp(e.target.value)} placeholder="ibschool" /></label>
              <label><span className="label">Rôle</span><input className="input w-36" required value={role} onChange={(e) => setRole(e.target.value.toUpperCase())} /></label>
              <button className="btn-primary">Attribuer</button>
              <button type="button" className="btn-ghost" onClick={() => roleAct.mutate(true)}>Retirer</button>
              {roleAct.error ? <p role="alert" className="w-full text-danger">{erreur(roleAct.error)}</p> : null}
            </form>
          )}
        </Bloc>}
        {onglet === 'sessions' && <Bloc titre="Sessions ouvertes">
          {c.sessions.length ? <ul className="divide-y divide-regle text-sm">{c.sessions.map((s, i) => <li key={i} className="py-2.5">{s.applications.join(', ') || '—'}<span className="montant block text-ink-soft">depuis {dateHeure(s.debut)} · dernière activité {dateHeure(s.derniere)} · {s.ip}</span></li>)}</ul> : <Vide>Aucune session ouverte.</Vide>}
        </Bloc>}
        {onglet === 'connexions' && <Bloc titre="Connexions récentes"><Connexions xs={d.data.connexions} /></Bloc>}
      </div>
    </div>
  );
}

interface Membre { id: string; email: string; nom: string | null; role: string; actif: boolean; userId: string | null; compte: { id: string; actif: boolean; doubleAuth: boolean; derniereSession: string | null; lien: string } | null }
interface Acces { abonnement: { id: string; numero: string; etablissement: string; slug: string; statut: string }; produit: { code: string; nom: string; adresse: string | null }; formule: { nom: string; utilisateursMax: number | null }; client: { id: string; nom: string }; roles: { personnel: string[]; externes: string[] }; ibkeysConfigure: boolean; membres: Membre[] }

/** Une entreprise × une application : qui a accès à l'établissement, avec quel rôle, et l'état de son compte IBKeys. */
export function AccesEtablissement() {
  const { id = '' } = useParams();
  const d = useQuery({ queryKey: ['cs-acces', id], queryFn: () => api<Acces>(`/cs/identites/abonnements/${id}`) });
  const [f, setF] = useState({ email: '', nom: '', role: '' });
  const [onglet, choisir] = useOnglet('membres');
  const [demo, setDemo] = useState<'' | 'confirmer' | 'envoi'>('');
  const [demoMsg, setDemoMsg] = useState<string | null>(null);
  const semer = async () => {
    setDemo('envoi'); setDemoMsg(null);
    try {
      const r = await api<{ crees: Record<string, number> }>(`/cs/abonnements/${id}/demonstration`, { method: 'POST', body: '{}' });
      const n = Object.values(r.crees).reduce((a, b) => a + b, 0);
      setDemoMsg(`${n} fiches de démonstration créées dans l’établissement.`);
    } catch (e) { setDemoMsg(erreur(e)); } finally { setDemo(''); }
  };
  const inviter = useAction([['cs-acces', id]], () => [`/cs/identites/abonnements/${id}/membres`, { email: f.email, nom: f.nom || null, role: f.role }]);
  if (d.error) return <p role="alert" className="text-danger">{erreur(d.error)}</p>;
  if (!d.data) return <p className="text-ink-soft">Lecture de l'établissement dans {''}le produit…</p>;
  const x = d.data;
  const personnel = x.membres.filter((m) => m.actif && !x.roles.externes.includes(m.role)).length;
  return (
    <div>
      <p className="mb-3 text-sm"><Link to={`/clients/${x.client.id}`} className="underline">← {x.client.nom}</Link></p>
      <Entete surtitre={`${x.produit.nom} · ${x.abonnement.numero}`} titre={x.abonnement.etablissement} actions={<>
        <button type="button" className="btn-ghost" onClick={() => setDemo('confirmer')} disabled={demo === 'envoi'}>{demo === 'envoi' ? 'Création…' : 'Données de démonstration'}</button>
        {x.produit.adresse && <a className="btn-ghost" href={x.produit.adresse} target="_blank" rel="noreferrer">Ouvrir {x.produit.nom}</a>}
      </>}>
        {demoMsg && <p role="status" className="mt-2 text-sm">{demoMsg}</p>}
        <p className="mt-2 text-sm text-ink-soft">Formule {x.formule.nom} : <span className="montant">{personnel}</span> utilisateur(s) sur {x.formule.utilisateursMax ?? 'illimité'} · identifiant <span className="montant">{x.abonnement.slug}</span></p>
      </Entete>
      <Onglets courant={onglet} choisir={choisir} onglets={[{ cle: 'membres', label: 'Membres', compte: x.membres.length }, { cle: 'inviter', label: 'Inviter' }, { cle: 'identite', label: 'Identité de l’établissement' }]} />
      {!x.ibkeysConfigure && <div className="mb-6"><NonConfigure /></div>}
      {demo === 'confirmer' && <Confirmation titre="Créer des données de démonstration ?" texte={`Quelques fiches d’exemple (noms, montants, dates) seront ajoutées dans ${x.produit.nom} pour ${x.abonnement.etablissement}. À réserver aux structures de test ou de démonstration : l’opération ne se fait qu’une fois.`} action="Créer les fiches" onAnnuler={() => setDemo('')} onConfirmer={() => void semer()} />}
      {onglet === 'identite' && <ProfilEtablissement abonnementId={id} produit={x.produit.nom} />}
      {onglet === 'membres' && <Bloc titre="Membres de l'établissement">
        <table className="w-full text-sm">
          <thead><tr className="border-b border-navy-950"><th className="colonne py-2 text-left">Personne</th><th className="colonne py-2 text-left">Rôle dans {x.produit.nom}</th><th className="colonne py-2 text-left">Compte IBKeys</th><th className="colonne py-2" /></tr></thead>
          <tbody>{x.membres.map((m) => <LigneMembre key={m.id} m={m} roles={[...x.roles.personnel, ...x.roles.externes]} abonnementId={id} />)}</tbody>
        </table>
      </Bloc>}
      {onglet === 'inviter' && <Bloc titre="Inviter une personne">
        <form className="flex flex-wrap items-end gap-2 text-sm" onSubmit={(e) => { e.preventDefault(); inviter.mutate(undefined, { onSuccess: () => setF({ email: '', nom: '', role: '' }) }); }}>
          <label className="min-w-56 flex-1"><span className="label">E-mail</span><input type="email" required className="input" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
          <label className="min-w-48"><span className="label">Nom</span><input className="input" value={f.nom} onChange={(e) => setF({ ...f, nom: e.target.value })} /></label>
          <label><span className="label">Rôle</span><select required className="input" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}><option value="">Choisir…</option>{x.roles.personnel.map((r) => <option key={r}>{r}</option>)}</select></label>
          <button className="btn-primary" disabled={inviter.isPending}>Inviter</button>
          {inviter.error ? <p role="alert" className="w-full text-danger">{erreur(inviter.error)}</p> : null}
          <p className="w-full text-ink-soft">La personne se connecte avec son compte IBKeys (même e-mail) : elle est rattachée à l'établissement dès sa première connexion.</p>
        </form>
      </Bloc>}
    </div>
  );
}

function LigneMembre({ m, roles, abonnementId }: { m: Membre; roles: string[]; abonnementId: string }) {
  const [role, setRole] = useState(m.role);
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const patch = async (corps: Record<string, unknown>) => {
    setBusy(true); setErr(null);
    try { await api(`/cs/identites/abonnements/${abonnementId}/membres/${m.id}`, { method: 'PATCH', body: JSON.stringify(corps) }); await qc.invalidateQueries({ queryKey: ['cs-acces', abonnementId] }); }
    catch (e) { setErr(erreur(e)); } finally { setBusy(false); }
  };
  return (
    <tr className={`regle align-top ${m.actif ? '' : 'text-ink-soft'}`}>
      <td className="py-2.5"><span className="font-medium">{m.nom ?? m.email}</span><span className="block text-ink-soft">{m.email}{m.actif ? '' : ' · retiré'}</span></td>
      <td className="py-2.5"><select className="input w-40 py-1" value={role} disabled={busy} onChange={(e) => { setRole(e.target.value); void patch({ role: e.target.value }); }}>{roles.map((r) => <option key={r}>{r}</option>)}</select></td>
      <td className="py-2.5">
        {m.compte ? (
          <span className="space-y-0.5">
            <Link to={`/identites/compte/${m.compte.id}`} className="underline">{m.compte.actif ? 'actif' : 'désactivé'}</Link>
            <span className={`block text-xs ${m.compte.doubleAuth ? 'text-teal-600' : 'text-danger'}`}>{m.compte.doubleAuth ? 'double authentification activée' : 'sans double authentification'}</span>
            <span className="block text-xs text-ink-soft">{m.compte.derniereSession ? `vu ${dateHeure(m.compte.derniereSession)}` : 'pas de session ouverte'}</span>
          </span>
        ) : <span className="text-ink-soft">{m.userId ? 'compte introuvable' : 'pas encore connecté'}</span>}
      </td>
      <td className="py-2.5 text-right">{m.actif ? <button className="text-sm text-danger underline" disabled={busy} onClick={() => window.confirm(`Retirer ${m.email} de l'établissement ?`) && patch({ actif: false })}>Retirer</button> : <button className="text-sm underline" disabled={busy} onClick={() => patch({ actif: true })}>Réintégrer</button>}
        {err && <span role="alert" className="block text-xs text-danger">{err}</span>}
      </td>
    </tr>
  );
}
