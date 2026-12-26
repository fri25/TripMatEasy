/*
 * La boucle du logo en grand : un point de départ, le fil qui monte, fait le tour de l'anneau
 * et repart vers l'arrivée. Mêmes proportions que le logo, dans un repère de 400 × 230.
 */
export const THREAD = "M36 172C78 104 146 46 216 44A84 84 0 1 1 215.9 44C292 42 340 84 366 138";
/** Centre et rayon intérieur de l'anneau, pour y loger une photo ou un numéro. */
export const RING = { x: 216, y: 128, inner: 73 };
export const DOTS = { start: [24, 190], end: [374, 158] } as const;

/** Position CSS de l'intérieur de l'anneau, en % du cadre 400 × 230. */
export const ringBox = {
  left: `${((RING.x - RING.inner) / 400) * 100}%`,
  top: `${((RING.y - RING.inner) / 230) * 100}%`,
  width: `${((RING.inner * 2) / 400) * 100}%`,
};

/** Petite boucle pour les attentes : le fil tourne tant que ça travaille. */
export function LoopLoader({ className = "w-24", tone = "dark" }: { className?: string; tone?: "dark" | "light" }) {
  return (
    <svg viewBox="0 0 400 230" aria-hidden="true" className={className}>
      <path d={THREAD} fill="none" stroke={tone === "dark" ? "var(--color-sand-deep)" : "rgb(255 255 255 / 0.18)"} strokeWidth="20" strokeLinecap="round" />
      <path d={THREAD} pathLength="1" fill="none" stroke="var(--color-clay-light)" strokeWidth="20" strokeLinecap="round" className="thread-run" />
    </svg>
  );
}

/** Réussite : la boucle se ferme, puis la coche se trace au centre. */
export function LoopDone({ className = "w-56" }: { className?: string }) {
  return (
    <svg viewBox="0 0 400 230" aria-hidden="true" className={className}>
      <path d={THREAD} pathLength="1" fill="none" stroke="var(--color-clay)" strokeWidth="20" strokeLinecap="round" className="draw" />
      <g className="pop [transform-box:fill-box] [transform-origin:center] [--wait:800ms]">
        <circle cx={RING.x} cy={RING.y} r="58" fill="var(--color-forest)" />
      </g>
      <path d="M190 129L209 148L244 109" pathLength="1" fill="none" stroke="#fff" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" className="draw [--draw:450ms] [--wait:1100ms]" />
      <circle cx={DOTS.start[0]} cy={DOTS.start[1]} r="12" fill="var(--color-forest)" />
      <circle cx={DOTS.end[0]} cy={DOTS.end[1]} r="12" fill="var(--color-forest)" className="pop [transform-box:fill-box] [transform-origin:center] [--wait:1000ms]" />
    </svg>
  );
}

/** Le fil en filigrane dans un en-tête : traverse toute la largeur en une boucle. */
export function HeaderThread({ className = "", stroke = "var(--color-clay)" }: { className?: string; stroke?: string }) {
  return (
    <svg viewBox="0 0 400 230" aria-hidden="true" className={`pointer-events-none absolute overflow-visible ${className}`}>
      <path d="M-120 300C-20 170 120 46 216 44A84 84 0 1 1 215.9 44C330 42 430 110 520 260" pathLength="1" fill="none" stroke={stroke} strokeWidth="20" strokeLinecap="round" className="draw [--draw:1.6s]" />
    </svg>
  );
}
