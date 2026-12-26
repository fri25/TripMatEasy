"use client";

import { useEffect, useRef, useState, type ReactNode, type TouchEvent } from "react";
import { LangSwitch, useT } from "@/lib/lang";
import { ArrowIcon, BackIcon, CheckIcon, ForkIcon, PhoneIcon } from "./icons";
import { Logo } from "./Logo";

const SEEN_KEY = "tz.guide.seen";

/** Le guide a-t-il déjà été vu sur ce téléphone ? */
export function guideSeen(): boolean {
  try {
    return localStorage.getItem(SEEN_KEY) === "1";
  } catch {
    return false;
  }
}

function markSeen() {
  try {
    localStorage.setItem(SEEN_KEY, "1");
  } catch {
    // navigation privée : le guide reviendra à la prochaine connexion, sans gravité
  }
}

type Step = { title: [string, string]; text: [string, string]; scene: ReactNode };

const STEPS: Step[] = [
  {
    title: ["Trouvez à manger autour de vous", "Find food around you"],
    text: [
      "« Autour de moi » montre les maquis, stands et restaurants les plus proches, avec le temps à pied et les plats du jour.",
      "“Nearby” shows the closest maquis, food stalls and restaurants, with walking time and today's dishes.",
    ],
    scene: <NearbyScene />,
  },
  {
    title: ["Commandez, payez comme vous voulez", "Order and pay your way"],
    text: [
      "Payez tout de suite par MTN MoMo ou Moov Money, ou choisissez « Payer sur place » : vous réglez le vendeur au retrait, sans frais.",
      "Pay right away with MTN MoMo or Moov Money, or choose “Pay at pickup”: you pay the seller in cash, with no fee.",
    ],
    scene: <PayScene />,
  },
  {
    title: ["Gardez votre numéro de retrait", "Keep your pickup number"],
    text: [
      "Chaque commande reçoit un numéro court. Il reste dans « Commandes », même sans réseau.",
      "Every order gets a short number. It stays in “Orders”, even with no network.",
    ],
    scene: <TicketScene />,
  },
  {
    title: ["Allez la chercher quand c'est prêt", "Pick it up when it's ready"],
    text: [
      "Vous recevez un WhatsApp (ou un SMS) et la page affiche votre numéro en grand. Montrez-le au vendeur.",
      "You get a WhatsApp message (or an SMS) and the page shows your number full screen. Show it to the seller.",
    ],
    scene: <ReadyScene />,
  },
];

/**
 * Guide de première connexion : quatre scènes pour comprendre le parcours repas (trouver,
 * commander et payer, garder son numéro, retirer). Affiché une fois par téléphone après la
 * connexion, et à la demande depuis la page Aide. On avance au bouton, au doigt ou au clavier ;
 * le fil du logo se trace d'une étape à l'autre.
 */
export function WelcomeGuide({ onDone, doneLabel }: { onDone: () => void; doneLabel?: [string, string] }) {
  const t = useT();
  const [{ i, back }, setPos] = useState({ i: 0, back: false });
  const touch = useRef<{ x: number; y: number } | null>(null);

  const go = (to: number) => setPos((p) => (to === p.i || to < 0 || to >= STEPS.length ? p : { i: to, back: to < p.i }));
  const step = STEPS[i];
  const last = i === STEPS.length - 1;

  function finish() {
    markSeen();
    onDone();
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (by) setPos((p) => (STEPS[p.i + by] ? { i: p.i + by, back: by < 0 } : p));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function onTouchEnd(e: TouchEvent) {
    const from = touch.current;
    touch.current = null;
    if (!from) return;
    const dx = e.changedTouches[0].clientX - from.x;
    const dy = e.changedTouches[0].clientY - from.y;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) go(i + (dx < 0 ? 1 : -1));
  }

  return (
    <section
      aria-labelledby="guide-title"
      onTouchStart={(e) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
      onTouchEnd={onTouchEnd}
      className="bg-weave flex min-h-dvh flex-col overflow-hidden text-white lg:mx-auto lg:my-10 lg:min-h-[640px] lg:w-[calc(100%-4rem)] lg:max-w-6xl lg:rounded-[48px] lg:shadow-lift"
    >
      <div className="flex items-center justify-between px-5 pt-5 lg:px-10 lg:pt-8">
        <Logo tone="light" className="h-9 w-auto" draw="[--draw:1.4s]" />
        <div className="flex items-center gap-1">
          <LangSwitch tone="light" />
          <button type="button" onClick={finish} className={`press h-11 rounded-full px-4 text-[15px] font-bold text-mint-ink transition-opacity hover:text-white ${last ? "invisible opacity-0" : ""}`}>
            {t("Passer", "Skip")}
          </button>
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-center gap-7 py-6 lg:grid lg:grid-cols-2 lg:items-center lg:gap-0 lg:px-10">
        <div key={`scene-${i}`} aria-hidden className="mx-auto flex h-[270px] w-[310px] items-center justify-center lg:scale-[1.3]">
          {step.scene}
        </div>
        <div className="px-6 lg:order-first lg:px-0">
          <div key={`text-${i}`} style={{ animation: `${back ? "tz-from-left" : "tz-from-right"} 0.55s var(--ease-soft) both` }} className="min-h-[196px] lg:min-h-[250px]">
            <h1 id="guide-title" className="font-display text-[31px] text-balance lg:text-5xl" aria-live="polite">
              <span className="sr-only">{t("Étape", "Step")} {i + 1} / {STEPS.length} : </span>
              {t(...step.title)}
            </h1>
            <p className="mt-3 max-w-md text-[17px] leading-relaxed text-white/90 lg:mt-5 lg:text-lg">{t(...step.text)}</p>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-5 px-6 pb-[max(24px,env(safe-area-inset-bottom))] lg:flex-row lg:items-center lg:justify-between lg:px-10 lg:pb-10">
        <Progress at={i} onStep={go} label={t("Étape", "Step")} />
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => go(i - 1)}
            disabled={i === 0}
            aria-label={t("Retour", "Back")}
            className="press flex size-14 shrink-0 items-center justify-center rounded-full bg-white/12 text-white transition-opacity disabled:opacity-35"
          >
            <BackIcon size={22} />
          </button>
          <button
            type="button"
            onClick={last ? finish : () => go(i + 1)}
            className="press group flex h-14 flex-1 items-center justify-center gap-2 rounded-full bg-clay px-8 text-[17px] font-bold text-white hover:bg-clay-dark lg:flex-none"
          >
            {last ? t(...(doneLabel ?? ["C'est parti", "Let's go"])) : t("Suivant", "Next")}
            <ArrowIcon className="transition-transform duration-300 ease-soft group-hover:translate-x-1" />
          </button>
        </div>
      </div>
    </section>
  );
}

