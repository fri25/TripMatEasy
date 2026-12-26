/**
 * Le plat ajouté s'envole vers le panier en suivant une petite boucle, comme le fil du logo.
 * Purement décoratif : le panier est déjà à jour quand l'animation part.
 */
export function flyToCart(from: Element, photo?: string) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !CSS.supports("offset-path", "path('M0 0L1 1')")) return;
  const target = [...document.querySelectorAll("[data-cart]")].find((e) => e.getClientRects().length);
  if (!target) return;

  const a = from.getBoundingClientRect();
  const b = target.getBoundingClientRect();
  const x1 = a.left + a.width / 2;
  const y1 = a.top + a.height / 2;
  const x2 = b.left + Math.min(40, b.width / 2);
  const y2 = b.top + b.height / 2;
  // Boucle à mi-chemin, au-dessus du trajet
  const mx = (x1 + x2) / 2;
  const my = Math.min(y1, y2) - 70;
  const r = 26;

  const dot = document.createElement("div");
  dot.setAttribute("aria-hidden", "true");
  Object.assign(dot.style, {
    position: "fixed", left: "0", top: "0", width: "46px", height: "46px", borderRadius: "50%", zIndex: "60", pointerEvents: "none",
    background: photo ? `center / cover url("${photo}")` : "var(--color-clay)", border: "3px solid #fff", boxShadow: "0 8px 20px rgb(18 54 42 / 0.35)",
    offsetPath: `path("M${x1} ${y1}C${x1} ${my + 30} ${mx + 60} ${my - r} ${mx} ${my - r}A${r} ${r} 0 1 0 ${mx + 0.1} ${my - r}C${mx - 70} ${my - r} ${x2} ${(my + y2) / 2} ${x2} ${y2}")`,
    offsetRotate: "0deg",
  });
  document.body.append(dot);
  dot
    .animate(
      [
        { offsetDistance: "0%", scale: 0.6, opacity: 1 },
        { offsetDistance: "55%", scale: 1, opacity: 1, offset: 0.55 },
        { offsetDistance: "100%", scale: 0.35, opacity: 0.9 },
      ],
      { duration: 780, easing: "cubic-bezier(0.45, 0.05, 0.4, 1)" },
    )
    .finished.catch(() => {})
    .finally(() => dot.remove());
}
