"use client";

import { useSyncExternalStore } from "react";

const subscribe = (onChange: () => void) => {
  window.addEventListener("popstate", onChange);
  return () => window.removeEventListener("popstate", onChange);
};

/**
 * Paramètre d'URL lu dans le navigateur (null au prérendu). Évite useSearchParams,
 * qui imposerait une frontière Suspense pour des écrans entièrement côté client.
 */
export function useQueryParam(name: string): string | null {
  return useSyncExternalStore(subscribe, () => new URLSearchParams(window.location.search).get(name), () => null);
}
