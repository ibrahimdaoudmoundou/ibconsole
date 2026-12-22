/**
 * Signature « Built by IBTech », en bas de chaque écran des produits IBTech
 * (vitrine, application, espace externe). Discrète, lisible, un seul lien vers ibtech.click.
 */
export function SignatureIBTech({ className = '', claire = false }: { className?: string; claire?: boolean }) {
  return (
    <p className={`flex items-center justify-center gap-1.5 py-4 text-xs ${claire ? 'text-white/70' : 'text-ink-soft'} ${className}`}>
      <span aria-hidden="true" className={`inline-grid size-4 place-items-center rounded-[4px] text-[9px] font-black ${claire ? 'bg-white text-navy-950' : 'bg-navy-950 text-white'}`}>IB</span>
      <span>
        Built by{' '}
        <a href="https://ibtech.click" target="_blank" rel="noopener" className={`font-semibold underline-offset-2 hover:underline ${claire ? 'text-white' : 'text-navy-950'}`}>
          IBTech
        </a>
      </span>
    </p>
  );
}
