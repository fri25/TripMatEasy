import type { Route } from "next";
import Link from "next/link";
import { catalog } from "@/lib/api";

/* Contour du Bénin simplifié (Natural Earth, domaine public), dans un repère de 286 × 575. */
const BENIN =
  "M82 563L81 560L96 556L93 544L80 527L78 503L74 493L82 493L80 308L77 300L64 287L61 280L57 261L56 223L7 190L8 158L18 133L25 125L32 127L34 125L40 110L55 106L65 92L77 92L80 96L103 92L114 95L136 76L148 57L152 42L148 22L173 16L187 8L191 9L218 32L231 49L244 56L257 70L248 87L248 97L268 125L271 153L278 168L273 185L262 185L256 196L262 208L254 231L236 239L233 242L234 252L216 272L217 283L214 295L208 305L184 308L181 332L176 414L179 437L185 449L182 457L183 486L180 494L184 518L178 549Z";
/** De Tanguiéta à Ouidah, avec la boucle du logo au milieu du pays. */
const ROUTE = "M50 166C42 236 70 300 118 302A35 35 0 1 1 117.9 302C176 302 184 372 168 438S136 524 123 550";
const PLACES: Record<string, [number, number]> = {
  boukoumbe: [36, 206], cobly: [27, 179], kouande: [88, 192], kerou: [125, 148], materi: [32, 159],
  natitingou: [60, 195], ouidah: [123, 550], pehunco: [116, 202], tanguieta: [50, 166], toucountouna: [60, 177],
};

/** D'où vient Tripizi et où il commence : le fil descend de l'Atacora à la côte. */
export async function MapJourney() {
  const cities = await catalog.cities();
  return (
    <section aria-labelledby="carte" className="px-5 pt-16 lg:mx-auto lg:grid lg:w-full lg:max-w-6xl lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:items-center lg:gap-16 lg:px-8 lg:pt-32">
      <div className="flex flex-col gap-4 lg:gap-6">
        <h2 id="carte" className="reveal font-display text-[30px] text-balance [--lift:14px] lg:text-6xl">Né dans l&apos;Atacora, lancé à Ouidah</h2>
        <p className="max-w-lg text-[16px] leading-relaxed text-muted lg:text-xl">
          L&apos;idée est née là où les agents en mission ont du mal à trouver un bon hôtel et un bon repas. Première étape : les Vodun Days de janvier 2027, pour que les visiteurs trouvent les petits commerces qui servent à manger près d&apos;eux.
        </p>
        {!!cities?.length && (
          <nav aria-label="Villes" className="flex flex-col gap-2.5 pt-1">
            <span className="text-[15px] font-bold">Où arrivez-vous ?</span>
            <ul className="flex flex-wrap gap-2">
              {cities.map((c) => (
                <li key={c.id}>
                  <Link href={`/?city=${c.slug}` as Route} className="press flex h-11 items-center rounded-full bg-white px-4 text-[15px] font-bold text-forest shadow-card hover:bg-forest hover:text-white">
                    {c.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </div>

      <div className="thread-scope relative mx-auto mt-10 w-full max-w-[330px] lg:mt-0 lg:max-w-[400px]">
        <svg viewBox="-8 0 302 600" role="img" aria-label="Carte du Bénin : le fil part de Tanguiéta, au nord-ouest, et arrive à Ouidah, sur la côte." className="block w-full overflow-visible">
          <path d={BENIN} fill="var(--color-forest)" stroke="var(--color-forest)" strokeWidth="9" strokeLinejoin="round" />
          {/* La mer, avec les arcs du logo */}
          <g fill="none" stroke="var(--color-mint-ink)" strokeWidth="5" strokeLinecap="round">
            {[24, 76, 128, 180, 232].map((x, i) => <path key={x} d={`M${x} ${583 + (i % 2) * 7}q10-9 20 0q10 9 20 0`} />)}
          </g>
          {Object.entries(PLACES).map(([slug, [x, y]]) => <circle key={slug} cx={x} cy={y} r="3.6" fill="var(--color-mint-ink)" />)}
          <path d={ROUTE} fill="none" stroke="rgb(255 255 255 / 0.12)" strokeWidth="9" strokeLinecap="round" />
          <path d={ROUTE} pathLength="1" fill="none" stroke="var(--color-clay-light)" strokeWidth="9" strokeLinecap="round" className="thread-scroll" />
          <path transform="translate(97.5 316) scale(0.68)" fill="#fff" d="M30 8L54 32H48V52H36V40a6 6 0 0 0-12 0V52H12V32H6Z" />
          {[PLACES.tanguieta, PLACES.ouidah].map(([x, y]) => (
            <g key={y}>
              <circle cx={x} cy={y} r="9" fill="#fff" />
              <circle cx={x} cy={y} r="4" fill="var(--color-clay)" />
            </g>
          ))}
        </svg>
        <span className="reveal absolute top-[24.6%] left-[25%] rounded-full bg-white px-3.5 py-1.5 text-[14px] font-extrabold text-forest shadow-lift lg:text-base">Tanguiéta</span>
        <span className="reveal absolute top-[89%] left-[51%] rounded-full bg-sun px-3.5 py-1.5 text-[14px] font-extrabold text-night shadow-lift lg:text-base">Ouidah</span>
      </div>
    </section>
  );
}
