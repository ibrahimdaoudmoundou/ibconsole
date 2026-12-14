import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Trash2 } from 'lucide-react';
import { champVisible, getEntity, peutLire } from '@ibconsole/shared';
import { api, ApiError, type Row } from '../lib/api';
import { useSession } from '../lib/session';
import { Field } from '../components/Field';
import { ErrorBox, PageHeader } from '../components/ui';
import { NotFound } from './NotFound';
import { AccesReserve } from '../components/ui';
import { entityPanels } from '../custom';

export function EntityForm() {
  const { entity: name = '', id } = useParams();
  const entity = getEntity(name);
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { org } = useSession();
  const isNew = !id;
  const [values, setValues] = useState<Record<string, unknown>>({});

  const existing = useQuery({ queryKey: ['row', org?.slug, name, id], queryFn: () => api<Row>(`/e/${name}/${id}`), enabled: !!entity && !isNew && peutLire(entity, org?.role) });
  // Champs confidentiels : ni affichés ni envoyés quand le rôle ne les voit pas
  const champs = entity ? entity.fields.filter((f) => champVisible(entity, f, org?.role)) : [];
  useEffect(() => { if (existing.data) setValues(existing.data); }, [existing.data]);

  const save = useMutation({
    mutationFn: () => {
      const body = Object.fromEntries(champs.map((f) => [f.name, values[f.name] ?? (isNew ? undefined : null)]).filter(([, v]) => v !== undefined));
      return isNew
        ? api<Row>(`/e/${name}`, { method: 'POST', body: JSON.stringify(body) })
        : api<Row>(`/e/${name}/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['list'] });
      void qc.invalidateQueries({ queryKey: ['stats'] });
      void qc.invalidateQueries({ queryKey: ['ref-options', name] });
      navigate(`/e/${name}`);
    },
  });

  const remove = useMutation({
    mutationFn: () => api<void>(`/e/${name}/${id}`, { method: 'DELETE' }),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ['list'] }); navigate(`/e/${name}`); },
  });

  if (!entity) return <NotFound />;
  if (!peutLire(entity, org?.role)) return <AccesReserve />;
  const en = i18n.language === 'en';
  const fieldErrors = Object.fromEntries((save.error instanceof ApiError ? save.error.details ?? [] : []).map((d) => [d.champ, d.message]));
  const title = isNew ? `${t('common.new')} · ${en ? entity.labelEn : entity.label}` : String(values[entity.display] ?? (en ? entity.labelEn : entity.label));

  const Panel = !isNew && existing.data ? entityPanels[name] : undefined;

  function submit(e: FormEvent) {
    e.preventDefault();
    save.mutate();
  }

  return (
    <>
      <Link to={`/e/${name}`} className="mb-4 inline-flex items-center gap-1.5 text-sm text-ink-soft hover:text-navy"><ArrowLeft className="size-4" />{en ? entity.pluralEn : entity.plural}</Link>
      <PageHeader
        title={title}
        actions={!isNew && <button className="btn-danger" disabled={remove.isPending} onClick={() => confirm(t('common.confirmDelete')) && remove.mutate()}><Trash2 className="size-4" />{t('common.delete')}</button>}
      />
      {existing.isLoading ? (
        <div className="card h-64 animate-pulse" />
      ) : (
        <form onSubmit={submit} className="card space-y-6 p-5 md:p-8">
          <div className="grid gap-5 md:grid-cols-2">
            {champs.map((f) => (
              <Field key={f.name} field={f} value={values[f.name]} error={fieldErrors[f.name]} onChange={(v) => setValues((s) => ({ ...s, [f.name]: v }))} />
            ))}
          </div>
          {save.error && !Object.keys(fieldErrors).length ? <ErrorBox error={save.error} /> : null}
          {remove.error ? <ErrorBox error={remove.error} /> : null}
          <div className="flex justify-end gap-2 border-t border-line pt-5">
            <Link to={`/e/${name}`} className="btn-ghost">{t('common.cancel')}</Link>
            <button className="btn-primary" disabled={save.isPending}>{t('common.save')}</button>
          </div>
        </form>
      )}
      {Panel && existing.data && <div className="mt-6"><Panel id={id!} row={existing.data} /></div>}
    </>
  );
}
