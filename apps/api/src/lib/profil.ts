/**
 * Profil (identité) d'une structure : nom, sigle, coordonnées, logo, couleur.
 * Réglé par IBTech Console à la création du locataire, puis modifiable par la direction de la structure.
 * Le logo est une image PNG ou JPEG en data URL (lisible aussi dans les PDF) (≤ 150 Ko) : pas de SVG, qui peut porter du script.
 */
import { z } from 'zod';

const vide = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? null : v);
const texte = (max: number) => z.preprocess(vide, z.string().trim().max(max).nullish());

export const LOGO_MAX = 150_000;
export const profilSchema = z.object({
  nom: z.string().trim().min(2).max(160).optional(),
  sigle: texte(40),
  ville: texte(120),
  adresse: texte(240),
  telephone: texte(32),
  email: z.preprocess(vide, z.email().max(160).nullish()),
  siteWeb: z.preprocess(vide, z.url().max(200).refine((u) => /^https?:\/\//.test(u), 'Adresse web en http(s)').nullish()),
  niu: texte(40),
  logo: z.preprocess(vide, z.string().max(LOGO_MAX, 'Logo trop lourd : 150 Ko au plus').regex(/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/, 'Logo : image PNG ou JPEG').nullish()),
  couleur: z.preprocess(vide, z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Couleur au format #RRGGBB').nullish()),
  langue: z.enum(['fr', 'en']).optional(),
});
export type Profil = z.infer<typeof profilSchema>;

/** Ne garde que les champs fournis (undefined = inchangé, null = effacé). */
export const colonnesProfil = (p: Profil) => Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined));

export const lireProfil = (o: { nom: string; sigle: string | null; ville: string | null; adresse: string | null; telephone: string | null; email: string | null; siteWeb: string | null; niu: string | null; logo: string | null; couleur: string | null; langue: string }) => ({
  nom: o.nom, sigle: o.sigle, ville: o.ville, adresse: o.adresse, telephone: o.telephone, email: o.email, siteWeb: o.siteWeb, niu: o.niu, logo: o.logo, couleur: o.couleur, langue: o.langue,
});
