/** Rendu Markdown minimal et sûr (texte échappé par React) pour la documentation de la vitrine. */
import { Fragment, type ReactNode } from 'react';
import { Link } from 'react-router';

function enLigne(t: string, k = 0): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\))/g;
  let last = 0;
  for (const m of t.matchAll(re)) {
    if (m.index! > last) out.push(t.slice(last, m.index));
    const s = m[0];
    if (s.startsWith('**')) out.push(<strong key={`${k}-${m.index}`}>{s.slice(2, -2)}</strong>);
    else if (s.startsWith('`')) out.push(<code key={`${k}-${m.index}`} className="rounded bg-pale px-1 py-0.5 font-mono text-[0.9em]">{s.slice(1, -1)}</code>);
    else {
      const [, texte, href] = s.match(/\[([^\]]+)\]\(([^)]+)\)/)!;
      out.push(href!.startsWith('/') ? <Link key={`${k}-${m.index}`} to={href!} className="text-teal-600 underline underline-offset-2">{texte}</Link> : <a key={`${k}-${m.index}`} href={/^https?:\/\//.test(href!) ? href : '#'} target="_blank" rel="noreferrer" className="text-teal-600 underline underline-offset-2">{texte}</a>);
    }
    last = m.index! + s.length;
  }
  if (last < t.length) out.push(t.slice(last));
  return out;
}

export function Markdown({ source }: { source: string }) {
  const lignes = source.replace(/\r/g, '').split('\n');
  const blocs: ReactNode[] = [];
  let i = 0;
  while (i < lignes.length) {
    const l = lignes[i]!;
    if (!l.trim()) { i++; continue; }
    const h = l.match(/^(#{1,4})\s+(.*)$/);
    if (h) {
      const n = h[1]!.length;
      const cls = n <= 1 ? 'mt-8 text-2xl font-semibold' : n === 2 ? 'mt-8 text-xl font-semibold' : 'mt-6 text-base font-semibold';
      blocs.push(n <= 2 ? <h2 key={i} className={cls}>{enLigne(h[2]!, i)}</h2> : <h3 key={i} className={cls}>{enLigne(h[2]!, i)}</h3>);
      i++; continue;
    }
    if (/^\s*\|/.test(l)) {
      const rows: string[][] = [];
      while (i < lignes.length && /^\s*\|/.test(lignes[i]!)) {
        const cells = lignes[i]!.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
        if (!cells.every((c) => /^:?-{2,}:?$/.test(c))) rows.push(cells);
        i++;
      }
      const [tete, ...corps] = rows;
      blocs.push(
        <div key={i} className="my-4 overflow-x-auto rounded-xl border border-line">
          <table className="w-full text-left text-sm">
            <thead className="bg-pale"><tr>{tete?.map((c, k) => <th key={k} className="px-3 py-2 font-semibold">{enLigne(c, k)}</th>)}</tr></thead>
            <tbody>{corps.map((r, a) => <tr key={a} className="border-t border-line">{r.map((c, k) => <td key={k} className="px-3 py-2 align-top">{enLigne(c, k)}</td>)}</tr>)}</tbody>
          </table>
        </div>,
      );
      continue;
    }
    if (/^\s*([-*]|\d+\.)\s+/.test(l)) {
      const ordonnee = /^\s*\d+\./.test(l);
      const items: string[] = [];
      while (i < lignes.length && /^\s*([-*]|\d+\.)\s+/.test(lignes[i]!)) { items.push(lignes[i]!.replace(/^\s*([-*]|\d+\.)\s+/, '')); i++; }
      const Liste = ordonnee ? 'ol' : 'ul';
      blocs.push(<Liste key={i} className={`my-3 space-y-1.5 pl-5 ${ordonnee ? 'list-decimal' : 'list-disc'}`}>{items.map((t, k) => <li key={k}>{enLigne(t, k)}</li>)}</Liste>);
      continue;
    }
    if (l.startsWith('> ')) {
      const t: string[] = [];
      while (i < lignes.length && lignes[i]!.startsWith('> ')) { t.push(lignes[i]!.slice(2)); i++; }
      blocs.push(<aside key={i} className="my-4 rounded-xl border-l-4 border-teal bg-teal-50 px-4 py-3 text-sm">{enLigne(t.join(' '), i)}</aside>);
      continue;
    }
    const p: string[] = [];
    while (i < lignes.length && lignes[i]!.trim() && !/^(#{1,4}\s|\s*\||\s*([-*]|\d+\.)\s|> )/.test(lignes[i]!)) { p.push(lignes[i]!); i++; }
    blocs.push(<p key={i} className="my-3 leading-relaxed">{enLigne(p.join(' '), i)}</p>);
  }
  return <Fragment>{blocs}</Fragment>;
}
