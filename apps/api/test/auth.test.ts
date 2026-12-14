import { describe, expect, it } from 'vitest';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import { createVerifier, hasAnyRole } from '../src/auth/ibkeys.js';

const ISSUER = 'https://ibkeys.ibtech.click/realms/ibkeys';
const CLIENT = 'ibconsole';

async function setup() {
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const jwk = { ...(await exportJWK(publicKey)), kid: 'test', alg: 'RS256' };
  const verify = createVerifier({ issuer: ISSUER, clientId: CLIENT, jwks: createLocalJWKSet({ keys: [jwk] }) });
  const sign = (claims: Record<string, unknown>, iss = ISSUER) =>
    new SignJWT(claims).setProtectedHeader({ alg: 'RS256', kid: 'test' }).setIssuer(iss).setSubject('u-1').setIssuedAt().setExpirationTime('5m').sign(privateKey);
  return { verify, sign };
}

describe('vérification des jetons IBKeys', () => {
  it('accepte un jeton valide et lit les rôles du client', async () => {
    const { verify, sign } = await setup();
    const user = await verify(await sign({ azp: CLIENT, email: 'a@b.cm', name: 'Awa', resource_access: { [CLIENT]: { roles: ['DIRECTION'] } } }));
    expect(user).toEqual({ id: 'u-1', email: 'a@b.cm', name: 'Awa', roles: ['DIRECTION'] });
  });

  it('refuse un jeton émis pour une autre application (azp)', async () => {
    const { verify, sign } = await setup();
    await expect(verify(await sign({ azp: 'autre-app' }))).rejects.toThrow();
  });

  it('refuse un autre émetteur', async () => {
    const { verify, sign } = await setup();
    await expect(verify(await sign({ azp: CLIENT }, 'https://pirate.example/realms/x'))).rejects.toThrow();
  });

  it('ADMIN plateforme passe tous les contrôles de rôle', () => {
    expect(hasAnyRole({ id: '1', email: '', name: '', roles: ['ADMIN'] }, ['X'])).toBe(true);
    expect(hasAnyRole({ id: '1', email: '', name: '', roles: ['Y'] }, ['X'])).toBe(false);
  });
});
