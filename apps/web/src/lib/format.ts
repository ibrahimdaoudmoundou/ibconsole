import type { FieldSpec } from '@ibconsole/shared';

const locale = () => (document.documentElement.lang === 'en' ? 'en-GB' : 'fr-FR');

export const fcfa = (n: number) => new Intl.NumberFormat(locale(), { maximumFractionDigits: 0 }).format(n) + ' FCFA';

export function formatValue(f: FieldSpec, v: unknown, refLabel?: (id: string) => string | undefined): string {
  if (v === null || v === undefined || v === '') return '—';
  switch (f.type) {
    case 'money': return fcfa(Number(v));
    case 'int':
    case 'decimal': return new Intl.NumberFormat(locale()).format(Number(v));
    case 'bool': return v ? '✓' : '—';
    case 'date': return new Date(String(v) + 'T00:00:00').toLocaleDateString(locale());
    case 'datetime': return new Date(String(v).replace(' ', 'T').replace(/([+-]\d\d)$/, '$1:00')).toLocaleString(locale(), { dateStyle: 'short', timeStyle: 'short' });
    case 'enum': return String(v).replaceAll('_', ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase());
    case 'ref': return refLabel?.(String(v)) ?? '…';
    default: return String(v);
  }
}
