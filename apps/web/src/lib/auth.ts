import Keycloak from 'keycloak-js';

const clientId = import.meta.env.VITE_IBKEYS_CLIENT_ID || 'ibconsole';

export const kc = new Keycloak({
  url: import.meta.env.VITE_IBKEYS_URL || 'https://ibkeys.ibtech.click',
  realm: import.meta.env.VITE_IBKEYS_REALM || 'ibkeys',
  clientId,
});

/** Marque locale « déjà connecté sur cet appareil » : sans elle, la racine du site affiche la vitrine publique. */
const MARQUE = 'ibtech.session';
export const aUneSession = () => { try { return localStorage.getItem(MARQUE) === '1'; } catch { return false; } };
const marquer = (v: boolean) => { try { if (v) localStorage.setItem(MARQUE, '1'); else localStorage.removeItem(MARQUE); } catch { /* navigation privée */ } };

export async function startAuth() {
  // IBKeys tourne sur une offre gratuite : la première connexion après une période calme peut prendre ~1 minute.
  await kc.init({ onLoad: 'login-required', pkceMethod: 'S256', checkLoginIframe: false });
  marquer(true);
  // « Se connecter » depuis la vitrine arrive avec ?connexion=1 : on nettoie l'adresse
  if (new URLSearchParams(window.location.search).has('connexion')) window.history.replaceState(null, '', '/');
  setInterval(() => kc.updateToken(60).catch(() => kc.login()), 30_000);
  return kc;
}

export const roles = (): string[] =>
  (kc.tokenParsed?.resource_access as Record<string, { roles?: string[] }> | undefined)?.[clientId]?.roles ?? [];
export const userName = () => String(kc.tokenParsed?.name ?? kc.tokenParsed?.preferred_username ?? '');
export const logout = () => { marquer(false); return kc.logout({ redirectUri: window.location.origin + '/' }); };
