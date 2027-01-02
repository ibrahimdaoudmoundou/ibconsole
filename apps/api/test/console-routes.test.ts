/**
 * IBTech Console — parcours complet : catalogue public et demandes des vitrines, essai libre-service (structure créée
 * dans le produit), espace client, renouvellement payé par Mobile Money, encaissement manuel, échéances (rappels,
 * grâce, suspension), actions commerciales, communications, vue IBKeys par application et par entreprise, gardes.
 * Base dédiée : <base>_routes. Produits, IBKeys, e-mails et opérateur de paiement sont simulés.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import path from 'node:path';
import pg from 'pg';

process.env.CONSOLE_SECRET_MAITRE = 'secret-maitre-de-test-0123456789abcdef0123'; // gitleaks:allow (secret factice de test)
process.env.JITSI_URL = 'https://meet.ibtech.test';
const base = process.env.DATABASE_URL_TEST;
const url = base?.replace(/\/[^/]+$/, '/ibconsole_routes');

type Appel = { m: string; code: string; slug?: string; corps?: unknown };

describe.skipIf(!base)('IBTech Console — parcours complet', () => {
  let pool: pg.Pool;
  let app: import('express').Express;
  let pg2: pg.Pool;
  const appels: Appel[] = [];
  const envois: { canal: string; destinataires: unknown[]; objet: string; corps?: string; pieces?: { nom: string; contenu: Buffer }[] }[] = [];
  let produitEnPanne = false;
  let statutOperateur: 'EN_ATTENTE' | 'REUSSI' = 'EN_ATTENTE';
  let derniereReference = '';
  const ibkeysActions: string[] = [];
  const users: Record<string, { id: string; email: string; name: string; roles: string[] }> = {
    ibrahim: { id: 'u-ibrahim', email: 'ibrahim@ibtech.click', name: 'Ibrahim', roles: ['ADMIN'] },
    carla: { id: 'u-carla', email: 'carla@ibtech.click', name: 'Carla', roles: [] },
    paul: { id: 'u-paul', email: 'paul@ecole-bonamoussadi.cm', name: 'Paul Ndjock', roles: [] },
    eve: { id: 'u-eve', email: 'eve@autre.cm', name: 'Eve', roles: [] },
  };
  const h = (u: keyof typeof users, org = false) => ({ Authorization: `Bearer ${u}`, ...(org ? { 'X-Organisation': 'ibtech' } : {}) });
  const jour = (n = 0) => new Date(Date.now() + 3600_000 + n * 86_400_000).toISOString().slice(0, 10);
  const ids: Record<string, string> = {};

  beforeAll(async () => {
    const admin = new pg.Pool({ connectionString: base });
    await admin.query('drop database if exists ibconsole_routes').catch(() => {});
    await admin.query('create database ibconsole_routes');
    await admin.end();
    pool = new pg.Pool({ connectionString: url });
    pg2 = pool;
    const { drizzle } = await import('drizzle-orm/node-postgres');
    const { migrate } = await import('drizzle-orm/node-postgres/migrator');
    const schema = await import('../src/db/schema.js');
    const db = drizzle(pool, { schema, casing: 'snake_case' });
    await migrate(db, { migrationsFolder: path.resolve(import.meta.dirname, '../drizzle') });
    const { definirClientProduits, ErreurProduit } = await import('../src/console/produits.js');
    const membres: Record<string, { id: string; userId: string | null; email: string; nom: string | null; role: string; actif: boolean; createdAt: string }[]> = {};
    const profils: Record<string, Record<string, unknown> & { nom?: string; sigle?: string | null }> = {};
    definirClientProduits({
      async creerStructure(p, s) {
        appels.push({ m: 'creer', code: p.code, slug: s.slug, corps: s });
        if (produitEnPanne) throw new ErreurProduit(504, `${p.code} ne répond pas`);
        if (s.slug === 'deja-prise') throw new ErreurProduit(409, 'pris');
        membres[s.slug] = [{ id: '00000000-0000-4000-8000-000000000001', userId: s.responsable.userId ?? null, email: s.responsable.email, nom: s.responsable.nom ?? null, role: 'DIRECTION', actif: true, createdAt: new Date().toISOString() }];
        return { cree: true };
      },
      async majAbonnement(p, slug, a) { appels.push({ m: 'maj', code: p.code, slug, corps: a }); if (produitEnPanne) throw new ErreurProduit(504, 'panne'); },
      async resume() { return { nom: 'x', profil: { nom: profils.x?.nom ?? 'x', sigle: profils.x?.sigle ?? null }, membres: 1, abonnement: { statut: 'ACTIF', fin: jour(), formule: 'PRO', utilisateursMax: 15 } }; },
      async majProfil(p, slug, pr) { appels.push({ m: 'profil', code: p.code, slug, corps: pr }); profils.x = { ...profils.x, ...pr }; return profils.x; },
      async roles() { return { personnel: ['DIRECTION', 'ECONOME', 'SECRETARIAT', 'ENSEIGNANT'], externes: ['PARENT'] }; },
      async membres(_p, slug) { return membres[slug] ?? []; },
      async inviter(_p, slug, m) { const x = { id: `00000000-0000-4000-8000-00000000000${(membres[slug]?.length ?? 0) + 1}`, userId: null, email: m.email, nom: m.nom ?? null, role: m.role, actif: true, createdAt: new Date().toISOString() }; (membres[slug] ??= []).push(x); return x; },
      async modifierMembre(_p, slug, id, m) { const x = membres[slug]!.find((y) => y.id === id)!; Object.assign(x, m); return x; },
    });
    const { definirExpediteur } = await import('../src/console/messages.js');
    definirExpediteur(async (e) => { envois.push({ canal: e.canal, destinataires: e.destinataires, objet: e.objet, corps: e.corps, pieces: e.pieces }); return e.canal === 'EMAIL' ? { envoyes: e.destinataires.filter((d) => d.email).length, echecs: e.destinataires.filter((d) => !d.email).length, liens: [] } : { envoyes: 0, echecs: 0, liens: e.destinataires.map((d) => ({ nom: String(d.nom), lien: `https://wa.me/237${String(d.telephone).replace(/\D/g, '').slice(-9)}` })) }; });
    const { configurerFournisseur } = await import('../src/payments/index.js');
    configurerFournisseur({ nom: 'test', async demander(d) { derniereReference = d.reference; return { referenceExterne: `ext-${d.reference}`, statut: 'EN_ATTENTE' }; }, async statut() { return { statut: statutOperateur, montant: 1_000_000 }; }, signatureValide: () => true });
    const { definirIbkeys } = await import('../src/console/identites.js');
    definirIbkeys({
      async applications() { return [{ id: 'c-school', clientId: 'ibschool', nom: 'IBSchool', type: 'spa', actif: true, adresse: 'https://school.ibtech.click', lien: 'https://ibkeys/x' }, { id: 'c-massa', clientId: 'massa', nom: 'Massa', type: 'spa', actif: true, adresse: null, lien: 'l' }]; },
      async roles() { return ['DIRECTION', 'ECONOME']; },
      async comptesApplication() { return [{ id: 'u-paul', identifiant: 'paul', email: users.paul!.email, nom: 'Paul', actif: true, emailVerifie: false, creeLe: null, lien: 'l', roles: ['DIRECTION'] }]; },
      async compteParEmail(email) { return email === users.paul!.email ? { id: 'u-paul', identifiant: 'paul', email, nom: 'Paul', actif: true, emailVerifie: false, creeLe: null, lien: 'l' } : null; },
      async detail(id) { return { id, identifiant: id, email: null, nom: id, actif: true, emailVerifie: false, creeLe: null, lien: `https://ibkeys/users/${id}`, doubleAuth: id === 'u-paul', cleSecurite: false, actionsRequises: [], sessions: [{ debut: '2026-12-14T08:00:00Z', derniere: '2026-12-14T09:00:00Z', ip: '1.2.3.4', applications: ['ibschool'] }], rolesParApplication: { ibschool: ['DIRECTION'] } }; },
      async attribuerRole(u, a, r, x) { ibkeysActions.push(`${x ? '-' : '+'}${r}@${a}:${u}`); },
      async activer(u, a) { ibkeysActions.push(`${a ? 'activer' : 'desactiver'}:${u}`); },
      async reinitialiserDoubleAuth(u) { ibkeysActions.push(`2fa:${u}`); return 1; },
      async deconnecter(u) { ibkeysActions.push(`logout:${u}`); },
      async motDePasseProvisoire() { return 'Provisoire42'; },
      async creerCompte(c) { ibkeysActions.push(`creer:${c.email}`); return { id: `u-${c.email.split('@')[0]}`, identifiant: c.email, email: c.email, nom: c.prenom ?? c.email, actif: true, emailVerifie: false, creeLe: null, lien: 'l' }; },
      async envoyerDefinitionMotDePasse(u, r) { ibkeysActions.push(`mdp:${u}:${r.clientId}${r.doubleAuth ? ":2fa" : ""}`); },
      async evenements() { return [{ date: '2026-12-14T09:00:00Z', type: 'LOGIN', application: 'ibschool', compte: 'paul', ip: '1.2.3.4', erreur: null }]; },
    });
    const { createApp } = await import('../src/app.js');
    app = createApp({ db: db as never, verify: async (t) => users[t] ?? Promise.reject(new Error('jeton')) }) as never;
  });
  afterAll(async () => { await pool?.end(); });
  beforeEach(() => { produitEnPanne = false; });

  it('publie le catalogue (12 produits : les 11 sectoriels et IBai, 3 formules) et ouvre CORS aux vitrines', async () => {
    const r = await request(app).get('/api/public/catalogue').set('Origin', 'https://hotel.ibtech.click');
    expect(r.status).toBe(200);
    expect(r.headers['access-control-allow-origin']).toBe('https://hotel.ibtech.click');
    expect(r.body).toHaveLength(12);
    const school = (await request(app).get('/api/public/catalogue/ibschool')).body;
    expect(school.formules.map((f: { code: string }) => f.code)).toEqual(['ESSENTIEL', 'PRO', 'ENTREPRISE']);
    expect(school).toMatchObject({ licence: 1_500_000, essaiJours: 30 });
    expect((await request(app).get('/api/public/catalogue').set('Origin', 'https://pirate.example')).headers['access-control-allow-origin']).toBeUndefined();
  });

  it('enregistre les demandes des vitrines (et ignore les robots)', async () => {
    const r = await request(app).post('/api/public/demandes').send({ type: 'LICENCE', produit: 'ibhotel', nom: 'Marie Ekane', organisation: 'Hôtel La Falaise', telephone: '699 11 22 33', message: 'Installation sur notre serveur' });
    expect(r.status, JSON.stringify(r.body)).toBe(201);
    expect(r.body.numero).toMatch(/^DEM-\d{4}-00001$/);
    expect((await request(app).post('/api/public/demandes').send({ type: 'DEMO', nom: 'Robot', telephone: '600000000', site: 'spam' })).status).toBe(400);
  });

  it('reçoit les demandes d’essai sans rien créer, puis l’équipe IBTech valide ou refuse', async () => {
    const corps = { produit: 'ibschool', formule: 'PRO', etablissement: 'Collège Bonamoussadi', slug: 'college-bonamoussadi', typeStructure: 'ECOLE', ville: 'Douala', nom: 'Paul Ndjock', email: users.paul!.email, telephone: '677 88 99 00', conditions: true };
    // Adresse : contrôle public (format, noms réservés, déjà prise)
    expect((await request(app).get('/api/public/essais/adresse?produit=ibschool&slug=admin')).body.libre).toBe(false);
    expect((await request(app).get('/api/public/essais/adresse?produit=ibschool&slug=college-bonamoussadi')).body).toMatchObject({ libre: true, adresse: 'https://college-bonamoussadi.school.ibtech.click' });
    expect((await request(app).post('/api/public/essais').send({ ...corps, site: 'spam' })).status).toBe(400);
    expect((await request(app).post('/api/public/essais').send({ ...corps, conditions: false })).status).toBe(400);
    expect((await request(app).post('/api/public/essais').send({ ...corps, slug: 'ibkeys' })).status).toBe(409);
    const r = await request(app).post('/api/public/essais').send(corps);
    expect(r.status, JSON.stringify(r.body)).toBe(201);
    expect(r.body).toMatchObject({ numero: expect.stringMatching(/^ESS-\d{4}-00001$/), adresse: 'https://college-bonamoussadi.school.ibtech.click' });
    expect((await request(app).post('/api/public/essais').send({ ...corps, email: 'autre@x.cm' })).status).toBe(409); // adresse mise de côté
    expect((await request(app).post('/api/public/essais').send({ ...corps, slug: 'college-bis' })).status).toBe(409); // une demande en attente par e-mail
    expect(appels.filter((x) => x.m === 'creer')).toHaveLength(0); // rien n'est créé avant validation
    expect(envois.some((e) => e.objet.startsWith('Essai à valider'))).toBe(true);
    expect(envois.some((e) => e.objet.includes('bien reçue'))).toBe(true);

    // Seule l'équipe commerciale d'IBTech voit et traite les demandes
    expect((await request(app).get('/api/cs/essais').set(h('paul'))).status).toBeGreaterThanOrEqual(400);
    expect((await request(app).get('/api/cs/essais').set(h('paul', true))).status).toBeGreaterThanOrEqual(403);
    const liste = (await request(app).get('/api/cs/essais?statut=EN_ATTENTE').set(h('ibrahim', true))).body;
    expect(liste).toHaveLength(1);
    const id = liste[0].id;

    // Produit en panne : la demande revient en attente avec l'erreur, on peut réessayer
    produitEnPanne = true;
    expect((await request(app).post(`/api/cs/essais/${id}/valider`).set(h('ibrahim', true))).status).toBe(502);
    produitEnPanne = false;
    expect((await request(app).get('/api/cs/essais?statut=EN_ATTENTE').set(h('ibrahim', true))).body[0].erreur).toBeTruthy();

    const v = await request(app).post(`/api/cs/essais/${id}/valider`).set(h('ibrahim', true));
    expect(v.status, JSON.stringify(v.body)).toBe(200);
    expect(v.body).toMatchObject({ statut: 'VALIDEE', adresse: 'https://college-bonamoussadi.school.ibtech.click', nouveauCompte: false });
    const creer = appels.filter((x) => x.m === 'creer').at(-1)!;
    expect(creer.corps).toMatchObject({ slug: 'college-bonamoussadi', responsable: { userId: 'u-paul', email: users.paul!.email }, abonnement: { statut: 'ESSAI', formule: 'PRO', utilisateursMax: 15 } });
    expect(ibkeysActions).toContain('mdp:u-paul:ibschool:2fa'); // e-mail non vérifié : lien pour définir le mot de passe
    expect(envois.some((e) => e.objet === 'Votre essai d’IBSchool est validé')).toBe(true);
    expect((await request(app).post(`/api/cs/essais/${id}/valider`).set(h('ibrahim', true))).status).toBe(409); // une seule fois
    ids.ab = v.body.abonnementId;
    ids.client = v.body.clientId;

    // Nouvelle personne : compte IBKeys créé par la console
    const r2 = await request(app).post('/api/public/essais').send({ ...corps, etablissement: 'Clinique du Lac', produit: 'ibsante', slug: 'clinique-du-lac', nom: 'Awa Sali', email: 'awa@clinique-lac.cm' });
    expect(r2.status, JSON.stringify(r2.body)).toBe(201);
    const id2 = (await request(app).get('/api/cs/essais?statut=EN_ATTENTE').set(h('ibrahim', true))).body[0].id;
    const v2 = await request(app).post(`/api/cs/essais/${id2}/valider`).set(h('ibrahim', true));
    expect(v2.status, JSON.stringify(v2.body)).toBe(200);
    expect(v2.body.nouveauCompte).toBe(true);
    expect(ibkeysActions).toEqual(expect.arrayContaining(['creer:awa@clinique-lac.cm', 'mdp:u-awa:ibsante:2fa']));
    expect(envois.find((e) => e.objet === 'Votre essai d’IBSanté est validé')?.corps).toContain('https://clinique-du-lac.sante.ibtech.click/gestion');
    expect(envois.find((e) => e.objet === 'Votre essai d’IBSanté est validé')?.corps).toContain('https://ibauth.ibtech.click');

    // Refus motivé : la personne est prévenue, l'adresse redevient libre
    const r3 = await request(app).post('/api/public/essais').send({ ...corps, etablissement: 'Faux', slug: 'faux-college', nom: 'Robot Humain', email: 'robot@x.cm' });
    const id3 = (await request(app).get('/api/cs/essais?statut=EN_ATTENTE').set(h('ibrahim', true))).body[0].id;
    expect(r3.status).toBe(201);
    expect((await request(app).post(`/api/cs/essais/${id3}/refuser`).set(h('ibrahim', true)).send({ motif: 'Informations incomplètes' })).status).toBe(200);
    expect((await request(app).get('/api/public/essais/adresse?produit=ibschool&slug=faux-college')).body.libre).toBe(true);
    expect(envois.some((e) => e.objet.startsWith('Votre demande d’essai') || e.objet.startsWith("Votre demande d'essai"))).toBe(true);

    // Depuis l'espace client connecté : même circuit (demande, pas de création directe)
    const avant = appels.filter((x) => x.m === 'creer').length;
    const r4 = await request(app).post('/api/compte/essai').set(h('eve')).send({ produit: 'ibhotel', formule: 'PRO', etablissement: 'Hôtel Eve', slug: 'hotel-eve', telephone: '699 00 11 22' });
    expect(r4.status, JSON.stringify(r4.body)).toBe(201);
    expect(r4.body.numero).toMatch(/^ESS-/);
    expect(appels.filter((x) => x.m === 'creer').length).toBe(avant);
  });

  it('donne à chaque client son espace, et rien de plus', async () => {
    const moi = (await request(app).get('/api/compte').set(h('paul'))).body;
    expect(moi.clients).toHaveLength(1);
    expect(moi.abonnements[0]).toMatchObject({ produit: 'IBSchool', formule: 'Pro', statut: 'ESSAI' });
    expect(moi.catalogue).toHaveLength(12);
    expect((await request(app).get('/api/compte').set(h('eve'))).body.abonnements).toHaveLength(0);
    expect((await request(app).post(`/api/compte/abonnements/${ids.ab}/renouveler`).set(h('eve')).send({ cycle: 'MENSUEL' })).status).toBe(404);
  });

  it('renouvelle à l’année par Mobile Money : période prolongée, produit à jour, message envoyé', async () => {
    const f = await request(app).post(`/api/compte/abonnements/${ids.ab}/renouveler`).set(h('paul')).send({ cycle: 'ANNUEL' });
    expect(f.status, JSON.stringify(f.body)).toBe(201);
    expect(f.body).toMatchObject({ montant: 350_000, periodeMois: 12, statut: 'EMISE' });
    // Changement de formule par son code : la facture ouverte est réutilisée et recalculée
    const essentiel = await request(app).post(`/api/compte/abonnements/${ids.ab}/renouveler`).set(h('paul')).send({ cycle: 'ANNUEL', formule: 'ESSENTIEL' });
    expect(essentiel.body).toMatchObject({ id: f.body.id, montant: 150_000 });
    expect((await request(app).post(`/api/compte/abonnements/${ids.ab}/renouveler`).set(h('paul')).send({ cycle: 'ANNUEL', formule: 'ILLIMITE' })).status).toBe(400);
    const encore = await request(app).post(`/api/compte/abonnements/${ids.ab}/renouveler`).set(h('paul')).send({ cycle: 'ANNUEL', formule: 'PRO' });
    expect(encore.body).toMatchObject({ id: f.body.id, montant: 350_000 }); // une seule facture ouverte
    ids.facture = f.body.id;
    expect((await request(app).post(`/api/compte/factures/${f.body.id}/payer`).set(h('paul')).send({ methode: 'MTN_MOMO', telephone: '0123' })).status).toBe(400);
    const p = await request(app).post(`/api/compte/factures/${f.body.id}/payer`).set(h('paul')).send({ methode: 'MTN_MOMO', telephone: '677 88 99 00' });
    expect(p.status, JSON.stringify(p.body)).toBe(201);
    expect((await request(app).get(`/api/compte/paiements/${p.body.paiementId}`).set(h('paul'))).body.statut).toBe('EN_ATTENTE');
    statutOperateur = 'REUSSI';
    // Notification IBPaid (format data.object) : traitée comme les autres notifications de paiement
    const notif = await request(app).post('/api/public/paiements/ibpaid').send({ id: 'evt_1', object: 'event', type: 'payment.succeeded', data: { object: { id: 'pay_x', status: 'succeeded', amount: 350_000, reference: derniereReference, metadata: { reference: derniereReference } } } });
    expect(notif.status, JSON.stringify(notif.body)).toBe(200);
    expect(notif.body).toMatchObject({ ok: true, statut: 'REUSSI' });
    expect((await request(app).get(`/api/compte/paiements/${p.body.paiementId}`).set(h('paul'))).body.statut).toBe('REUSSI');
    expect((await request(app).get(`/api/compte/paiements/${p.body.paiementId}`).set(h('paul'))).body.statut).toBe('REUSSI'); // idempotent
    const moi = (await request(app).get('/api/compte').set(h('paul'))).body;
    const finEssai = jour(30);
    const [a, m, j] = finEssai.split('-').map(Number) as [number, number, number];
    expect(moi.abonnements[0]).toMatchObject({ statut: 'ACTIF', fin: `${a + 1}-${String(m).padStart(2, '0')}-${String(j).padStart(2, '0')}` });
    expect(moi.factures[0]).toMatchObject({ statut: 'PAYEE' });
    expect(appels.filter((x) => x.m === 'maj').at(-1)!.corps).toMatchObject({ statut: 'ACTIF' });
    const pdf = await request(app).get(`/api/compte/factures/${f.body.id}/pdf`).set(h('paul')).buffer(true).parse((res, cb) => { const b: Buffer[] = []; res.on('data', (c: Buffer) => b.push(c)); res.on('end', () => cb(null, Buffer.concat(b))); });
    expect((pdf.body as Buffer).subarray(0, 4).toString()).toBe('%PDF');
    const recu = envois.find((e) => e.objet.startsWith('Paiement reçu'))!;
    expect(recu.objet).toContain('facture FAC-');
    expect(recu.corps).toContain('Montant payé : 350 000 FCFA');
    expect(recu.corps).toContain('Mode de paiement : MTN Mobile Money');
    expect(recu.pieces?.[0]?.nom).toMatch(/^FAC-.*\.pdf$/);
    expect(recu.pieces?.[0]?.contenu.subarray(0, 4).toString()).toBe('%PDF');
  });

  it('donne au personnel IBTech le tableau de bord et les actions commerciales', async () => {
    await request(app).post('/api/equipe').set(h('ibrahim', true)).send({ email: users.carla!.email, role: 'COMPTABLE' }).expect(201);
    await request(app).get('/api/me').set(h('carla'));
    const t = (await request(app).get('/api/cs/tableau').set(h('ibrahim', true))).body;
    expect(t).toMatchObject({ mrr: 29_167, arr: 350_004, parStatut: { ACTIF: 1, ESSAI: 1 }, clients: 2 }); // + l'essai validé de la Clinique du Lac
    expect(t.produits[0]).toMatchObject({ produit: 'IBSchool', actifs: 1, mrr: 29_167 });
    expect(t.demandes).toHaveLength(1);
    expect((await request(app).post(`/api/cs/abonnements/${ids.ab}/suspendre`).set(h('carla', true)).send({ motif: 'test' })).status).toBe(403);
    const s = await request(app).post(`/api/cs/abonnements/${ids.ab}/suspendre`).set(h('ibrahim', true)).send({ motif: 'Litige en cours' });
    expect(s.body).toMatchObject({ statut: 'SUSPENDU', synchronise: true });
    expect((await request(app).post(`/api/cs/abonnements/${ids.ab}/reactiver`).set(h('ibrahim', true)).send({})).body.statut).toBe('ACTIF');
    const formules = (await request(app).get('/api/e/Formule?pageSize=100').set(h('ibrahim', true))).body.data as { id: string; code: string; produitId: string; nom: string }[];
    const entreprise = formules.find((f) => f.code === 'ENTREPRISE' && f.produitId === (s.body.produitId as string))!;
    expect((await request(app).post(`/api/cs/abonnements/${ids.ab}/formule`).set(h('ibrahim', true)).send({ formuleId: entreprise.id })).body.formuleId).toBe(entreprise.id);
    expect(appels.filter((x) => x.m === 'maj').at(-1)!.corps).toMatchObject({ formule: 'ENTREPRISE', utilisateursMax: null });
    // Facture manuelle (virement) : encaissée par la comptable
    const f2 = await request(app).post(`/api/cs/abonnements/${ids.ab}/facturer`).set(h('carla', true)).send({ cycle: 'MENSUEL' });
    expect(f2.status).toBe(201);
    const e = await request(app).post(`/api/cs/factures/${f2.body.id}/encaisser`).set(h('carla', true)).send({ methode: 'VIREMENT', montant: f2.body.montant, reference: 'VIR-889' });
    expect(e.status, JSON.stringify(e.body)).toBe(201);
    expect(e.body.facture.statut).toBe('PAYEE');
  });

  it('règle l’identité de l’établissement dans le produit (nom, sigle, logo)', async () => {
    const lu = await request(app).get(`/api/cs/abonnements/${ids.ab}/profil`).set(h('ibrahim', true));
    expect(lu.status, JSON.stringify(lu.body)).toBe(200);
    const logo = 'data:image/png;base64,iVBORw0KGgo=';
    expect((await request(app).put(`/api/cs/abonnements/${ids.ab}/profil`).set(h('carla', true)).send({ sigle: 'X' })).status).toBe(403);
    expect((await request(app).put(`/api/cs/abonnements/${ids.ab}/profil`).set(h('ibrahim', true)).send({ logo: 'javascript:alert(1)' })).status).toBe(400);
    const r = await request(app).put(`/api/cs/abonnements/${ids.ab}/profil`).set(h('ibrahim', true)).send({ nom: 'Collège Les Palmiers', sigle: 'CLP', logo, couleur: '#1f6f4a' });
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    expect(appels.at(-1)).toMatchObject({ m: 'profil', code: 'ibschool', corps: { nom: 'Collège Les Palmiers', sigle: 'CLP', logo } });
    expect((await request(app).get(`/api/cs/clients/${ids.client}`).set(h('ibrahim', true))).body.abonnements[0].etablissement).toBe('Collège Les Palmiers');
  });

  it('passe les échéances depuis le planificateur avec la clé de tâche', async () => {
    const { createHmac } = await import('node:crypto');
    const cle = createHmac('sha256', process.env.CONSOLE_SECRET_MAITRE!).update('ibtech-taches:echeances').digest('hex');
    expect((await request(app).post('/api/public/taches/echeances').set('Authorization', 'Bearer mauvaise')).status).toBe(401);
    const r = await request(app).post('/api/public/taches/echeances').set('Authorization', `Bearer ${cle}`);
    expect(r.status, JSON.stringify(r.body)).toBe(200);
  });

  it('reçoit les tickets des applications et y répond depuis la console', async () => {
    const { createHmac } = await import('node:crypto');
    const cle = createHmac('sha256', process.env.CONSOLE_SECRET_MAITRE!).update('ibtech-plateforme:ibschool').digest('hex');
    const p = { Authorization: `Bearer ${cle}`, 'X-Produit': 'ibschool' };
    const corps = { structure: { slug: 'college-bonamoussadi', nom: 'Collège Bonamoussadi' }, auteur: { nom: 'Paul Ndi', email: users.paul!.email }, objet: 'Bulletin du 1er trimestre', description: 'Les moyennes de 6e A ne s’affichent pas', priorite: 'HAUTE' };
    expect((await request(app).post('/api/public/assistance/tickets').set({ ...p, Authorization: 'Bearer faux' }).send(corps)).status).toBe(401);
    expect((await request(app).post('/api/public/assistance/tickets').set({ ...p, 'X-Produit': 'ibhotel' }).send(corps)).status).toBe(401);
    const t = await request(app).post('/api/public/assistance/tickets').set(p).send(corps);
    expect(t.status, JSON.stringify(t.body)).toBe(201);
    // Rattaché à l'entreprise et à l'abonnement grâce à l'identifiant de l'établissement
    const liste = await request(app).get('/api/cs/tickets').set(h('ibrahim', true));
    const vu = liste.body.tickets.find((x: { id: string }) => x.id === t.body.id);
    expect(vu).toMatchObject({ produit: 'IBSchool', produitCode: 'ibschool', etablissement: 'Collège Bonamoussadi', clientId: ids.client, abonnementId: ids.ab, origine: 'APPLICATION', aRepondre: true });
    expect((await request(app).get('/api/cs/notifications').set(h('ibrahim', true))).body.items.some((i: { type: string; id: string }) => i.type === 'ticket' && i.id === t.body.id)).toBe(true);
    // Une autre structure du même produit ne voit pas ce ticket
    expect((await request(app).get(`/api/public/assistance/tickets/${t.body.id}?structure=autre-ecole`).set(p)).status).toBe(404);
    // Réponse + note interne : seule la réponse est visible du client
    expect((await request(app).post(`/api/cs/tickets/${t.body.id}/messages`).set(h('carla', true)).send({ texte: 'x' })).status).toBe(403);
    await request(app).post(`/api/cs/tickets/${t.body.id}/messages`).set(h('ibrahim', true)).send({ texte: 'Vérifier les coefficients', interne: true }).expect(201);
    const rep = await request(app).post(`/api/cs/tickets/${t.body.id}/messages`).set(h('ibrahim', true)).send({ texte: 'Les coefficients de 6e A étaient à zéro : corrigé.' });
    expect(rep.body.statut).toBe('ATTENTE_CLIENT');
    expect(envois.at(-1)).toMatchObject({ canal: 'EMAIL', destinataires: [{ email: users.paul!.email }] });
    const fil = await request(app).get(`/api/public/assistance/tickets/${t.body.id}?structure=college-bonamoussadi`).set(p);
    expect(fil.body.messages.map((m: { texte: string }) => m.texte)).toEqual(['Les moyennes de 6e A ne s’affichent pas', 'Les coefficients de 6e A étaient à zéro : corrigé.']);
    expect(fil.body).toMatchObject({ statut: 'ATTENTE_CLIENT', enAttenteDeVous: true });
    expect((await request(app).get(`/api/cs/tickets/${t.body.id}`).set(h('ibrahim', true))).body.messages).toHaveLength(3);
    // Le client relance depuis son application, puis la console clôt
    await request(app).post(`/api/public/assistance/tickets/${t.body.id}/messages`).set(p).send({ structure: { slug: 'college-bonamoussadi' }, auteur: { nom: 'Paul Ndi' }, texte: 'Merci, c’est bon.' }).expect(201);
    expect((await request(app).get(`/api/cs/tickets/${t.body.id}`).set(h('ibrahim', true))).body).toMatchObject({ statut: 'EN_COURS', aRepondre: true });
    expect((await request(app).patch(`/api/cs/tickets/${t.body.id}`).set(h('ibrahim', true)).send({ statut: 'FERME' })).body).toMatchObject({ statut: 'FERME', aRepondre: false });
    expect((await request(app).post(`/api/public/assistance/tickets/${t.body.id}/messages`).set(p).send({ structure: { slug: 'college-bonamoussadi' }, auteur: {}, texte: 'encore' })).status).toBe(409);
  });

  it('propose un appel ou une assistance à distance depuis le ticket', async () => {
    const { createHmac } = await import('node:crypto');
    const cle = createHmac('sha256', process.env.CONSOLE_SECRET_MAITRE!).update('ibtech-plateforme:ibhotel').digest('hex');
    const p = { Authorization: `Bearer ${cle}`, 'X-Produit': 'ibhotel' };
    const t = await request(app).post('/api/public/assistance/tickets').set(p).send({ structure: { slug: 'hotel-akwa', nom: 'Hôtel Akwa' }, auteur: { nom: 'Linda Owona', email: 'linda@hotel-akwa.test' }, objet: 'Planning des chambres', description: 'Le planning ne s’affiche plus depuis ce matin' });
    expect(t.status).toBe(201);
    expect((await request(app).get('/api/cs/assistance/outils').set(h('ibrahim', true))).body).toEqual({ appel: true, priseEnMain: false });
    expect((await request(app).post(`/api/cs/tickets/${t.body.id}/appel`).set(h('carla', true))).status).toBe(403);
    const a = await request(app).post(`/api/cs/tickets/${t.body.id}/appel`).set(h('ibrahim', true));
    expect(a.status, JSON.stringify(a.body)).toBe(201);
    expect(a.body.lien).toMatch(/^https:\/\/meet\.ibtech\.test\/IBTech-TIC\d+-[0-9a-f]{12}$/);
    expect(envois.at(-1)).toMatchObject({ canal: 'EMAIL', destinataires: [{ email: 'linda@hotel-akwa.test' }] });
    // Sans MeshCentral configuré : refus explicite
    expect((await request(app).post(`/api/cs/tickets/${t.body.id}/prise-en-main`).set(h('ibrahim', true))).status).toBe(503);
    const fil = await request(app).get(`/api/public/assistance/tickets/${t.body.id}?structure=hotel-akwa`).set(p);
    expect(fil.body.messages.at(-1)).toMatchObject({ deIbtech: true, genre: 'APPEL', lien: a.body.lien });
    expect(fil.body).toMatchObject({ statut: 'ATTENTE_CLIENT', enAttenteDeVous: true });
  });

  it('publie la base de connaissances aux applications, avec recherche', async () => {
    const { createHmac } = await import('node:crypto');
    const cle = createHmac('sha256', process.env.CONSOLE_SECRET_MAITRE!).update('ibtech-plateforme:ibschool').digest('hex');
    const p = { Authorization: `Bearer ${cle}`, 'X-Produit': 'ibschool' };
    const tous = await request(app).get('/api/public/assistance/articles?structure=college-bonamoussadi').set(p);
    expect(tous.status, JSON.stringify(tous.body)).toBe(200);
    expect(tous.body.length).toBeGreaterThanOrEqual(8);
    const r = await request(app).get('/api/public/assistance/articles?structure=college-bonamoussadi&q=' + encodeURIComponent('changer le logo')).set(p);
    expect(r.body[0].titre).toMatch(/logo/i);
    const a = await request(app).get(`/api/public/assistance/articles/${r.body[0].id}?structure=college-bonamoussadi`).set(p);
    expect(a.body.contenu).toContain('Ma structure');
    // Un article d'un autre produit ou non publié reste invisible
    const produits = (await request(app).get('/api/e/Produit?pageSize=50').set(h('ibrahim', true))).body.data as { id: string; code: string }[];
    const hotel = produits.find((x) => x.code === 'ibhotel')!;
    const prive = await request(app).post('/api/e/Article').set(h('ibrahim', true)).send({ titre: 'Planning des chambres hors ligne', produitId: hotel.id, categorie: 'DEPANNAGE', contenu: 'Spécifique hôtel', publie: true });
    expect(prive.status, JSON.stringify(prive.body)).toBe(201);
    const brouillon = await request(app).post('/api/e/Article').set(h('ibrahim', true)).send({ titre: 'Planning brouillon', categorie: 'DEPANNAGE', contenu: 'Pas encore relu', publie: false });
    expect((await request(app).get(`/api/public/assistance/articles/${prive.body.id}?structure=college-bonamoussadi`).set(p)).status).toBe(404);
    expect((await request(app).get(`/api/public/assistance/articles/${brouillon.body.id}?structure=college-bonamoussadi`).set(p)).status).toBe(404);
    expect((await request(app).get('/api/public/assistance/articles?structure=college-bonamoussadi&q=planning').set(p)).body).toHaveLength(0);
  });

  it('passe les échéances : rappel, grâce, puis lecture seule', async () => {
    await pg2.query('update abonnement set fin = $1 where id = $2', [jour(7), ids.ab]);
    let b = (await request(app).post('/api/cs/echeances').set(h('ibrahim', true))).body;
    expect(b.rappels).toBe(1);
    b = (await request(app).post('/api/cs/echeances').set(h('ibrahim', true))).body;
    expect(b.rappels).toBe(0); // une seule fois
    await pg2.query('update abonnement set fin = $1 where id = $2', [jour(-3), ids.ab]);
    expect((await request(app).post('/api/cs/echeances').set(h('ibrahim', true))).body.changes).toBe(1);
    expect(appels.filter((x) => x.m === 'maj').at(-1)!.corps).toMatchObject({ statut: 'EN_RETARD' });
    await pg2.query('update abonnement set fin = $1 where id = $2', [jour(-8), ids.ab]);
    await request(app).post('/api/cs/echeances').set(h('ibrahim', true)).expect(200);
    expect(appels.filter((x) => x.m === 'maj').at(-1)!.corps).toMatchObject({ statut: 'SUSPENDU' });
    expect(envois.some((x) => x.objet.includes('lecture seule'))).toBe(true);
    const p = await request(app).post(`/api/cs/abonnements/${ids.ab}/prolonger`).set(h('ibrahim', true)).send({ jours: 15, motif: 'Geste commercial' });
    expect(p.body).toMatchObject({ statut: 'ACTIF', fin: jour(15) });
  });

  it('envoie les communications ciblées', async () => {
    const m = await request(app).post('/api/e/Communication').set(h('ibrahim', true)).send({ objet: 'Nouveautés IBSchool', canal: 'EMAIL', cible: 'PRODUIT', produitId: (await request(app).get(`/api/cs/clients/${ids.client}`).set(h('ibrahim', true))).body.abonnements[0].produitId, corps: 'Les bulletins arrivent.', automatique: 'NON', statut: 'ENVOYE' });
    expect(m.status, JSON.stringify(m.body)).toBe(201);
    expect(m.body.statut).toBe('BROUILLON');
    const r = await request(app).post(`/api/cs/communications/${m.body.id}/envoyer`).set(h('ibrahim', true));
    expect(r.body).toMatchObject({ statut: 'ENVOYE', envoyes: 1, total: 1 });
    expect((await request(app).post(`/api/cs/communications/${m.body.id}/envoyer`).set(h('ibrahim', true))).status).toBe(409);
    const w = await request(app).post('/api/e/Communication').set(h('ibrahim', true)).send({ objet: 'Rappel', canal: 'WHATSAPP', cible: 'TOUS', corps: 'Bonjour', automatique: 'NON', statut: 'BROUILLON' });
    const rw = await request(app).post(`/api/cs/communications/${w.body.id}/envoyer`).set(h('ibrahim', true));
    expect(rw.body.liens[0].lien).toMatch(/^https:\/\/wa\.me\/2376/);
    const fiche = (await request(app).get(`/api/cs/clients/${ids.client}`).set(h('ibrahim', true))).body;
    expect(fiche.communications.length).toBeGreaterThanOrEqual(4); // bienvenue, paiement ×2, rappel, suspension…
  });

  it('montre et pilote IBKeys par application et par entreprise', async () => {
    const apps = (await request(app).get('/api/cs/identites/applications').set(h('ibrahim', true))).body;
    expect(apps.find((a: { clientId: string }) => a.clientId === 'ibschool').produit).toMatchObject({ nom: 'IBSchool', abonnements: 1 });
    // Massa est désormais une application connectée du catalogue : rattachée à son produit
    expect(apps.find((a: { clientId: string }) => a.clientId === 'massa').produit?.code).toBe('massa');
    const detail = (await request(app).get('/api/cs/identites/applications/ibschool').set(h('ibrahim', true))).body;
    expect(detail.comptes[0]).toMatchObject({ identifiant: 'paul', roles: ['DIRECTION'] });
    const vue = (await request(app).get(`/api/cs/identites/abonnements/${ids.ab}`).set(h('ibrahim', true))).body;
    expect(vue.membres[0]).toMatchObject({ email: users.paul!.email, role: 'DIRECTION', compte: { doubleAuth: true, rolesApplication: ['DIRECTION'] } });
    expect(vue.roles.personnel).toContain('ECONOME');
    await request(app).post(`/api/cs/identites/abonnements/${ids.ab}/membres`).set(h('ibrahim', true)).send({ email: 'econome@college.cm', role: 'ECONOME' }).expect(201);
    expect((await request(app).post('/api/cs/identites/comptes/00000000-0000-4000-8000-0000000000aa/reinitialiser-2fa').set(h('carla', true))).status).toBe(403);
    const mdp = await request(app).post('/api/cs/identites/comptes/00000000-0000-4000-8000-0000000000aa/mot-de-passe').set(h('ibrahim', true));
    expect(mdp.body.motDePasse).toBe('Provisoire42');
    await request(app).post('/api/cs/identites/comptes/00000000-0000-4000-8000-0000000000aa/roles').set(h('ibrahim', true)).send({ application: 'ibschool', role: 'ECONOME' }).expect(200);
    expect(ibkeysActions.filter((a) => !/^(creer|mdp):/.test(a))).toEqual(['+ECONOME@ibschool:00000000-0000-4000-8000-0000000000aa']);
    const t = await request(app).post(`/api/cs/clients/${ids.client}/titulaire`).set(h('ibrahim', true)).send({ email: users.paul!.email });
    expect(t.body).toMatchObject({ ok: true, compte: 'paul' });
  });

  it('protège le cycle de vie par les gardes', async () => {
    const ab = (await request(app).get(`/api/e/Abonnement/${ids.ab}`).set(h('ibrahim', true))).body;
    expect((await request(app).patch(`/api/e/Abonnement/${ids.ab}`).set(h('ibrahim', true)).send({ statut: 'ACTIF', fin: '2099-01-01' })).status).toBe(409);
    expect((await request(app).patch(`/api/e/Abonnement/${ids.ab}`).set(h('ibrahim', true)).send({ etablissement: `${ab.etablissement} (Douala)` })).status).toBe(200);
    expect((await request(app).post('/api/e/Client').set(h('ibrahim', true)).send({ nom: 'Pirate', proprietaireId: 'u-eve' })).status).toBe(400);
    expect((await request(app).patch(`/api/e/Facture/${ids.facture}`).set(h('ibrahim', true)).send({ statut: 'ANNULEE' })).status).toBe(409);
    expect((await request(app).delete(`/api/e/Abonnement/${ids.ab}`).set(h('ibrahim', true))).status).toBe(409);
  });
  it('rattache une structure existante sans la recréer', async () => {
    const formules = (await request(app).get('/api/e/Formule?pageSize=100').set(h('ibrahim', true))).body.data as { id: string; code: string; produitId: string }[];
    const ibschool = ((await request(app).get('/api/e/Produit?pageSize=100').set(h('ibrahim', true))).body.data as { id: string; code: string }[]).find((p) => p.code === 'ibschool')!;
    const entreprise = formules.find((f) => f.code === 'ENTREPRISE' && f.produitId === ibschool.id)!;
    // Rattacher une structure qui existe déjà dans le produit : pas de création, l'abonnement est poussé
    const avant = appels.filter((x) => x.m === 'creer').length;
    const demo = await request(app).post('/api/e/Client').set(h('ibrahim', true)).send({ nom: 'IBTech (démonstration)', type: 'AUTRE' });
    expect(demo.status, JSON.stringify(demo.body)).toBe(201);
    const rat = await request(app).post('/api/cs/abonnements').set(h('ibrahim', true)).send({ clientId: demo.body.id, formuleId: entreprise.id, etablissement: 'Démo IBTech', slug: 'demo-ibtech', statut: 'ACTIF', cycle: 'ANNUEL', mois: 12, existante: true });
    expect(rat.status, JSON.stringify(rat.body)).toBe(201);
    expect(appels.filter((x) => x.m === 'creer').length).toBe(avant);
    expect(appels.at(-1)).toMatchObject({ m: 'maj', slug: 'demo-ibtech', corps: { statut: 'ACTIF', formule: 'ENTREPRISE' } });
    expect((await request(app).post('/api/cs/abonnements').set(h('ibrahim', true)).send({ clientId: demo.body.id, formuleId: entreprise.id, etablissement: 'X', slug: 'autre-x' })).status).toBe(400);
  });
  it('tient l’abonnement des applications connectées et le leur transmet', async () => {
    await request(app).get('/api/public/catalogue').expect(200);
    const prods = (await request(app).get('/api/e/Produit?pageSize=100').set(h('ibrahim', true))).body.data as { id: string; code: string; statut: string; apiUrl: string | null }[];
    const trans = prods.find((p) => p.code === 'ibtrans')!;
    expect(trans).toMatchObject({ statut: 'PRIVE', apiUrl: null });
    expect(prods.filter((p) => p.statut === 'PRIVE')).toHaveLength(10);
    expect(prods.find((p) => p.code === 'ibagri')?.apiUrl).toBe('https://agri-demo-rr4c.onrender.com'); // protocole complet, comme les 11 produits
    expect(((await request(app).get('/api/public/catalogue')).body as { code: string }[]).some((p) => p.code === 'ibtrans')).toBe(false);
    // Clé de liaison : Direction seulement, journalisée, identique à celle attendue par l'assistance
    expect((await request(app).get(`/api/cs/produits/${trans.id}/liaison`).set(h('carla', true))).status).toBe(403);
    const liaison = await request(app).get(`/api/cs/produits/${trans.id}/liaison`).set(h('ibrahim', true)).expect(200);
    expect(liaison.headers['cache-control']).toBe('no-store');
    expect(liaison.body.variables).toMatchObject({ CONSOLE_PRODUIT: 'ibtrans', CONSOLE_URL: expect.any(String) });
    expect(liaison.body.variables.CONSOLE_CLE).toMatch(/^[0-9a-f]{64}$/);
    const etatInconnu = await request(app).get('/api/public/connecteur/etat?structure=inconnue').set({ Authorization: `Bearer ${liaison.body.variables.CONSOLE_CLE}`, 'X-Produit': 'ibtrans' });
    expect(etatInconnu.status).toBe(200);
    expect((await request(app).get('/api/public/connecteur/etat?structure=inconnue').set({ Authorization: 'Bearer mauvaise', 'X-Produit': 'ibtrans' })).status).toBe(401);
    const formules = (await request(app).get('/api/e/Formule?pageSize=200').set(h('ibrahim', true))).body.data as { id: string; code: string; produitId: string }[];
    const pro = formules.find((f) => f.produitId === trans.id && f.code === 'PRO')!;
    const client = await request(app).post('/api/e/Client').set(h('ibrahim', true)).send({ nom: 'Agence Test Voyages', type: 'AUTRE' });
    const avant = appels.length;
    const ab = await request(app).post('/api/cs/abonnements').set(h('ibrahim', true)).send({ clientId: client.body.id, formuleId: pro.id, etablissement: 'Agence Test Voyages', slug: 'agence-test', statut: 'ESSAI', cycle: 'MENSUEL', mois: 1, responsable: { email: 'resp@agence.cm', nom: 'Responsable' } });
    expect(ab.status, JSON.stringify(ab.body)).toBe(201);
    expect(appels.length).toBe(avant); // rien n'est créé dans l'application connectée
    const { createHmac } = await import('node:crypto');
    const cle = createHmac('sha256', process.env.CONSOLE_SECRET_MAITRE!).update('ibtech-plateforme:ibtrans').digest('hex');
    const p = { Authorization: `Bearer ${cle}`, 'X-Produit': 'ibtrans' };
    const etat = await request(app).get('/api/public/connecteur/etat?structure=agence-test').set(p);
    expect(etat.status, JSON.stringify(etat.body)).toBe(200);
    expect(etat.body).toMatchObject({ connu: true, statut: 'ESSAI', bloque: false, formule: 'Pro' });
    expect(etat.body.alerte).toContain('Essai gratuit');
    expect((await request(app).get('/api/public/connecteur/etat?structure=inconnue').set(p)).body).toMatchObject({ connu: false, bloque: false });
    expect((await request(app).get('/api/public/connecteur/etat?structure=agence-test').set({ ...p, 'X-Produit': 'pressing' })).status).toBe(401);
    // Suspendu : l'application passe en lecture seule
    await pool.query("update abonnement set statut = 'ACTIF', fin = '2020-01-01' where id = $1", [ab.body.id]);
    expect((await request(app).get('/api/public/connecteur/etat?structure=agence-test').set(p)).body).toMatchObject({ statut: 'SUSPENDU', bloque: true });
    // Pas d'essai en ligne pour une application privée
    expect((await request(app).post('/api/public/essais').send({ produit: 'ibtrans', formule: 'PRO', etablissement: 'X', slug: 'x-voyages', typeStructure: 'Agence', ville: 'Douala', nom: 'X', email: 'x@x.cm', telephone: '+237690000000', conditions: true })).status).not.toBe(201);
  });
});
