import type { Metadata } from "next";
import { BottomNav } from "@/components/BottomNav";
import { Screen } from "@/components/motion/Screen";
import { PageHeader } from "@/components/ui";
import credits from "@/data/photo-credits.json";

export const metadata: Metadata = { title: "Crédits photos" };

/**
 * Crédits des photos libres de droits (Wikimedia Commons) utilisées sur le site et dans la
 * démo. Les licences CC BY et CC BY-SA demandent de citer l'auteur, la licence et la source.
 */
export default function PhotoCreditsPage() {
  return (
    <>
      <Screen>
      <PageHeader title="Crédits photos" subtitle="Photos libres de droits issues de Wikimedia Commons, utilisées selon leur licence. Merci à leurs auteurs." />
      <ul className="flex flex-col gap-3 px-4 py-5 lg:mx-auto lg:grid lg:w-full lg:max-w-6xl lg:grid-cols-2 lg:gap-4 lg:px-8 lg:py-12">
        {credits.map((c) => (
          <li key={c.key} className="reveal flex flex-col gap-1 rounded-[24px] bg-white p-5 text-[15px] shadow-card [--lift:14px]">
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
      <p className="px-5 pb-8 text-[14px] text-muted lg:mx-auto lg:max-w-6xl">
        Les photos sont redimensionnées et recadrées pour l&apos;affichage. Les établissements, plats et avis de la démo sont fictifs.
      </p>
      </Screen>
      <BottomNav />
    </>
  );
}
