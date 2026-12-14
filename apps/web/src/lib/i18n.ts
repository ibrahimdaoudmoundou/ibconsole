import i18n from 'i18next';
import { initReactI18next, useTranslation } from 'react-i18next';
import fr from '../locales/fr.json';
import en from '../locales/en.json';

const saved = (() => { try { return localStorage.getItem('ibtech.langue'); } catch { return null; } })();

void i18n.use(initReactI18next).init({
  resources: { fr: { translation: fr }, en: { translation: en } },
  lng: saved ?? (navigator.language.startsWith('en') ? 'en' : 'fr'),
  fallbackLng: 'fr',
  interpolation: { escapeValue: false },
});

export function setLangue(l: 'fr' | 'en') {
  void i18n.changeLanguage(l);
  document.documentElement.lang = l;
  try { localStorage.setItem('ibtech.langue', l); } catch { /* ignore */ }
}

/** Libellé bilingue tiré de la spec ({ label, labelEn }). */
export function useLabel() {
  const { i18n: i } = useTranslation();
  const en = i.language === 'en';
  return <T extends { label: string; labelEn: string }>(x: T) => (en ? x.labelEn : x.label);
}

export default i18n;
