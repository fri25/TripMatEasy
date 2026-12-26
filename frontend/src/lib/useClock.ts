"use client";

import { useSyncExternalStore } from "react";
import { beninClock, type Clock } from "./hours";

const subscribe = (onChange: () => void) => {
  const timer = setInterval(onChange, 15_000);
  document.addEventListener("visibilitychange", onChange);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", onChange);
  };
};

/**
 * Heure du Bénin, qui avance toute seule. `first` : l'heure donnée par le serveur, pour que la page
 * reçue et la page reprise par le navigateur soient identiques (null dans une partie prérendue).
 */
export function useClock(first: Clock): Clock;
export function useClock(first?: null): Clock | null;
export function useClock(first: Clock | null = null): Clock | null {
  return useSyncExternalStore<Clock | null>(subscribe, beninClock, () => first);
}
