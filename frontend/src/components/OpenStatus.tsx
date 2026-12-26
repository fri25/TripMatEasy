"use client";

import { hourText, openState, type Clock, type Opening } from "@/lib/hours";
import { useT } from "@/lib/lang";
import { useClock } from "@/lib/useClock";

/**
 * « Ouvert jusqu'à 23 h », « Ouvre à 7 h » ou « Fermé », à l'heure du Bénin et mis à jour tout seul.
 * Rien du tout si le vendeur n'a pas donné ses horaires : on n'annonce que ce qu'on sait.
 */
export function OpenStatus({ place, now, className = "" }: { place: Opening; now: Clock; className?: string }) {
  const clock = useClock(now);
  const t = useT();
  const state = openState(place, clock);
  if (!state) return null;

  return (
    <span className={`inline-flex items-center gap-1.5 font-bold ${state.open ? "text-forest" : "text-muted"} ${className}`}>
      <span aria-hidden className={`size-2 shrink-0 rounded-full ${state.open ? "bg-[#2e9e63]" : "border-2 border-muted/60"}`} />
      {state.open
        ? t(`Ouvert jusqu'à ${hourText(state.until)}`, `Open until ${state.until}`)
        : state.opens
          ? t(`Ouvre à ${hourText(state.opens)}`, `Opens at ${state.opens}`)
          : t("Fermé pour le moment", "Closed for now")}
    </span>
  );
}
