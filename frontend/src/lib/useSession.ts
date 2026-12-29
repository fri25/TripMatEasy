"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { session } from "./api";

const subscribe = (onChange: () => void) => {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
};

/** Indique si un jeton est présent ; false côté serveur et pendant l'hydratation. */
export function useHasToken() {
  return useSyncExternalStore(subscribe, () => !!session.token(), () => false);
}

/** Renvoie vers /connexion si l'utilisateur n'a pas de jeton. */
export function useRequireAuth() {
  const router = useRouter();
  const pathname = usePathname();
  const hasToken = useHasToken();

  useEffect(() => {
    // Lecture directe du stockage : fiable même pendant l'hydratation. Rejoué si la session expire (401).
    if (!session.token()) {
      router.replace(`/connexion?next=${encodeURIComponent(pathname + window.location.search)}`);
    }
  }, [router, pathname, hasToken]);

  return hasToken;
}

/** Pour les actions (réserver, commander) : redirige vers la connexion si besoin. */
export function ensureLoggedIn(router: ReturnType<typeof useRouter>, next: string): boolean {
  if (session.token()) return true;
  router.push(`/connexion?next=${encodeURIComponent(next)}`);
  return false;
}
