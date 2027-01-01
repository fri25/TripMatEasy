import type { Metadata } from "next";
import Link from "next/link";
import { BottomNav } from "@/components/BottomNav";
import { RING, THREAD } from "@/components/motion/Thread";
import { CTA, CTA_SOFT } from "@/components/ui";
import { PRIVATE_PAGE } from "@/lib/seo";

export const metadata: Metadata = { title: "Hors ligne", robots: PRIVATE_PAGE };

/**
 * Affichée par le service worker pour une page jamais consultée quand le réseau est coupé.
 * Le fil est coupé en route, à l'endroit où l'antenne ne répond plus.
 */
export default function OfflinePage() {
  return (
    <>
      <main className="flex flex-1 flex-col items-center justify-center gap-6 px-6 py-12 text-center">
        <svg viewBox="0 0 400 230" aria-hidden="true" className="w-full max-w-[320px] overflow-visible">
          <path d={THREAD} fill="none" stroke="var(--color-sand-deep)" strokeWidth="20" strokeLinecap="round" />
          <path d={THREAD} pathLength="1" fill="none" stroke="var(--color-clay)" strokeWidth="20" strokeLinecap="round" className="draw" style={{ strokeDasharray: "0.62 2" }} />
          <g fill="none" stroke="var(--color-forest)" strokeWidth="9" strokeLinecap="round" transform={`translate(${RING.x} ${RING.y + 26})`}>
            <path d="M-13 -20A20 20 0 0 1 13 -20" className="rise [--wait:500ms]" />
            <path d="M-28 -36A42 42 0 0 1 28 -36" className="rise [--wait:650ms]" opacity="0.35" />
            <path d="M-43 -52A64 64 0 0 1 43 -52" className="rise [--wait:800ms]" opacity="0.18" />
            <circle r="5" cy="-2" fill="var(--color-forest)" stroke="none" />
          </g>
        </svg>
        <div className="flex flex-col gap-2.5">
          <h1 className="rise font-display text-2xl text-balance lg:text-display">Pas de réseau pour le moment</h1>
          <p className="rise max-w-sm text-base leading-relaxed text-muted [--i:1]">
            Cette page n&apos;a pas encore été ouverte sur ce téléphone. Vos commandes, réservations et reçus déjà consultés restent disponibles.
          </p>
        </div>
        <div className="rise flex w-full max-w-sm flex-col gap-3 [--i:2]">
          <Link href="/reservations" className={CTA}>Mes commandes et réservations</Link>
          <Link href="/recus" className={CTA_SOFT}>Mes reçus</Link>
        </div>
        <p className="rise text-base text-muted [--i:3]">Un paiement confirmé vous est aussi envoyé par message.</p>
      </main>
      <BottomNav />
    </>
  );
}
