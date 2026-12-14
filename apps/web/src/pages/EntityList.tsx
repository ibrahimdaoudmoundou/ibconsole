import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Plus, Search } from 'lucide-react';
import { champVisible, getEntity, peutLire } from '@ibconsole/shared';
import { api, type Page, type Row } from '../lib/api';
import { formatValue } from '../lib/format';
import { useLabel } from '../lib/i18n';
import { useRefLabels } from '../lib/refs';
import { useSession } from '../lib/session';
import { Empty, ErrorBox, PageHeader } from '../components/ui';
import { NotFound } from './NotFound';
import { AccesReserve } from '../components/ui';
import { entityActions } from '../custom';

const PAGE_SIZE = 25;

export function EntityList() {
  const { entity: name = '' } = useParams();
  const entity = getEntity(name);
  const { t, i18n } = useTranslation();
  const label = useLabel();
  const navigate = useNavigate();
  const { org } = useSession();
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const id = setTimeout(() => { setDebounced(q); setPage(1); }, 300);
    return () => clearTimeout(id);
  }, [q]);

  const { data, error, isLoading } = useQuery({
    queryKey: ['list', org?.slug, name, debounced, page],
    queryFn: () => api<Page<Row>>(`/e/${name}?page=${page}&pageSize=${PAGE_SIZE}&q=${encodeURIComponent(debounced)}`),
    enabled: !!entity && peutLire(entity, org?.role),
    placeholderData: keepPreviousData,
  });
  const rows = data?.data ?? [];
  const refLabel = useRefLabels(entity ?? { fields: [] } as never, rows);

  if (!entity) return <NotFound />;
  if (!peutLire(entity, org?.role)) return <AccesReserve />;
  const en = i18n.language === 'en';
  const cols = entity.fields.filter((f) => f.list && champVisible(entity, f, org?.role));
  const searchable = entity.fields.some((f) => f.search && champVisible(entity, f, org?.role));
  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE));
  const Actions = entityActions[name];

  return (
    <>
      <PageHeader
        title={en ? entity.pluralEn : entity.plural}
        subtitle={data ? `${data.total} ${t('common.results')}` : undefined}
        actions={<>{Actions && <Actions />}<Link to={`/e/${name}/nouveau`} className="btn-accent"><Plus className="size-4" />{t('common.new')}</Link></>}
      />

      {searchable && (
        <div className="relative mb-4 max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-soft" />
          <input className="input pl-10" placeholder={t('common.search')} value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      )}

      {error ? <ErrorBox error={error} /> : null}

      {!isLoading && rows.length === 0 ? (
        <Empty>{t('common.empty')}</Empty>
      ) : (
        <>
          {/* Bureau : tableau */}
          <div className="card hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-mist/60 text-xs tracking-wide text-ink-soft uppercase">
                <tr>{cols.map((c) => <th key={c.name} className="px-4 py-3 font-medium">{label(c)}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-line">
                {isLoading
                  ? Array.from({ length: 5 }, (_, i) => <tr key={i}><td colSpan={cols.length} className="px-4 py-3"><div className="h-4 animate-pulse rounded bg-pale" /></td></tr>)
                  : rows.map((r) => (
                      <tr key={r.id} className="cursor-pointer hover:bg-mist" onClick={() => navigate(`/e/${name}/${r.id}`)}>
                        {cols.map((c, i) => (
                          <td key={c.name} className={`px-4 py-3 ${i === 0 ? 'font-medium text-navy-950' : 'text-ink'} ${c.type === 'money' || c.type === 'int' ? 'tabular-nums' : ''}`}>
                            {c.type === 'enum' ? <span className="chip">{formatValue(c, r[c.name])}</span> : formatValue(c, r[c.name], refLabel)}
                          </td>
                        ))}
                      </tr>
                    ))}
              </tbody>
            </table>
          </div>

          {/* Mobile : cartes */}
          <div className="space-y-2 md:hidden">
            {rows.map((r) => (
              <Link key={r.id} to={`/e/${name}/${r.id}`} className="card block p-4">
                <div className="font-medium text-navy-950">{formatValue(cols[0]!, r[cols[0]!.name], refLabel)}</div>
                <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                  {cols.slice(1, 5).map((c) => (
                    <div key={c.name}><dt className="text-ink-soft">{label(c)}</dt><dd className="truncate text-ink">{formatValue(c, r[c.name], refLabel)}</dd></div>
                  ))}
                </dl>
              </Link>
            ))}
          </div>

          {pages > 1 && (
            <div className="mt-4 flex items-center justify-between text-sm">
              <button className="btn-ghost" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>{t('common.previous')}</button>
              <span className="text-ink-soft">{page} {t('common.of')} {pages}</span>
              <button className="btn-ghost" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>{t('common.next')}</button>
            </div>
          )}
        </>
      )}
    </>
  );
}
