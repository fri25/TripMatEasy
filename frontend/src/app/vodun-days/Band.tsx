/**
 * Frise Tripizi : arcs et points repris du logo (la boucle au-dessus des « i »), en terre
 * cuite et safran. Motif propre à Tripizi, différent de celui de l'organisateur des Vodun Days.
 * SVG inline : aucun téléchargement. Se déroule de gauche à droite à l'arrivée.
 */
export function Band({ className = "", flip = false }: { className?: string; flip?: boolean }) {
  return (
    <svg aria-hidden="true" className={`block h-4 w-full [animation:tz-unroll_1.4s_var(--ease-thread)_0.2s_both] ${flip ? "rotate-180" : ""} ${className}`}>
      <pattern id="tz-frise" width="40" height="16" patternUnits="userSpaceOnUse">
        <path d="M6 13C14 3 26 3 34 13" fill="none" stroke="var(--color-clay-light)" strokeWidth="3" strokeLinecap="round" />
        <circle cx="20" cy="12.6" r="2.6" fill="var(--color-sun)" />
      </pattern>
      <rect width="100%" height="16" fill="url(#tz-frise)" />
    </svg>
  );
}

/* Longueurs des brins, irrégulières comme de vraies fibres */
const STRANDS = [
  { id: "a", colors: ["#8f3f1f", "#b5522b", "#c8372d"], lengths: [42, 56, 48, 62, 45, 58, 52] },
  { id: "b", colors: ["#f0b941", "#e0804c", "#d99a2b"], lengths: [36, 50, 42, 55, 39, 47, 52] },
  { id: "c", colors: ["#1f5a45", "#e3ede6", "#2e6e54"], lengths: [26, 38, 30, 42, 34, 28, 40] },
];

/** Rideau de raffia : trois nappes de brins que le défilement fait balancer. */
export function Raffia({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden="true" className={`raffia pointer-events-none relative h-[66px] overflow-visible ${className}`}>
      {STRANDS.map(({ id, colors, lengths }, layer) => (
        <svg key={id} className="absolute inset-x-0 top-0 h-full w-full">
          <pattern id={`tz-raffia-${id}`} width="49" height="66" patternUnits="userSpaceOnUse" x={layer * 3}>
            {lengths.map((l, i) => (
              <path key={i} d={`M${i * 7 + 3.5} 0V${l}`} stroke={colors[i % 3]} strokeWidth="4.6" strokeLinecap="round" />
            ))}
          </pattern>
          <rect width="100%" height="66" fill={`url(#tz-raffia-${id})`} />
        </svg>
      ))}
    </div>
  );
}
