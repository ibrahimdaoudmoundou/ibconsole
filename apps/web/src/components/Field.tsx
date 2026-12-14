import { useTranslation } from 'react-i18next';
import { normalizeTimestamp, type FieldSpec } from '@ibconsole/shared';
import { useLabel } from '../lib/i18n';
import { useRefOptions } from '../lib/refs';

interface Props {
  field: FieldSpec;
  value: unknown;
  onChange: (v: unknown) => void;
  error?: string;
}

/** Convertit un horodatage (ISO ou format PostgreSQL) en valeur locale pour <input type="datetime-local">. */
function toLocalInput(s: string) {
  if (!s) return '';
  const d = new Date(normalizeTimestamp(s));
  if (Number.isNaN(d.getTime())) return '';
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

const enumLabel =(v: string) => v.replaceAll('_', ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase());

export function Field({ field: f, value, onChange, error }: Props) {
  const { t } = useTranslation();
  const label = useLabel();
  const refs = useRefOptions(f.type === 'ref' ? f.ref : undefined);
  const id = `f-${f.name}`;
  const str = value === null || value === undefined ? '' : String(value);
  const common = { id, name: f.name, required: f.required && !f.auto, 'aria-invalid': !!error, className: 'input', placeholder: f.auto ? t('common.auto') : undefined };

  let control;
  switch (f.type) {
    case 'text':
      control = <textarea {...common} rows={4} value={str} onChange={(e) => onChange(e.target.value)} />;
      break;
    case 'bool':
      control = (
        <label className="flex items-center gap-2.5 text-sm">
          <input id={id} type="checkbox" className="size-4 accent-teal" checked={!!value} onChange={(e) => onChange(e.target.checked)} />
          {label(f)}
        </label>
      );
      break;
    case 'enum':
      control = (
        <select {...common} value={str} onChange={(e) => onChange(e.target.value)}>
          <option value="">{t('common.choose')}</option>
          {f.values!.map((v) => <option key={v} value={v}>{enumLabel(v)}</option>)}
        </select>
      );
      break;
    case 'ref':
      control = (
        <select {...common} value={str} onChange={(e) => onChange(e.target.value)}>
          <option value="">{refs.isLoading ? t('common.loading') : t('common.choose')}</option>
          {refs.data?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      );
      break;
    case 'int':
    case 'money':
    case 'decimal':
      control = (
        <div className="relative">
          <input {...common} type="number" inputMode={f.type === 'decimal' ? 'decimal' : 'numeric'} step={f.type === 'decimal' ? 'any' : 1} min={f.type === 'money' ? 0 : undefined} value={str} onChange={(e) => onChange(e.target.value)} className={`input tabular-nums ${f.type === 'money' ? 'pr-16' : ''}`} />
          {f.type === 'money' && <span className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-xs text-ink-soft">FCFA</span>}
        </div>
      );
      break;
    case 'date':
      control = <input {...common} type="date" value={str} onChange={(e) => onChange(e.target.value)} />;
      break;
    case 'datetime':
      control = <input {...common} type="datetime-local" value={toLocalInput(str)} onChange={(e) => onChange(e.target.value ? new Date(e.target.value).toISOString() : '')} />;
      break;
    case 'phone':
      control = <input {...common} type="tel" inputMode="tel" placeholder="+237 6XX XX XX XX" value={str} onChange={(e) => onChange(e.target.value)} />;
      break;
    case 'email':
      control = <input {...common} type="email" value={str} onChange={(e) => onChange(e.target.value)} />;
      break;
    default:
      control = <input {...common} type="text" value={str} onChange={(e) => onChange(e.target.value)} />;
  }

  return (
    <div className={f.type === 'text' ? 'md:col-span-2' : undefined}>
      {f.type !== 'bool' && (
        <label htmlFor={id} className="label">
          {label(f)} {f.required && !f.auto && <span className="text-danger" title={t('common.required')}>*</span>}
        </label>
      )}
      {control}
      {error && <p className="mt-1 text-xs text-danger">{error}</p>}
    </div>
  );
}
