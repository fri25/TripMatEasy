"use client";

import type { Route } from "next";
import Link from "next/link";
import { createContext, use, useState, type CSSProperties, type ReactNode } from "react";
import { ArrowIcon, BedIcon, ClockIcon, ForkIcon, UserIcon } from "@/components/icons";
import { Logo } from "@/components/Logo";
import { FORWARD } from "@/components/motion/Screen";
import { DOTS, ringBox, THREAD } from "@/components/motion/Thread";
import { money } from "@/lib/format";
import { openState, skyAt, timeOf, type Clock, type Opening } from "@/lib/hours";
import { useClock } from "@/lib/useClock";
import { Landscape, MAX_HOUSES } from "./Landscape";

export type HomeMode = "manger" | "dormir";

const HomeModeContext = createContext<{ mode: HomeMode; setMode: (m: HomeMode) => void }>({ mode: "manger", setMode: () => {} });
export const useHomeMode = () => use(HomeModeContext);

/* Deux vues de l'accueil : la photo dans l'anneau, le mot du titre et la recherche changent ensemble. */
const VIEWS: Record<HomeMode, { photo: string; text: string }> = {
  manger: {
    photo: "/images/accueil-manger.webp",
    text: "Payez par Mobile Money, ou directement sur place.",
  },
  dormir: {
    photo: "/images/accueil-dormir.webp",
    text: "Prix affichés et chambres libres à vos dates.",
  },
};
const MODES = Object.keys(VIEWS) as HomeMode[];

/**
 * En-tête de l'accueil : on arrive dans une ville qu'on ne connaît pas. Le ciel est celui de l'heure
 * qu'il est au Bénin, le paysage celui de la ville, et le fil du logo mène au repas ou au lit.
 * `scene` et `facts` viennent du serveur (ville demandée, adresses ouvertes).
 */
export function HomeStage({ scene, facts, children }: { scene: ReactNode; facts: ReactNode; children: ReactNode }) {
  const [mode, setMode] = useState<HomeMode>("manger");
  // La photo « Dormir » n'est téléchargée que si on la demande
  const [seen, setSeen] = useState<HomeMode[]>(["manger"]);
  const [turn, setTurn] = useState(0);
  const clock = useClock();

  function change(next: HomeMode) {
    if (next === mode) return;
    setMode(next);
    setSeen((s) => (s.includes(next) ? s : [...s, next]));
    setTurn((n) => n + 1);
  }

  return (
    <HomeModeContext value={{ mode, setMode: change }}>
      <header data-sky={clock ? skyAt(clock) : undefined} className="sky relative isolate overflow-hidden rounded-b-[40px] px-5 pt-5 pb-28 text-white lg:rounded-b-[56px] lg:px-page lg:pt-10 lg:pb-64">
        <Stars />
        {scene}
        <div className="flex items-center justify-between lg:hidden">
          <Logo tone="light" draw="accueil" className="h-11 w-auto" />
          <Link href="/reservations" aria-label="Mon compte" className="press flex size-11 items-center justify-center rounded-full bg-white/12 text-white">
            <UserIcon />
          </Link>
        </div>

        <div className="lg:grid lg:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)] lg:items-center lg:gap-6">
          <div className="flex flex-col gap-3 pt-5 lg:gap-4 lg:pt-0">
            <h1 className="rise font-display">
              <span className="block text-[min(14.4vw,62px)] leading-[0.98] tracking-[-0.03em] lg:text-[clamp(68px,6.6vw,96px)] lg:leading-[0.94]">
                Trouvez où{" "}
                <span className="swap">
                  {MODES.map((m, i) => (
                    <span key={m} data-on={m === mode} data-side={i < MODES.indexOf(mode) ? "before" : "after"} aria-hidden={m !== mode} className="text-clay-light">
                      {m},
                    </span>
                  ))}
                </span>
              </span>
              <span className="mt-2.5 block max-w-[17em] text-[min(5.6vw,24px)] leading-[1.22] font-bold tracking-normal text-balance text-white/92 lg:mt-4 lg:text-[clamp(26px,2.2vw,32px)]">même dans une ville que vous ne connaissez pas.</span>
            </h1>
            <p key={mode} className="rise hidden max-w-[36rem] text-lg leading-relaxed text-white [--i:2] lg:block">
              {VIEWS[mode].text}
            </p>
          </div>

          <div className="relative mx-auto mt-1 w-full max-w-[420px] lg:mt-0 lg:max-w-none">
            {/* L'anneau est l'astre de la scène : soleil le jour, lune la nuit */}
            <span aria-hidden className="absolute -z-10 aspect-square -translate-1/4 scale-[1.5] rounded-full bg-[radial-gradient(circle,var(--halo)_30%,transparent_68%)]" style={{ left: ringBox.left, top: ringBox.top, width: "73%" }} />
            <svg viewBox="0 0 400 230" aria-hidden="true" className="block w-full overflow-visible">
              <path d={THREAD} pathLength="1" fill="none" stroke="var(--color-clay)" strokeWidth="21" strokeLinecap="round" className="draw [--draw:1.5s] [--wait:200ms]" />
              {[DOTS.start, DOTS.end].map(([x, y], i) => (
                <circle key={i} cx={x} cy={y} r="11.5" fill="#fff" className="pop [transform-box:fill-box] [transform-origin:center]" style={{ "--wait": i ? "1450ms" : "100ms" } as CSSProperties} />
              ))}
              {/* À chaque changement, un grain de safran parcourt le fil */}
              {turn > 0 && <circle key={turn} r="8" fill="var(--color-sun)" style={{ offsetPath: `path("${THREAD}")`, animation: "tz-along 0.95s var(--ease-thread) both" }} />}
            </svg>

            <div className="absolute aspect-square overflow-hidden rounded-full bg-forest-dark" style={ringBox}>
              {/* La maison du logo, avant que la photo ne s'ouvre */}
              <svg viewBox="0 0 60 60" aria-hidden="true" className="pop absolute inset-[26%] size-[48%] text-white [--wait:500ms]">
                <path fill="currentColor" d="M30 8L54 32H48V52H36V40a6 6 0 0 0-12 0V52H12V32H6Z" />
              </svg>
              {MODES.filter((m) => seen.includes(m)).map((m) => (
                <HeroPhoto key={m} src={VIEWS[m].photo} on={m === mode} first={m === "manger"} />
              ))}
            </div>
            {facts}
          </div>
        </div>
      </header>

      {children}
    </HomeModeContext>
  );
}

