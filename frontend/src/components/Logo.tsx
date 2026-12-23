/**
 * Logo Tripizi (vectoriel, redessiné d'après le logo fourni) : lettres vert profond,
 * boucle terre cuite autour du point du « i ». Variante claire pour les fonds sombres.
 */
export function Logo({ tone = "dark", className = "h-8 w-auto" }: { tone?: "dark" | "light"; className?: string }) {
  const ink = tone === "dark" ? "#12362a" : "#fbf7f0";
  const loop = tone === "dark" ? "#bf5a2c" : "#e0804c";
  return (
    <svg viewBox="14 30 600 285" role="img" aria-label="Tripizi" className={className}>
      <g fill="none" stroke={ink} strokeWidth="27" strokeLinecap="round" strokeLinejoin="round">
        <path d="M34 119H96M66 119V243" />
        <path d="M147 243V166M147 196C147 177 160 166 180 166H186" />
        <path d="M234 166V243" />
        <path d="M286 166V298" />
        <ellipse cx="327" cy="204" rx="41" ry="38" />
        <path d="M425 166V243" />
        <path d="M472 159H538L474 245H546" />
        <path d="M590 166V243" />
      </g>
      <g fill={ink}>
        <circle cx="234" cy="97" r="14" />
        <circle cx="430" cy="97" r="14" />
        <circle cx="590" cy="97" r="14" />
      </g>
      <path
        fill="none"
        stroke={loop}
        strokeWidth="19"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M252 82C292 56 352 46 404 47C392 64 390 120 428 123C458 125 466 96 456 74C449 58 437 50 424 48C478 44 538 52 572 84"
      />
    </svg>
  );
}

/** Icône seule (le « i » et sa boucle), pour les petits emplacements. */
export function LogoMark({ className = "size-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 512 512" aria-hidden="true" className={className}>
      <rect width="512" height="512" rx="112" fill="#12362a" />
      <path d="M256 290V408" stroke="#fbf7f0" strokeWidth="58" strokeLinecap="round" />
      <path
        fill="none"
        stroke="#e0804c"
        strokeWidth="34"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M78 196C140 132 196 112 228 110C200 146 198 238 256 244C310 250 330 196 312 158C302 136 284 118 264 112C322 106 392 132 434 196"
      />
      <circle cx="258" cy="182" r="31" fill="#fbf7f0" />
    </svg>
  );
}

/** Motif de la boucle Tripizi, en filigrane dans les en-têtes (remplace le zigzag). */
export function LoopMotif({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 400 60" preserveAspectRatio="none" aria-hidden="true" className={`pointer-events-none h-10 w-full ${className}`}>
      <path
        d="M-10 50C60 20 120 12 170 14C160 26 158 52 186 54C208 56 214 36 206 22C200 14 192 10 182 10C240 6 320 20 410 50"
        fill="none"
        stroke="var(--color-clay-light)"
        strokeWidth="3"
        strokeLinecap="round"
        opacity="0.55"
      />
    </svg>
  );
}
