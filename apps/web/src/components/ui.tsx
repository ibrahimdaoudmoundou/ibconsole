import { useTranslation } from 'react-i18next';
import type { ReactNode } from 'react';
import { spec } from '@ibconsole/shared';

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <img src="/favicon.svg" alt="" className="size-8" />
      <div className="leading-tight">
        <div className={`font-display text-[15px] font-semibold ${light ? 'text-white' : 'text-navy-950'}`}>{spec.name}</div>
        <div className={`text-[11px] ${light ? 'text-navy-300' : 'text-ink-soft'}`}>IBTech</div>
      </div>
    </div>
  );
}

export function Splash({ error = false }: { error?: boolean }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-navy-950 p-6 text-center">
      <div className="space-y-5">
        <div className="flex justify-center"><Logo light /></div>
        {error ? (
          <p className="max-w-xs text-sm text-navy-300">
            Connexion à IBKeys impossible pour le moment. Vérifiez votre réseau puis{' '}
            <button className="text-teal-300 underline" onClick={() => location.reload()}>réessayez</button>.
          </p>
        ) : (
          <div className="mx-auto h-1 w-40 overflow-hidden rounded-full bg-navy-900">
            <div className="h-full w-1/3 animate-[splash_1.2s_ease-in-out_infinite] rounded-full bg-teal" />
          </div>
        )}
      </div>
      <style>{'@keyframes splash{0%{transform:translateX(-100%)}100%{transform:translateX(300%)}}'}</style>
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold md:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-ink-soft">{subtitle}</p>}
      </div>
      {actions && <div className="flex gap-2">{actions}</div>}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-[var(--radius-card)] border border-dashed border-line bg-white/60 p-10 text-center text-sm text-ink-soft">{children}</div>;
}

export function ErrorBox({ error }: { error: unknown }) {
  const msg = error instanceof Error ? error.message : String(error);
  return <div role="alert" className="rounded-xl border border-orange-200 bg-orange-50 px-4 py-3 text-sm text-danger">{msg}</div>;
}

/** Page d'une entité que le rôle courant ne peut pas lire (ex. dossier clinique pour la caisse). */
export function AccesReserve() {
  const { t } = useTranslation();
  return (
    <div className="card mx-auto mt-10 max-w-md p-8 text-center">
      <h1 className="text-lg font-semibold text-navy-950">{t('acces.titre')}</h1>
      <p className="mt-2 text-sm text-ink-soft">{t('acces.texte')}</p>
    </div>
  );
}