/* --- Avancement : le fil fait une boucle autour de chaque étape --- */

const X = [50, 150, 250, 350];
const LINKS = X.map((x, n) => `${n ? `M${x - 100} 8C${x - 70} 8 ${x - 70} 57 ${x - 50} 57S${x - 30} 8 ${x} 8` : `M-20 57C10 57 20 8 ${x} 8`}A22 22 0 1 1 ${x - 0.1} 8`);

function Progress({ at, onStep, label }: { at: number; onStep: (n: number) => void; label: string }) {
  return (
    <div className="relative mx-auto w-full max-w-[400px] lg:mx-0">
      <svg viewBox="0 0 400 64" aria-hidden="true" className="block w-full overflow-visible">
        {LINKS.map((d, n) => (
          <path key={n} d={d} fill="none" stroke="rgb(255 255 255 / 0.13)" strokeWidth="7" strokeLinecap="round" />
        ))}
        {LINKS.map((d, n) => (
          <path
            key={n}
            d={d}
            pathLength="1"
            fill="none"
            stroke="var(--color-clay)"
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray="1 2"
            className="transition-[stroke-dashoffset] duration-700 ease-thread"
            style={{ strokeDashoffset: n <= at ? 0 : 1.03 }}
          />
        ))}
      </svg>
      <div className="absolute inset-0 grid grid-cols-4">
        {X.map((x, n) => (
          <button key={x} type="button" onClick={() => onStep(n)} aria-label={`${label} ${n + 1}`} aria-current={n === at ? "step" : undefined} className="relative rounded-2xl">
            <span className={`absolute top-[47%] left-1/2 -translate-1/2 font-display text-[17px] leading-none font-black transition-[color,scale] duration-500 ease-spring ${n === at ? "scale-125 text-white" : n < at ? "text-white/80" : "text-white/50"}`}>{n + 1}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/* --- Scènes : des formes et des tracés, aucune image à télécharger (3G) --- */

function NearbyScene() {
  return (
    <div className="pop relative size-[262px] overflow-hidden rounded-full bg-[#e9e3d3]">
      <svg viewBox="0 0 262 262" className="size-full">
        <g fill="none" stroke="#fff" strokeLinecap="round">
          <path d="M-10 190C70 180 130 206 280 160" strokeWidth="17" />
          <path d="M84 -10C92 70 70 140 96 280" strokeWidth="13" />
          <path d="M-10 74C80 92 160 60 280 84" strokeWidth="11" />
          <path d="M196 -10C186 70 210 150 190 280" strokeWidth="11" />
        </g>
        <path d="M212 190C236 200 250 226 236 262L280 262V170Z" fill="#cfe0d6" />
        <path d="M82 186C84 140 82 110 84 84C120 86 160 72 192 76" pathLength="1" fill="none" stroke="var(--color-clay)" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" className="draw [--draw:1.1s] [--wait:500ms]" />
      </svg>
      <span className="absolute top-[186px] left-[82px] -translate-1/2">
        <span className="block size-5 rounded-full border-4 border-white bg-forest shadow-card" />
        <span className="absolute inset-0 rounded-full bg-forest" style={{ animation: "tz-ring 1.8s ease-out 3 both" }} />
      </span>
      {[
        [192, 76, 1500, true],
        [60, 118, 1650, false],
        [150, 226, 1750, false],
      ].map(([x, y, wait, main]) => (
        // Le repère grandit depuis sa pointe, posée exactement sur le lieu
        <span key={String(x)} className="pop absolute size-0" style={{ left: Number(x), top: Number(y), ["--wait" as string]: `${wait}ms` }}>
          <span className={`absolute -rotate-45 rounded-[50%_50%_50%_4px] shadow-card ${main ? "-top-[63px] -left-[26px] flex size-13 bg-clay text-white" : "-top-[43px] -left-[18px] flex size-9 bg-forest text-cream"} items-center justify-center`}>
            <ForkIcon size={main ? 24 : 16} className="rotate-45" />
          </span>
        </span>
      ))}
      <span className="pop absolute top-[104px] left-[108px] rounded-full bg-forest px-3.5 py-1.5 text-[15px] font-bold text-white [--wait:1800ms]">4 min</span>
    </div>
  );
}

function PayScene() {
  return (
    <div className="relative h-[230px] w-[290px]">
      <span className="absolute inset-0 rotate-[7deg]">
        <span className="rise absolute top-10 right-0 flex h-[136px] w-[228px] flex-col justify-between rounded-[22px] bg-sun py-4 pr-4 pl-[88px] text-night shadow-lift [--wait:350ms]">
          <span className="flex items-center justify-between text-[15px] font-bold">
            <span>Cash</span>
            <span className="size-9 rounded-full border-[5px] border-night/15" />
          </span>
          <span className="font-display text-[32px] leading-none font-black whitespace-nowrap">2 000 F</span>
        </span>
      </span>
      <span className="absolute inset-0 -rotate-6">
        <span className="rise absolute top-4 left-3 flex h-[204px] w-[116px] flex-col items-center gap-3 rounded-[26px] border-[6px] border-night bg-cream px-2 pt-6 text-ink shadow-lift">
          <PhoneIcon size={26} className="text-clay" />
          <span className="text-center text-[14px] leading-tight font-bold">MoMo<br />Moov</span>
          <span className="pop flex size-13 items-center justify-center rounded-full bg-forest text-white [--wait:1000ms]">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12.5l4.5 4.5L19 7.5" pathLength="1" className="draw [--draw:400ms] [--wait:1200ms]" />
            </svg>
          </span>
        </span>
      </span>
    </div>
  );
}

/** Numéro qui se compose chiffre par chiffre, comme sur la page de la commande. */
function Digits({ wait, className }: { wait: number; className: string }) {
  return (
    <span className={`flex font-display leading-none font-black [perspective:400px] ${className}`}>
      {[..."A-042"].map((c, n) => (
        <span key={n} style={{ animation: `tz-digit 0.6s var(--ease-spring) ${wait + n * 90}ms both` }}>{c}</span>
      ))}
    </span>
  );
}

function TicketScene() {
  const notch = "radial-gradient(circle 12px at 0 62%, #0000 97%, #000) 0 0 / 51% 100% no-repeat, radial-gradient(circle 12px at 100% 62%, #0000 97%, #000) 100% 0 / 51% 100% no-repeat";
  return (
    <div className="rise -rotate-3 drop-shadow-[0_18px_30px_rgb(6_20_14/0.4)]">
      <div className="flex w-[244px] flex-col items-center rounded-[30px] bg-cream text-ink" style={{ mask: notch }}>
        <span className="pt-6 text-[14px] font-bold text-muted">N°</span>
        <Digits wait={350} className="pt-1 pb-7 text-[66px]" />
        <span className="w-[calc(100%-48px)] border-t-[3px] border-dotted border-sand-deep" />
        <span className="flex w-full items-center gap-3 px-6 pt-5 pb-6 text-[15px] font-bold">
          <span className="pop flex size-10 items-center justify-center rounded-full bg-mint text-forest [--wait:900ms]"><ForkIcon size={18} /></span>
          2 × Poisson braisé
        </span>
      </div>
    </div>
  );
}

function ReadyScene() {
  return (
    <div className="relative h-[262px] w-[290px]">
      <div className="rise absolute bottom-0 left-1/2 h-[250px] w-[142px] -translate-x-1/2 overflow-hidden rounded-[30px] border-[7px] border-night bg-forest-dark">
        <span className="absolute inset-0 origin-bottom bg-clay" style={{ animation: "tz-grow 0.8s var(--ease-soft) 0.9s both" }} />
        <span className="absolute inset-0 flex flex-col items-center justify-center gap-3 pt-10">
          <Digits wait={1200} className="text-[33px]" />
          <span className="pop flex size-11 items-center justify-center rounded-full bg-white text-clay [--wait:1700ms]"><CheckIcon size={24} /></span>
        </span>
      </div>
      <div className="absolute inset-x-0 top-5" style={{ animation: "tz-drop 0.6s var(--ease-spring) 0.35s both" }}>
        <div className="flex items-center gap-3 rounded-[22px] bg-[#dcf8c6] p-3 text-ink shadow-lift">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#1f7a4d] text-white"><PhoneIcon size={18} /></span>
          <span className="flex flex-1 flex-col gap-1.5">
            <span className="font-display text-[17px] leading-none font-black">A-042</span>
            <span className="h-2 w-3/4 rounded-full bg-ink/15" />
          </span>
        </div>
      </div>
    </div>
  );
}
