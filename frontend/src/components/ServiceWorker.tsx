"use client";

import { useEffect } from "react";

/**
 * Enregistre /sw.js (consultation hors ligne des réservations et des reçus).
 *
 * À la première visite, la page est chargée avant que le service worker ne la contrôle :
 * on lui envoie la liste des fichiers déjà chargés (JS, CSS, polices) pour qu'il les garde.
 * Sans eux, la page ne pourrait pas s'afficher hors ligne.
 */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .then(() => navigator.serviceWorker.ready)
      .then((registration) => {
        const urls = performance.getEntriesByType("resource").map((entry) => entry.name);
        registration.active?.postMessage({ type: "warm", urls });
      })
      .catch(() => {});
  }, []);

  return null;
}
