import type { Route } from "next";
import Link from "next/link";
import type { CSSProperties } from "react";
import { BedIcon, ForkIcon } from "@/components/icons";
import { FORWARD } from "@/components/motion/Screen";
import { DOTS, RING, THREAD } from "@/components/motion/Thread";
import { cityLink } from "@/lib/links";
import { Landscape } from "./Landscape";

/** Le bouche-à-oreille : un fil qui s'emmêle à chaque coup de téléphone. */
const TANGLE =
  "M58 52C128 14 214 40 200 96C190 134 128 128 134 86C142 34 262 24 322 104C360 158 304 200 252 176C204 152 222 100 264 118C312 142 256 222 190 204C146 192 116 194 82 222C46 254 74 312 130 304C184 296 178 238 138 246C96 256 118 334 190 340C236 344 268 336 304 336";

/** La phrase du voyageur, posée sur le fil. `at` : moment de la scène où le morceau apparaît. */
const CALLS = [
  { text: "Vous appelez", x: 18.5, y: 13, at: 3 },
  { text: "un collègue, qui appelle", x: 69, y: 26, at: 14 },
  { text: "un cousin, qui connaît", x: 29, y: 55.5, at: 25 },
  { text: "peut-être quelqu'un.", x: 71, y: 84, at: 36, unsure: true },
];

/**
 * L'histoire de Tripizi, jouée par le défilement : le soir tombe, le fil s'emmêle d'un appel à
 * l'autre, puis on tire dessus et il devient la boucle du logo, de la chambre au repas.
 * Sans animations (réglage du téléphone, ancien navigateur), les deux moments s'affichent l'un
 * sous l'autre.
 */
export function Story() {
  return (
    <section aria-labelledby="histoire" className="story relative mt-14 lg:mt-24">
      <div className="story-stage sky isolate overflow-hidden rounded-[40px] text-white lg:rounded-none" data-sky="couchant">
        <span aria-hidden className="story-night absolute inset-0 -z-10 bg-[linear-gradient(180deg,var(--color-forest-dark)_45%,rgb(11_36_25/0)_86%)]" />
        <span aria-hidden className="absolute inset-0 -z-20"><Landscape city="tanguieta" lit={[true, true, false, true, true, true, false, true, true, true, false, true, true, true, false, true]} /></span>

        <div className="story-text story-a flex flex-col gap-3 px-5 lg:gap-5 lg:px-0">
          <h2 id="histoire" className="font-display text-2xl leading-[1.06] text-balance lg:text-display">Vous arrivez à Tanguiéta pour une mission de trois jours.</h2>
          <p className="max-w-md text-base leading-relaxed text-white">Il vous faut un bon hôtel avant la nuit, puis un endroit où manger.</p>
        </div>

        <div className="story-draw relative mx-auto aspect-[400/370] w-full max-w-[430px] lg:max-w-[560px]">
          <svg viewBox="0 0 400 370" aria-hidden="true" className="absolute inset-0 size-full overflow-visible">
            <path d={TANGLE} pathLength="1" fill="none" stroke="var(--color-clay-light)" strokeWidth="9" strokeLinecap="round" className="story-thread" />
          </svg>
          <p>
            {CALLS.map(({ text, x, y, at, unsure }) => (
              <span
                key={text}
                className="absolute -translate-1/2"
                style={{ left: `${x}%`, top: `${y}%` }}
              >
                <span
                  className={`story-node block rounded-full px-3.5 py-2 text-sm leading-tight font-bold whitespace-nowrap lg:px-5 lg:py-3 lg:text-base ${unsure ? "border-2 border-dashed border-cream/70 bg-forest-dark text-cream" : "bg-cream text-forest shadow-lift"}`}
                  style={{ "--at": `${at}%` } as CSSProperties}
                >
                  {text}{" "}
                </span>
              </span>
            ))}
          </p>
        </div>

        <div className="story-text story-b flex flex-col gap-3 px-5 lg:gap-5 lg:px-0">
          <p className="font-display text-2xl leading-[1.06] font-extrabold tracking-[-0.015em] text-balance lg:text-display">Avec Tripizi, vous cherchez directement sur votre téléphone.</p>
          <p className="max-w-md text-base leading-relaxed text-white">Vous réservez votre chambre ou commandez votre repas, puis vous payez par Mobile Money.</p>
        </div>

        <div className="story-draw story-b relative mx-auto aspect-[400/370] w-full max-w-[430px] lg:max-w-[560px]">
          <svg viewBox="0 -60 400 370" aria-hidden="true" className="absolute inset-0 size-full overflow-visible">
            <path d={THREAD} pathLength="1" fill="none" stroke="var(--color-clay)" strokeWidth="21" strokeLinecap="round" className="story-loop" />
            <g className="story-home [transform-box:fill-box] [transform-origin:center]">
              <circle cx={RING.x} cy={RING.y} r="60" fill="var(--color-cream)" />
              <path transform={`translate(${RING.x - 40} ${RING.y - 41}) scale(1.34)`} fill="var(--color-forest)" d="M30 8L54 32H48V52H36V40a6 6 0 0 0-12 0V52H12V32H6Z" />
            </g>
            <circle cx={DOTS.start[0]} cy={DOTS.start[1]} r="11.5" fill="#fff" className="story-loop-dot" />
            <circle cx={DOTS.end[0]} cy={DOTS.end[1]} r="11.5" fill="#fff" className="story-loop-dot" />
          </svg>
          <End href={cityLink("/hotels", "tanguieta")} Icon={BedIcon} className="top-[74%] left-[4%]">Votre chambre</End>
          <End href={cityLink("/restaurants", "tanguieta")} Icon={ForkIcon} className="top-[65%] right-[4%]">Votre repas</End>
        </div>
      </div>
    </section>
  );
}

function End({ href, Icon, className, children }: { href: string; Icon: typeof BedIcon; className: string; children: string }) {
  return (
    <span className={`story-end absolute ${className}`}>
      <Link href={href as Route} transitionTypes={FORWARD} className="press flex h-11 items-center gap-2 rounded-full bg-sun px-4 text-base font-extrabold whitespace-nowrap text-night shadow-lift hover:text-night lg:h-13 lg:px-6">
        <Icon size={19} /> {children}
      </Link>
    </span>
  );
}
