import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';

export function NotFound() {
  const { t } = useTranslation();
  return (
    <div className="py-24 text-center">
      <p className="font-display text-6xl font-semibold text-navy-300">404</p>
      <p className="mt-3 text-ink-soft">{t('notFound')}</p>
      <Link to="/" className="btn-primary mt-6">{t('common.back')}</Link>
    </div>
  );
}
