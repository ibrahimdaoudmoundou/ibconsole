import { describe, expect, it } from 'vitest';
import { adminIbkeys, motDePasseProvisoire } from '../src/auth/ibkeys-admin.js';

const ISSUER = 'https://ibkeys.test/realms/ibkeys';

function fauxIbkeys(existants: Record<string, string> = {}) {
  const appels: Array<{ url: string; method: string; body?: unknown }> = [];
  const fetchImpl = (async (url: string, init: RequestInit = {}) => {
    const body = typeof init.body === 'string' ? JSON.parse(init.body) : init.body;
    appels.push({ url, method: init.method ?? 'GET', body });
    if (url.endsWith('/token')) return new Response(JSON.stringify({ access_token: 'jeton', expires_in: 300 }));
    if (url.endsWith('/admin/realms/ibkeys/users') && init.method === 'POST') {
      const u = (body as { username: string }).username;
      if (existants[u]) return new Response('', { status: 409 });
      return new Response('', { status: 201, headers: { Location: `${ISSUER.replace('/realms/', '/admin/realms/')}/users/nouvel-id` } });
    }
    if (url.includes('/users?username=')) {
      const u = decodeURIComponent(url.split('username=')[1]!.split('&')[0]!);
      return new Response(JSON.stringify(existants[u] ? [{ id: existants[u], username: u }] : []));
    }
    if (url.includes('/reset-password')) return new Response(null, { status: 204 });
    return new Response('', { status: 404 });
  }) as typeof fetch;
  return { appels, admin: adminIbkeys({ issuer: ISSUER, clientId: 'demo-gestion', secret: 's', groupe: 'demo', fetchImpl }) };
}

describe('comptes IBKeys de l’espace externe', () => {
  it('mot de passe provisoire lisible', () => {
    const m = motDePasseProvisoire();
    expect(m).toHaveLength(10);
    expect(m).not.toMatch(/[0O1lI]/);
  });

  it('création : groupe du produit, mot de passe provisoire à changer', async () => {
    const { admin, appels } = fauxIbkeys();
    const c = await admin.creerOuTrouver({ identifiant: '237699887766', prenom: 'Moussa', nom: 'Njoya' });
    expect(c).toMatchObject({ id: 'nouvel-id', identifiant: '237699887766', existant: false });
    expect(c.motDePasse).toHaveLength(10);
    const creation = appels.find((a) => a.method === 'POST' && a.url.endsWith('/users'))!;
    expect(creation.body).toMatchObject({ username: '237699887766', groups: ['/demo'], requiredActions: ['UPDATE_PASSWORD'], credentials: [{ temporary: true }] });
    expect(appels.filter((a) => a.url.endsWith('/token'))).toHaveLength(1);
  });

  it('compte existant : rattaché sans changer son mot de passe', async () => {
    const { admin, appels } = fauxIbkeys({ '237699887766': 'id-existant' });
    const c = await admin.creerOuTrouver({ identifiant: '237699887766' });
    expect(c).toEqual({ id: 'id-existant', identifiant: '237699887766', motDePasse: null, existant: true });
    expect(appels.some((a) => a.url.includes('reset-password'))).toBe(false);
  });

  it('réinitialisation : nouveau mot de passe provisoire', async () => {
    const { admin } = fauxIbkeys();
    const c = await admin.reinitialiser('id-1', '237699887766');
    expect(c.motDePasse).toHaveLength(10);
  });
});
