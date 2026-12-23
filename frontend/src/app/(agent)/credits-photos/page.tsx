import type { Metadata } from "next";
import { BottomNav } from "@/components/BottomNav";
import credits from "@/data/photo-credits.json";

export const metadata: Metadata = { title: "Crédits photos" };

/**
 * Crédits des photos libres de droits (Wikimedia Commons) utilisées sur le site et dans la
 * démo. Les licences CC BY et CC BY-SA demandent de citer l'auteur, la licence et la source.
 */
export default function PhotoCreditsPage() {
  return (
    <>
      <header className="bg-forest px-5 pt-6 pb-5 text-white lg:px-page lg:py-10">
        <h1 className="font-display text-2xl lg:text-4xl">Crédits photos</h1>
        <p className="mt-1 text-sm text-mint-ink">Photos libres de droits issues de Wikimedia Commons, utilisées selon leur licence. Merci à leurs auteurs.</p>
      </header>
      <ul className="flex flex-col gap-2 px-4 py-4 lg:mx-auto lg:grid lg:w-full lg:max-w-6xl lg:grid-cols-2 lg:px-8">
        {credits.map((c) => (
          <li key={c.key} className="flex flex-col gap-0.5 rounded-[16px] bg-white p-3.5 text-sm">
            <a href={c.source} className="font-semibold text-ink hover:text-clay" rel="noopener" target="_blank">
              {c.title}
            </a>
            <span className="text-muted">
              {c.author} ·{" "}
              {c.license_url ? (
                <a href={c.license_url} className="underline underline-offset-2" rel="noopener license" target="_blank">
                  {c.license}
                </a>
              ) : (
                c.license
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="px-5 pb-6 text-xs text-muted lg:mx-auto lg:max-w-6xl">
        Les photos sont redimensionnées et recadrées pour l&apos;affichage. Les établissements, plats et avis de la démo sont fictifs.
      </p>
      <BottomNav />
    </>
  );
}
