import type { Metadata } from "next";
import Link from "next/link";
import { BottomNav } from "@/components/BottomNav";
import { ArrowIcon, BookingsIcon, ChatIcon, ChevronIcon, ReceiptIcon } from "@/components/icons";
import { FORWARD, Screen } from "@/components/motion/Screen";
import { DOTS, THREAD } from "@/components/motion/Thread";
import { PageHeader } from "@/components/ui";
import { EnglishGuide } from "./EnglishGuide";
import { supportLink } from "@/lib/site";

export const metadata: Metadata = { title: "Aide", description: "Réserver une chambre, commander un repas, payer par Mobile Money, retrouver ses reçus : les réponses de Tripizi.", alternates: { canonical: "/aide" } };

const QUESTIONS = [
  {
    q: "Où est mon numéro de retrait ?",
    a: "Dans l'onglet « Commandes ». Touchez la commande : le numéro s'affiche en grand, même sans réseau si vous l'avez déjà ouverte sur ce téléphone.",
  },
  {
    q: "Puis-je payer directement le vendeur ?",
    a: "Oui, pour les repas à emporter. Choisissez « Payer sur place » au moment de commander : vous réglez au retrait, sans frais.",
  },
  {
    q: "Je n'ai pas reçu la demande de paiement",
    a: "Vérifiez que le téléphone est allumé et que le numéro est le bon, puis relancez le paiement depuis la commande ou la réservation. Vous n'êtes débité qu'après avoir saisi votre code secret.",
  },
  {
    q: "Où retrouver mes reçus ?",
    a: "Dans « Mes reçus ». Chaque paiement confirmé y laisse un PDF à télécharger ou à montrer.",
  },
];

/** Assistance : guide en images, questions courantes et contact WhatsApp avec l'équipe (CDC 4.1.8). */
export default function HelpPage() {
  return (
    <>
      <Screen>
        <PageHeader title="Besoin d'un coup de main ?" subtitle="Le guide en quatre étapes, les questions courantes, et une équipe qui vous répond." />

        <div className="flex flex-col gap-4 px-4 pt-5 lg:mx-auto lg:grid lg:w-full lg:max-w-6xl lg:grid-cols-[1.15fr_1fr] lg:items-start lg:gap-8 lg:px-8 lg:pt-12">
          <div className="flex flex-col gap-4 lg:gap-5">
            <div className="rise press group relative isolate flex flex-col gap-1 overflow-hidden rounded-[32px] bg-clay p-6 pt-[178px] text-white lg:p-8 lg:pt-[224px]">
              <svg viewBox="0 0 400 230" aria-hidden="true" className="absolute top-3 right-2 -z-10 w-[270px] lg:top-4 lg:right-6 lg:w-[340px]">
                <path d={THREAD} fill="none" stroke="rgb(255 255 255 / 0.18)" strokeWidth="20" strokeLinecap="round" />
                <path d={THREAD} pathLength="1" fill="none" stroke="#fff" strokeWidth="20" strokeLinecap="round" className="draw [--draw:1.8s] [--wait:250ms]" />
                <circle cx={DOTS.start[0]} cy={DOTS.start[1]} r="12" fill="var(--color-forest)" />
              </svg>
              {/* Le lien couvre toute la carte ; le bouton « English » reste au-dessus */}
              <Link href="/aide/guide" transitionTypes={FORWARD} className="font-display text-xl leading-tight font-extrabold after:absolute after:inset-0 hover:text-white lg:text-2xl">Comment ça marche</Link>
              <span className="flex items-center justify-between gap-4 text-base text-white">
                Trouver, commander, payer, retirer.
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-white text-clay transition-transform duration-500 ease-spring group-hover:translate-x-1"><ArrowIcon /></span>
              </span>
              <EnglishGuide className="relative mt-2 self-start" />
            </div>

            <a
              href={supportLink("Bonjour, j'ai besoin d'aide sur Tripizi.")}
              className="rise press flex items-center gap-4 rounded-[28px] bg-white p-5 text-ink shadow-card [--i:2]"
            >
              <span className="flex size-13 shrink-0 items-center justify-center rounded-full bg-mint text-forest">
                <ChatIcon size={24} />
              </span>
              <span className="flex flex-col gap-0.5">
                <span className="text-base font-bold">Écrire à l&apos;équipe sur WhatsApp</span>
                <span className="text-base text-muted">Réservation, commande, paiement, reçu : on vous répond.</span>
              </span>
            </a>

            <div className="rise grid grid-cols-[1.25fr_1fr] gap-3 [--i:3]">
              {[
                { href: "/reservations" as const, label: "Mes commandes", Icon: BookingsIcon },
                { href: "/recus" as const, label: "Mes reçus", Icon: ReceiptIcon },
              ].map(({ href, label, Icon }) => (
                <Link key={href} href={href} className="press flex h-14 items-center justify-center gap-2.5 rounded-full bg-white text-base font-bold text-forest shadow-card hover:text-forest">
                  <Icon size={19} /> {label}
                </Link>
              ))}
            </div>
          </div>

          <section aria-labelledby="questions" className="pt-6 lg:pt-0">
            <h2 id="questions" className="px-1 pb-3 font-display text-xl">Questions courantes</h2>
            <div className="overflow-hidden rounded-[28px] bg-white shadow-card">
              {QUESTIONS.map(({ q, a }) => (
                <details key={q} name="aide" className="fold group border-b border-line last:border-0">
                  <summary className="flex min-h-[60px] cursor-pointer list-none items-center justify-between gap-4 px-5 py-3 text-base font-bold [&::-webkit-details-marker]:hidden">
                    {q}
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-sand text-clay transition-[rotate,background-color,color] duration-500 ease-spring group-open:rotate-180 group-open:bg-clay group-open:text-white">
                      <ChevronIcon size={18} />
                    </span>
                  </summary>
                  <p className="px-5 pb-5 text-base leading-relaxed text-muted">{a}</p>
                </details>
              ))}
            </div>
          </section>
        </div>
        <div className="h-8 lg:h-20" />
      </Screen>
      <BottomNav />
    </>
  );
}
