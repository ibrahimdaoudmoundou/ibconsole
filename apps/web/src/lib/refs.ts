import { useQueries, useQuery } from '@tanstack/react-query';
import { getEntity, peutLire, type EntitySpec } from '@ibconsole/shared';
import { useSession } from './session';
import { api, type Page, type Row } from './api';

/** Résout les libellés des champs référence affichés dans une liste (une requête par entité cible). */
export function useRefLabels(entity: EntitySpec, rows: Row[]) {
  const { org } = useSession();
  // Références vers une entité que ce rôle ne lit pas : pas de requête (le libellé reste masqué)
  const refFields = entity.fields.filter((f) => f.type === 'ref' && f.list && getEntity(f.ref!) && peutLire(getEntity(f.ref!)!, org?.role));
  const targets = [...new Set(refFields.map((f) => f.ref!))];
  const results = useQueries({
    queries: targets.map((target) => {
      const ids = [...new Set(refFields.filter((f) => f.ref === target).flatMap((f) => rows.map((r) => r[f.name]).filter(Boolean) as string[]))].sort();
      return { queryKey: ['refs', target, ids], queryFn: () => api<Page<Row>>(`/e/${target}?ids=${ids.join(',')}&pageSize=200`), enabled: ids.length > 0 };
    }),
  });
  const map = new Map<string, string>();
  targets.forEach((target, i) => {
    const display = getEntity(target)!.display;
    for (const r of results[i]?.data?.data ?? []) map.set(r.id, String(r[display] ?? ''));
  });
  return (id: string) => map.get(id);
}

/** Options d'une liste déroulante pour un champ référence. */
export function useRefOptions(target: string | undefined) {
  const { org } = useSession();
  const cible = target ? getEntity(target) : undefined;
  return useQuery({
    queryKey: ['ref-options', org?.slug, target],
    enabled: !!cible && peutLire(cible, org?.role),
    queryFn: async () => {
      const display = getEntity(target!)!.display;
      const page = await api<Page<Row>>(`/e/${target}?pageSize=200&sort=${display}&dir=asc`);
      return page.data.map((r) => ({ value: r.id, label: String(r[display] ?? r.id) }));
    },
  });
}
