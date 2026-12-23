/**
 * Frise Tripizi : arcs et points repris du logo (la boucle au-dessus des « i »), en terre
 * cuite et safran. Motif propre à Tripizi, différent de celui de l'organisateur des Vodun Days.
 * SVG inline : aucun téléchargement.
 */
export function Band({ className = "", flip = false }: { className?: string; flip?: boolean }) {
  const arcs = Array.from({ length: 12 }, (_, i) => {
    const x = i * 40;
    return (
      <g key={i}>
        <path d={`M${x + 6} 13C${x + 14} 3 ${x + 26} 3 ${x + 34} 13`} fill="none" stroke="var(--color-clay-light)" strokeWidth="3" strokeLinecap="round" />
        <circle cx={x + 20} cy="13" r="2.6" fill="var(--color-sun)" />
      </g>
    );
  });

  return (
    <svg viewBox="0 0 480 16" preserveAspectRatio="none" aria-hidden="true" className={`block h-4 w-full ${flip ? "rotate-180" : ""} ${className}`}>
      {arcs}
    </svg>
  );
}
