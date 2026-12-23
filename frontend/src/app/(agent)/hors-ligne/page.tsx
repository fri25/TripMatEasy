import type { Metadata } from "next";
import Link from "next/link";
import { BottomNav } from "@/components/BottomNav";

export const metadata: Metadata = { title: "Hors ligne" };

/** Affichée par le service worker pour une page jamais consultée quand le réseau est coupé. */
export default function OfflinePage() {
  return (
    <>
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
        <span className="flex size-16 items-center justify-center rounded-full bg-white text-3xl" aria-hidden>📶</span>
        <h1 className="font-display text-2xl font-semibold">Pas de réseau pour le moment</h1>
        <p className="max-w-sm text-sm text-muted">
          Cette page n&apos;a pas encore été ouverte sur ce téléphone. Vos réservations et vos reçus déjà consultés restent disponibles.
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <Link href="/reservations" className="flex h-12 items-center rounded-2xl bg-lagoon px-5 font-semibold text-white">Mes réservations</Link>
          <Link href="/recus" className="flex h-12 items-center rounded-2xl bg-white px-5 font-semibold text-ink">Mes reçus</Link>
        </div>
        <p className="text-xs text-muted">Un paiement confirmé vous est aussi envoyé par SMS.</p>
      </div>
      <BottomNav />
    </>
  );
}
