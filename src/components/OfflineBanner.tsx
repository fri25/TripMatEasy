"use client";

import { useOffline } from "next/offline";
import { useEffect, useState } from "react";

const at = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/**
 * Hors ligne, ou données affichées depuis le cache du téléphone (service worker) :
 * l'utilisateur sait ce qu'il voit et de quand ça date.
 */
export function OfflineBanner() {
  const offline = useOffline();
  const [cachedAt, setCachedAt] = useState<string | null>(null);

  useEffect(() => {
    const sw = navigator.serviceWorker;
    if (!sw) return;
    const onMessage = (e: MessageEvent) => e.data?.type === "cached" && setCachedAt(e.data.at);
    const onOnline = () => setCachedAt(null);
    sw.addEventListener("message", onMessage);
    window.addEventListener("online", onOnline);
    return () => {
      sw.removeEventListener("message", onMessage);
      window.removeEventListener("online", onOnline);
    };
  }, []);

  if (!offline && !cachedAt) return null;

  return (
    <div role="status" className="sticky top-0 z-50 bg-amber px-4 py-2 text-center text-xs font-semibold text-white">
      {offline ? "Hors ligne : " : "Réseau lent : "}
      {cachedAt ? `données enregistrées le ${at.format(new Date(cachedAt))}.` : "vos réservations restent consultables."} Les actions reprendront au retour du réseau.
    </div>
  );
}