export interface HomeCity {
  slug: string;
  name: string;
  /** Heure du serveur, reprise telle quelle au premier affichage */
  now: Clock;
  eateries: Opening[];
  hotels: { count: number; from: number | null };
}

const isOpen = (clock: Clock) => (p: Opening) => openState(p, clock)?.open === true;

/** Le paysage de la ville. Les portes éclairées sont les adresses ouvertes pour ce qu'on cherche. */
export function HomeScene({ city }: { city: HomeCity }) {
  const { mode } = useHomeMode();
  const clock = useClock(city.now);
  const houses = Math.min(MAX_HOUSES, Math.max(city.eateries.length, city.hotels.count));
  const on = mode === "manger" ? city.eateries.filter(isOpen(clock)).length : city.hotels.count;
  return <Landscape city={city.slug} lit={Array.from({ length: houses }, (_, i) => i < on)} />;
}

/** Deux étiquettes posées sur le fil : l'heure là-bas, et ce qu'on y trouve en ce moment. */
export function HomeFacts({ city }: { city: HomeCity }) {
  const { mode } = useHomeMode();
  const clock = useClock(city.now);
  const open = city.eateries.filter(isOpen(clock)).length;
  const { count, from } = city.hotels;
  const s = (n: number) => (n > 1 ? "s" : "");

  // Pas encore de repas dans cette ville : on montre au moins où dormir
  const eating = mode === "manger" && city.eateries.length > 0;
  const label = eating
    ? open > 0
      ? `${open} ouvert${s(open)} maintenant`
      : `${city.eateries.length} adresse${s(city.eateries.length)}`
    : count > 0 && `${count} hôtel${s(count)}${from ? ` dès ${money(from)} F` : ""}`;

  return (
    <>
      <span className="pop absolute top-[17%] left-0 flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[13px] font-bold text-forest shadow-lift [--wait:900ms] lg:px-4 lg:py-2.5 lg:text-[15px]">
        <ClockIcon size={16} className="text-clay" />
        <span>
          <span className="tabular-nums">{timeOf(clock)}</span> à {city.name}
        </span>
      </span>
      {label && (
        <Link
          key={mode}
          href={`${eating ? "/restaurants" : "/hotels"}?city=${city.slug}${eating && open > 0 ? "&ouvert=1" : ""}` as Route}
          transitionTypes={FORWARD}
          className="press group absolute top-[76%] right-0 text-forest after:absolute after:-inset-2 hover:text-forest"
        >
          <span className="pop flex items-center gap-1.5 rounded-full bg-sun py-2 pr-2.5 pl-3 text-[13px] font-extrabold shadow-lift [--wait:420ms] lg:py-2.5 lg:pr-3.5 lg:pl-4 lg:text-[15px]">
            {eating ? <ForkIcon size={16} /> : <BedIcon size={16} />}
            {label}
            <ArrowIcon size={14} className="transition-transform duration-300 ease-soft group-hover:translate-x-0.5" />
          </span>
        </Link>
      )}
    </>
  );
}

const STARS = [[8, 9, 3], [21, 30, 2], [33, 6, 2], [46, 20, 3], [57, 7, 2], [66, 33, 2], [74, 13, 3], [83, 26, 2], [91, 8, 2], [95, 40, 3], [4, 46, 2], [52, 44, 2]];

/** Quelques étoiles, la nuit seulement. */
function Stars() {
  return (
    <span aria-hidden className="stars absolute inset-0 -z-20">
      {STARS.map(([x, y, r]) => (
        <span key={x} className="absolute rounded-full bg-cream/45" style={{ left: `${x}%`, top: `${y}%`, width: r, height: r }} />
      ))}
    </span>
  );
}

/** Photo de l'anneau : l'iris s'ouvre après le premier affichage, pour que la transition joue aussi à l'arrivée. */
function HeroPhoto({ src, on, first }: { src: string; on: boolean; first: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- image locale déjà compressée (crédits : /credits-photos)
    <img
      src={src}
      alt=""
      fetchPriority={first ? "high" : undefined}
      data-on={on}
      className="iris absolute inset-0 size-full object-cover starting:[clip-path:circle(0%_at_50%_50%)]"
      style={first ? { transitionDelay: on ? "0.15s" : undefined } : undefined}
    />
  );
}

export function ModeIcon({ mode }: { mode: HomeMode }) {
  return mode === "manger" ? <ForkIcon size={18} /> : <BedIcon size={18} />;
}
