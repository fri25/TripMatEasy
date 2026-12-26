"use client";

import Link from "next/link";
import { createContext, use, useState, type ReactNode } from "react";
import { BedIcon, CheckIcon, ForkIcon, ReceiptIcon, TicketIcon, UserIcon, WalkIcon } from "@/components/icons";
import { Logo } from "@/components/Logo";
import { DOTS, ringBox, THREAD } from "@/components/motion/Thread";

export type HomeMode = "manger" | "dormir";

const HomeModeContext = createContext<{ mode: HomeMode; setMode: (m: HomeMode) => void }>({ mode: "manger", setMode: () => {} });
export const useHomeMode = () => use(HomeModeContext);

/* Deux vues de l'accueil : la photo dans l'anneau, le mot du titre et la recherche changent ensemble. */
const VIEWS: Record<HomeMode, { word: string; photo: string; text: string; chips: { label: string; Icon: typeof BedIcon; at: string }[] }> = {
  manger: {
    word: "manger",
    photo: "/images/accueil-manger.webp",
    text: "Maquis, vendeurs de repas et restaurants autour de vous. Payez par Mobile Money ou sur place.",
    chips: [
      { label: "Temps à pied", Icon: WalkIcon, at: "left-[1%] top-[20%]" },
      { label: "Numéro de retrait", Icon: TicketIcon, at: "right-[1%] top-[82%]" },
    ],
  },
  dormir: {
    word: "dormir",
    photo: "/images/accueil-dormir.webp",
    text: "Hôtels et auberges, avec les prix et les chambres libres à vos dates. Payez par Mobile Money.",
    chips: [
      { label: "Vérifié sur place", Icon: CheckIcon, at: "left-[1%] top-[20%]" },
      { label: "Reçu officiel", Icon: ReceiptIcon, at: "right-[1%] top-[82%]" },
    ],
  },
};
const MODES = Object.keys(VIEWS) as HomeMode[];

/** En-tête de l'accueil : la boucle du logo en grand, qui encadre ce qu'on vient chercher. */
export function HomeStage({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<HomeMode>("manger");
  // La photo « Dormir » n'est téléchargée que si on la demande
  const [seen, setSeen] = useState<HomeMode[]>(["manger"]);
  const [turn, setTurn] = useState(0);

  function change(next: HomeMode) {
    if (next === mode) return;
    setMode(next);
    setSeen((s) => (s.includes(next) ? s : [...s, next]));
    setTurn((n) => n + 1);
  }

  return (
    <HomeModeContext value={{ mode, setMode: change }}>
      <header className="bg-weave relative isolate overflow-hidden rounded-b-[40px] px-5 pt-5 pb-24 text-white lg:rounded-b-[56px] lg:px-page lg:pt-10 lg:pb-32">
        <div className="flex items-center justify-between lg:hidden">
          <Logo tone="light" draw="accueil" className="h-11 w-auto" />
          <Link href="/reservations" aria-label="Mon compte" className="press flex size-11 items-center justify-center rounded-full bg-white/12 text-white">
            <UserIcon />
          </Link>
        </div>

        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-center lg:gap-6">
          <div className="flex flex-col gap-3 pt-6 lg:gap-6 lg:pt-0">
            <h1 className="rise font-display text-[min(9.7vw,44px)] leading-[1.04] lg:text-[clamp(56px,5.6vw,84px)]">
              Bien{" "}
              <span className="swap">
                {MODES.map((m, i) => (
                  <span key={m} data-on={m === mode} data-side={i < MODES.indexOf(mode) ? "before" : "after"} aria-hidden={m !== mode} className="text-clay-light">
                    {VIEWS[m].word},
                  </span>
                ))}
              </span>
              <br />
              où que vous soyez.
            </h1>
            <p key={mode} className="rise max-w-md text-[15px] leading-relaxed text-white/85 [--i:2] lg:text-xl">
              {VIEWS[mode].text}
            </p>
          </div>

          <div className="relative mx-auto mt-1 w-full max-w-[420px] lg:mt-0 lg:max-w-none">
            <svg viewBox="0 0 400 230" aria-hidden="true" className="block w-full overflow-visible">
              <path d={THREAD} pathLength="1" fill="none" stroke="var(--color-clay)" strokeWidth="21" strokeLinecap="round" className="draw [--draw:1.5s] [--wait:200ms]" />
              {[DOTS.start, DOTS.end].map(([x, y], i) => (
                <circle key={i} cx={x} cy={y} r="11.5" fill="#fff" className="pop [transform-box:fill-box] [transform-origin:center]" style={{ "--wait": i ? "1450ms" : "100ms" } as React.CSSProperties} />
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

            {VIEWS[mode].chips.map(({ label, Icon, at }, i) => (
              <span
                key={label}
                className={`pop absolute flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[13px] font-bold text-forest shadow-lift lg:px-4 lg:py-2.5 lg:text-[15px] ${at}`}
                style={{ "--wait": `${(turn ? 420 : 1500) + i * 120}ms` } as React.CSSProperties}
              >
                <Icon size={16} className="text-clay" /> {label}
              </span>
            ))}
          </div>
        </div>
      </header>

      {children}
    </HomeModeContext>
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
