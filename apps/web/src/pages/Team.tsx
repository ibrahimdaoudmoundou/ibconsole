import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { UserPlus } from 'lucide-react';
import { spec } from '@ibconsole/shared';
import { api } from '../lib/api';
import { useSession } from '../lib/session';
import { ErrorBox, PageHeader } from '../components/ui';

interface Membre { id: string; email: string; nom: string | null; role: string; actif: boolean; userId: string | null }

export function Team() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const { org } = useSession();
  const { data, error } = useQuery({ queryKey: ['equipe', org?.slug], queryFn: () => api<Membre[]>('/equipe') });
  const [email, setEmail] = useState('');
  const [nom, setNom] = useState('');
  const [role, setRole] = useState<string>(spec.roles.at(-1)!);

  const invite = useMutation({
    mutationFn: () => api('/equipe', { method: 'POST', body: JSON.stringify({ email, nom: nom || undefined, role }) }),
    onSuccess: () => { setEmail(''); setNom(''); void qc.invalidateQueries({ queryKey: ['equipe'] }); },
  });
  const update = useMutation({
    mutationFn: ({ id, ...body }: { id: string; role?: string; actif?: boolean }) => api(`/equipe/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['equipe'] }),
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    invite.mutate();
  }

  return (
    <>
      <PageHeader title={t('team.title')} subtitle={t('team.hint')} />
      <form onSubmit={submit} className="card mb-6 grid gap-3 p-4 md:grid-cols-[1fr_1fr_180px_auto] md:items-end">
        <div><label className="label" htmlFor="email">{t('team.email')}</label><input id="email" type="email" required className="input" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div><label className="label" htmlFor="nom">{t('team.name')}</label><input id="nom" className="input" value={nom} onChange={(e) => setNom(e.target.value)} /></div>
        <div><label className="label" htmlFor="role">{t('team.role')}</label><select id="role" className="input" value={role} onChange={(e) => setRole(e.target.value)}>{spec.roles.map((r) => <option key={r}>{r}</option>)}</select></div>
        <button className="btn-accent" disabled={invite.isPending}><UserPlus className="size-4" />{t('team.invite')}</button>
      </form>
      {[error, invite.error, update.error].filter(Boolean).map((e, i) => <div key={i} className="mb-4"><ErrorBox error={e} /></div>)}
      <div className="card divide-y divide-line">
        {data?.map((m) => (
          <div key={m.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
            <div className="min-w-0 flex-1">
              <div className="font-medium text-navy-950">{m.nom || m.email}</div>
              <div className="text-xs text-ink-soft">{m.email}{!m.userId && <span className="ml-2 chip bg-amber-50 text-amber-700">{t('team.pending')}</span>}</div>
            </div>
            <select className="input w-auto py-1.5" value={m.role} onChange={(e) => update.mutate({ id: m.id, role: e.target.value })}>{spec.roles.map((r) => <option key={r}>{r}</option>)}</select>
            <label className="flex items-center gap-2 text-xs"><input type="checkbox" className="accent-teal" checked={m.actif} onChange={(e) => update.mutate({ id: m.id, actif: e.target.checked })} />{t('team.active')}</label>
          </div>
        ))}
      </div>
    </>
  );
}
