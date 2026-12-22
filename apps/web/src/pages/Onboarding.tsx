import { SignatureIBTech } from '../components/Signature';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { api, setCurrentOrg, type Organisation } from '../lib/api';
import { useSession } from '../lib/session';
import { ErrorBox, Logo } from '../components/ui';
import { logout } from '../lib/auth';
import { spec } from '@ibconsole/shared';

const slugify = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

export function Onboarding() {
  const { t, i18n } = useTranslation();
  const { me } = useSession();
  const [nom, setNom] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [ville, setVille] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const org = await api<Organisation>('/organisations', { method: 'POST', body: JSON.stringify({ nom, slug, ville: ville || undefined, langue: i18n.language === 'en' ? 'en' : 'fr' }) });
      setCurrentOrg(org.slug);
      window.location.assign('/');
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-mist p-4">
      <div className="card w-full max-w-md p-8">
        <div className="mb-6"><Logo /></div>
        {me.canCreateOrganisation ? (
          <form onSubmit={submit} className="space-y-4">
            <div>
              <h1 className="text-2xl font-semibold">{t('onboarding.title')}</h1>
              <p className="mt-1 text-sm text-ink-soft">{t('onboarding.lead')}</p>
            </div>
            <div>
              <label className="label" htmlFor="nom">{t('onboarding.name')}</label>
              <input id="nom" className="input" required minLength={2} value={nom} onChange={(e) => { setNom(e.target.value); if (!slugTouched) setSlug(slugify(e.target.value)); }} />
            </div>
            <div>
              <label className="label" htmlFor="slug">{t('onboarding.slug')}</label>
              <input id="slug" className="input font-mono" required pattern="[a-z0-9][a-z0-9-]{1,62}" value={slug} onChange={(e) => { setSlugTouched(true); setSlug(e.target.value); }} />
            </div>
            <div>
              <label className="label" htmlFor="ville">{t('onboarding.city')}</label>
              <input id="ville" className="input" value={ville} onChange={(e) => setVille(e.target.value)} />
            </div>
            {error ? <ErrorBox error={error} /> : null}
            <button className="btn-accent w-full" disabled={busy}>{t('onboarding.submit')}</button>
          </form>
        ) : (
          <div className="space-y-4">
            <h1 className="text-2xl font-semibold">{spec.name}</h1>
            <p className="text-sm text-ink-soft">{t('onboarding.noAccess')}</p>
            <a className="btn-accent w-full justify-center" href={`${me.consoleUrl ?? 'https://console.ibtech.click'}/essai?produit=${spec.slug}`}>Démarrer un essai gratuit</a>
            <a className="btn-ghost w-full justify-center" href="/decouvrir">Découvrir {spec.name}</a>
            <button className="btn-ghost w-full justify-center" onClick={logout}>{t('nav.logout')}</button>
          </div>
        )}
      </div>
      <SignatureIBTech />
    </div>
  );
}
