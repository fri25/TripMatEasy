"use client";

import { useEffect, useState, type ReactNode } from "react";
import { LangSwitch, useT } from "@/lib/lang";
import { LogoMark } from "./Logo";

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

type Step = { title: [string, string]; text: [string, string]; art: ReactNode };

/**
 * Guide de première connexion : quatre écrans pour comprendre le parcours repas
 * (trouver, commander et payer, garder son numéro, retirer). Affiché une fois par téléphone
 * après la connexion, et à la demande depuis la page Aide.
 */
export function WelcomeGuide({ onDone, doneLabel }: { onDone: () => void; doneLabel?: [string, string] }) {
  const t = useT();
  const [i, setI] = useState(0);

  const steps: Step[] = [
    {
      title: ["Trouvez à manger autour de vous", "Find food around you"],
      text: [
        "« Autour de moi » montre les maquis, stands et restaurants les plus proches, avec le temps à pied et les plats du jour.",
        "“Nearby” shows the closest maquis, food stalls and restaurants, with walking time and today's dishes.",
      ],
      art: <NearbyArt />,
    },
    {
      title: ["Commandez, payez comme vous voulez", "Order and pay your way"],
      text: [
        "Payez tout de suite par MTN MoMo ou Moov Money, ou choisissez « Payer sur place » : vous réglez le vendeur au retrait, sans frais.",
        "Pay right away with MTN MoMo or Moov Money, or choose “Pay at pickup”: you pay the seller in cash, with no fee.",
      ],
      art: <PayArt />,
    },
    {
      title: ["Gardez votre numéro de retrait", "Keep your pickup number"],
      text: [
        "Chaque commande reçoit un numéro court. Il reste dans « Commandes », même sans réseau.",
        "Every order gets a short number. It stays in “Orders”, even with no network.",
      ],
      art: <TicketArt />,
    },
    {
      title: ["Allez la chercher quand c'est prêt", "Pick it up when it's ready"],
      text: [
        "Vous recevez un WhatsApp (ou un SMS) et la page affiche votre numéro en grand. Montrez-le au vendeur.",
        "You get a WhatsApp message (or an SMS) and the page shows your number full screen. Show it to the seller.",
      ],
      art: <ReadyArt />,
    },
  ];
  const last = i === steps.length - 1;
  const step = steps[i];

  function finish() {
    markSeen();
    onDone();
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") setI((n) => Math.min(n + 1, steps.length - 1));
      if (e.key === "ArrowLeft") setI((n) => Math.max(n - 1, 0));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [steps.length]);

  return (
    <section aria-labelledby="guide-title" className="flex min-h-dvh flex-col bg-forest text-white lg:mx-auto lg:my-10 lg:min-h-0 lg:w-full lg:max-w-lg lg:overflow-hidden lg:rounded-3xl lg:shadow-float">
      <div className="flex items-center justify-between px-5 pt-5">
        <LogoMark className="size-10" />
        <div className="flex items-center gap-2">
          <LangSwitch tone="light" />
          {!last && (
            <button type="button" onClick={finish} className="h-11 rounded-full px-3 text-[15px] font-semibold text-mint-ink">
              {t("Passer", "Skip")}
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-center px-6 py-6">
        <div aria-hidden className="mx-auto flex h-56 w-full max-w-xs items-center justify-center">
          {step.art}
        </div>
        <p className="mt-6 text-[15px] font-bold text-clay-light">
          {t("Étape", "Step")} {i + 1} / {steps.length}
        </p>
        <h1 id="guide-title" className="mt-1 font-display text-[30px] leading-[1.08] font-extrabold" aria-live="polite">
          {t(...step.title)}
        </h1>
        <p className="mt-3 max-w-md text-[17px] leading-relaxed text-white/90">{t(...step.text)}</p>
      </div>

      <div className="flex flex-col gap-4 px-6 pb-[max(24px,env(safe-area-inset-bottom))]">
        <div className="flex justify-center gap-2">
          {steps.map((s, n) => (
            <button
              key={n}
              type="button"
              onClick={() => setI(n)}
              aria-label={`${t("Étape", "Step")} ${n + 1}`}
              aria-current={n === i ? "step" : undefined}
              className="flex size-11 items-center justify-center"
            >
              <span className={`block h-2.5 rounded-full transition-all ${n === i ? "w-7 bg-clay-light" : "w-2.5 bg-white/35"}`} />
            </button>
          ))}
        </div>
        <div className="flex gap-3">
          {i > 0 && (
            <button type="button" onClick={() => setI(i - 1)} className="h-14 flex-1 rounded-[18px] border-2 border-white/30 text-base font-bold">
              {t("Retour", "Back")}
            </button>
          )}
          <button
            type="button"
            onClick={last ? finish : () => setI(i + 1)}
            className="h-14 flex-[2] rounded-[18px] bg-clay text-base font-bold text-white hover:bg-clay-dark"
          >
            {last ? t(...(doneLabel ?? ["C'est parti", "Let's go"])) : t("Suivant", "Next")}
          </button>
        </div>
      </div>
    </section>
  );
}

/* Illustrations : quelques formes en CSS, aucun fichier à télécharger (3G). */

function NearbyArt() {
  return (
    <div className="flex w-full flex-col gap-2.5">
      {[
        ["Maquis Chez Tanti", "4"],
        ["Stand du marché", "7"],
        ["Restaurant La Plage", "12"],
      ].map(([name, min], n) => (
        <div key={name} className={`flex items-center gap-3 rounded-2xl bg-white p-2.5 text-ink ${n === 0 ? "" : "opacity-80"}`}>
          <span className="flex size-12 shrink-0 flex-col items-center justify-center rounded-xl bg-forest text-cream">
            <span className="font-display text-lg leading-none font-black">{min}</span>
            <span className="text-[12px] font-bold">min</span>
          </span>
          <span className="flex-1 text-[15px] font-bold">{name}</span>
          <span className="rounded-full bg-clay px-2.5 py-1 text-[12px] font-bold text-white">→</span>
        </div>
      ))}
    </div>
  );
}

function PayArt() {
  return (
    <div className="grid w-full grid-cols-2 gap-3">
      <div className="flex flex-col items-center gap-2 rounded-2xl bg-white p-4 text-ink">
        <span className="flex h-16 w-10 items-end justify-center rounded-lg border-4 border-forest pb-1">
          <span className="size-1.5 rounded-full bg-forest" />
        </span>
        <span className="text-[14px] font-bold">MoMo · Moov</span>
      </div>
      <div className="flex flex-col items-center gap-2 rounded-2xl bg-sun p-4 text-night">
        <span className="flex h-16 w-full items-center justify-center rounded-lg bg-white/60 font-display text-xl font-black">2 000 F</span>
        <span className="text-[14px] font-bold">Cash</span>
      </div>
    </div>
  );
}

function TicketArt() {
  return (
    <div className="relative flex w-56 flex-col items-center rounded-3xl bg-cream px-6 py-6 text-ink shadow-float">
      <span className="absolute top-1/2 -left-3 size-6 -translate-y-1/2 rounded-full bg-forest" />
      <span className="absolute top-1/2 -right-3 size-6 -translate-y-1/2 rounded-full bg-forest" />
      <span className="text-[13px] font-bold tracking-wide text-muted">N°</span>
      <span className="font-display text-6xl leading-none font-black tracking-wide">A-042</span>
      <span className="mt-3 w-full border-t-2 border-dashed border-sand-deep pt-3 text-center text-[14px] font-semibold">2 × Poisson braisé</span>
    </div>
  );
}

function ReadyArt() {
  return (
    <div className="flex w-full flex-col items-center gap-3">
      <div className="w-full rounded-2xl rounded-bl-md bg-[#dcf8c6] px-4 py-3 text-[15px] font-semibold text-ink shadow-float">
        A-042 ✓
      </div>
      <div className="flex w-40 flex-col items-center rounded-3xl bg-lagoon px-4 py-6 text-white">
        <span className="font-display text-4xl leading-none font-black">A-042</span>
      </div>
    </div>
  );
}
