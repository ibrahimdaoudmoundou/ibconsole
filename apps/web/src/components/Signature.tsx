/**
 * Signature IBTech, en bas de chaque écran. Deux formules, pas une de plus :
 * « Un produit IBTech » sur nos applications, « Built by IBTech » sur le site d'un client (client).
 */
export function SignatureIBTech({ className = '', claire = false, client = false }: { className?: string; claire?: boolean; client?: boolean }) {
  const fond = claire ? '#FCFCFA' : '#151412';
  const trait = claire ? '#151412' : '#FCFCFA';
  return (
    <p className={`flex items-center justify-center gap-2 py-4 text-xs ${claire ? 'text-white/80' : 'text-ink-soft'} ${className}`}>
      <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" className="size-5 shrink-0">
        <rect width="64" height="64" fill={fond} />
        <path d="M13 14h8v36h-8zM25.5 14h7v36h-7z" fill={trait} />
        <path d="M29 17.5H38.25a7.25 7.25 0 0 1 0 14.5H29M29 32H39.75a7.25 7.25 0 0 1 0 14.5H29" stroke={trait} strokeWidth="7" />
        <rect x="23.6" y="26.6" width="10.8" height="10.8" fill={trait} stroke={fond} strokeWidth="2.4" />
        <rect x="45" y="43.5" width="6" height="6" fill="#8A877F" />
      </svg>
      <span>
        {client ? 'Built by' : 'Un produit'}{' '}
        <a href="https://ibtech.click" target="_blank" rel="noopener" className={`font-semibold underline-offset-2 hover:underline ${claire ? 'text-white' : 'text-navy-950'}`}>
          IBTech
        </a>
      </span>
    </p>
  );
}
