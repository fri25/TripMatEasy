import type { Metadata } from "next";
import Link from "next/link";
import { ArrowIcon } from "@/components/icons";
import { DOTS, RING, THREAD } from "@/components/motion/Thread";

export const metadata: Metadata = { title: "Page introuvable" };

/** Adresse inconnue : le fil s'arrête en route, et on propose de reprendre du départ. */
export default function NotFound() {
  return (
    <main className="bg-weave flex min-h-dvh flex-col items-center justify-center gap-8 px-6 py-16 text-center text-white">
      <svg viewBox="0 0 400 230" role="img" aria-label="Erreur 404" className="w-full max-w-[420px] overflow-visible">
        <path d={THREAD} fill="none" stroke="rgb(255 255 255 / 0.12)" strokeWidth="20" strokeLinecap="round" />
        <path d={THREAD} pathLength="1" fill="none" stroke="var(--color-clay)" strokeWidth="20" strokeLinecap="round" className="draw" style={{ strokeDasharray: "0.72 2" }} />
        <circle cx={DOTS.start[0]} cy={DOTS.start[1]} r="12" fill="#fff" />
        <text x={RING.x} y={RING.y + 17} textAnchor="middle" fill="#fff" className="pop [transform-box:fill-box] [transform-origin:center] font-display text-[50px] font-black [--wait:700ms]">404</text>
      </svg>
      <div className="flex max-w-md flex-col gap-3">
        <h1 className="rise font-display text-[34px] leading-tight text-balance lg:text-5xl">Le chemin s&apos;arrête ici</h1>
        <p className="rise text-[16px] leading-relaxed text-white/85 [--i:2]">Cette page n&apos;existe pas ou n&apos;existe plus. This page does not exist.</p>
      </div>
      <Link href="/" className="press rise group flex h-14 items-center gap-2 rounded-full bg-clay px-7 text-[17px] font-bold text-white [--i:4] hover:bg-clay-dark hover:text-white">
        Retour à l&apos;accueil <ArrowIcon className="transition-transform duration-300 ease-soft group-hover:translate-x-1" />
      </Link>
    </main>
  );
}
