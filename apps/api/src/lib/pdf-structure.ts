/**
 * Identité de la structure sur les documents PDF : logo (PNG ou JPEG, réglé dans « Ma structure » ou par
 * IBTech Console) et ligne de coordonnées. Sans dépendance à pdfkit : on reçoit le document tel quel.
 */
export interface IdentitePdf {
  nom: string; sigle?: string | null; ville?: string | null; adresse?: string | null; telephone?: string | null;
  email?: string | null; siteWeb?: string | null; niu?: string | null; logo?: string | null;
}

/** Image du logo pour pdfkit (qui lit PNG et JPEG, pas WebP). */
export function imageLogo(logo: string | null | undefined): Buffer | null {
  const m = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/=]+)$/.exec(logo ?? '');
  return m ? Buffer.from(m[2]!, 'base64') : null;
}

/** « Adresse, Ville · Tél. … · e-mail · NIU … » (seulement ce qui est renseigné). */
export function coordonnees(o: IdentitePdf, en = false): string {
  const lieu = [o.adresse, o.ville].filter(Boolean).join(', ');
  return [lieu, o.telephone ? `${en ? 'Tel.' : 'Tél.'} ${o.telephone}` : null, o.email, o.niu ? `NIU ${o.niu}` : null].filter(Boolean).join(' · ');
}

/** Dessine le logo dans un carré de `taille` points ; renvoie la place prise (0 sans logo). */
export function logoPdf(doc: { image(src: Buffer, x: number, y: number, o: { fit: [number, number]; align: 'center'; valign: 'center' }): unknown }, o: Pick<IdentitePdf, 'logo'>, x: number, y: number, taille = 34): number {
  const img = imageLogo(o.logo);
  if (!img) return 0;
  try { doc.image(img, x, y, { fit: [taille, taille], align: 'center', valign: 'center' }); return taille + 8; } catch { return 0; }
}
