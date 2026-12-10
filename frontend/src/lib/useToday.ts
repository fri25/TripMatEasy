"use client";

import { useSyncExternalStore } from "react";

const noop = () => () => {};

/**
 * Date du jour (AAAA-MM-JJ) lue dans le navigateur uniquement, pour les bornes des
 * champs de date : un `new Date()` au rendu serait figé dans la page prérendue.
 */
export function useToday(): string {
  return useSyncExternalStore(noop, () => new Date().toISOString().slice(0, 10), () => "");
}
