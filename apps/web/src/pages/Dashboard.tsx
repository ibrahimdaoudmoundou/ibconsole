import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight } from 'lucide-react';
import { peutLire, spec } from '@ibconsole/shared';
import { api } from '../lib/api';
import { userName } from '../lib/auth';
import { useSession } from '../lib/session';
import { Icon } from '../lib/icons';
import { useLabel } from '../lib/i18n';
import { ErrorBox, PageHeader } from '../components/ui';

interface Stats {
  counts: Record<string, number>;
  recent: Array<{ id: string; action: string; entite: string; createdAt: string }>;
}

export function Dashboard() {
  const { t, i18n } = useTranslation();
  const label = useLabel();
  const { org } = useSession();
  const { data, error, isLoading } = useQuery({ queryKey: ['stats', org?.slug], queryFn: () => api<Stats>('/stats') });
  const en = i18n.language === 'en';

  return (
    <>
      <PageHeader title={t('dashboard.hello', { name: userName().split(' ')[0] })} subtitle={t('dashboard.summary', { org: org?.nom })} />
      {error ? <ErrorBox error={error} /> : null}

      <div className="space-y-8">
        {spec.modules.map((m) => {
          const entities = spec.entities.filter((e) => e.module === m.key && peutLire(e, org?.role));
          if (!entities.length) return null;
          return (
            <section key={m.key}>
              <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-ink-soft"><Icon name={m.icon} className="size-4 text-teal" />{label(m)}</h2>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
                {entities.map((e) => (
                  <Link key={e.name} to={`/e/${e.name}`} className="card group p-4 transition-shadow hover:shadow-[0_8px_24px_-12px_rgb(31_58_95/0.35)]">
                    <div className="flex items-start justify-between">
                      <span className="text-sm text-ink-soft">{en ? e.pluralEn : e.plural}</span>
                      <ArrowUpRight className="size-4 text-navy-300 transition-colors group-hover:text-teal" />
                    </div>
                    <div className="mt-3 font-display text-3xl font-semibold text-navy-950 tabular-nums">
                      {isLoading ? <span className="inline-block h-8 w-12 animate-pulse rounded bg-pale" /> : (data?.counts[e.name] ?? 0)}
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          );
        })}

        <section className="card p-5">
          <h2 className="mb-3 text-base font-semibold">{t('dashboard.recent')}</h2>
          {data?.recent.length ? (
            <ul className="divide-y divide-line text-sm">
              {data.recent.map((j) => {
                const e = spec.entities.find((x) => x.name === j.entite);
                return (
                  <li key={j.id} className="flex items-center justify-between gap-3 py-2.5">
                    <span><span className="chip mr-2">{j.action}</span>{e ? label(e) : j.entite}</span>
                    <time className="text-xs text-ink-soft">{new Date(j.createdAt).toLocaleString(en ? 'en-GB' : 'fr-FR', { dateStyle: 'short', timeStyle: 'short' })}</time>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-ink-soft">{t('dashboard.noActivity')}</p>
          )}
        </section>
      </div>
    </>
  );
}
