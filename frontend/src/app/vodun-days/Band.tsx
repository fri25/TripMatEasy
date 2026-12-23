/**
 * Frise de triangles jaune / rouge / sarcelle, motif propre à Mission&Séjour pour l'ambiance
 * festival (esprit textile d'Afrique de l'Ouest). Volontairement différent du motif de
 * l'organisateur officiel des Vodun Days. SVG inline : aucun téléchargement.
 */
const COLORS = ["var(--color-sun)", "var(--color-flame)", "var(--color-lagoon)"];

export function Band({ className = "", flip = false }: { className?: string; flip?: boolean }) {
  const triangles = Array.from({ length: 48 }, (_, i) => {
    const x = i * 10;
    const up = i % 2 === 0;
    const points = up ? `${x},12 ${x + 5},0 ${x + 10},12` : `${x},0 ${x + 5},12 ${x + 10},0`;
    return <polygon key={i} points={points} fill={COLORS[Math.floor(i / 2) % 3]} opacity={up ? 1 : 0.85} />;
  });

  return (
    <svg viewBox="0 0 480 12" preserveAspectRatio="none" aria-hidden="true" className={`block h-3 w-full ${flip ? "rotate-180" : ""} ${className}`}>
      {triangles}
    </svg>
  );
}
