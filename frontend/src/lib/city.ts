"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { apiFetch } from "./api";
import type { City } from "./types";

/** Ville de lancement, utilisée tant que l'agent n'en a pas choisi une autre. */
export const DEFAULT_CITY = "tanguieta";
export const FALLBACK_CITIES: City[] = [{ id: 0, slug: DEFAULT_CITY, name: "Tanguiéta" }];

const KEY = "tme.city";
const EVENT = "tme:city";

const subscribe = (onChange: () => void) => {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
};

function read(): string {
  try {
    return localStorage.getItem(KEY) ?? DEFAULT_CITY;
  } catch {
    return DEFAULT_CITY;
  }
}

/** Dernière ville choisie par l'agent (navigateur uniquement ; Tanguiéta au prérendu). */
export function useRememberedCity(): string {
  return useSyncExternalStore(subscribe, read, () => DEFAULT_CITY);
}

export function rememberCity(slug: string) {
  try {
    localStorage.setItem(KEY, slug);
  } catch {
    // navigation privée : la ville n'est simplement pas retenue
  }
  window.dispatchEvent(new Event(EVENT));
}

/** Retient la ville de la page affichée (liste d'hôtels ou de restaurants). */
export function RememberCity({ slug }: { slug: string }) {
  useEffect(() => rememberCity(slug), [slug]);
  return null;
}

let citiesRequest: Promise<City[]> | null = null;

/** Villes actives, chargées une seule fois par session de navigation. */
export function useCities(): City[] | null {
  const [cities, setCities] = useState<City[] | null>(null);
  useEffect(() => {
    citiesRequest ??= apiFetch<City[]>("/cities").catch((e) => {
      citiesRequest = null;
      throw e;
    });
    citiesRequest.then(setCities, () => {});
  }, []);
  return cities;
}
