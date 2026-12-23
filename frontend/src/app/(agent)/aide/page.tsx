import type { Metadata } from "next";
import Link from "next/link";
import { BottomNav } from "@/components/BottomNav";
import { ChatIcon } from "@/components/icons";

export const metadata: Metadata = { title: "Aide" };

const SUPPORT = process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP ?? "";

/** Assistance : contact WhatsApp avec l'équipe (CDC 4.1.8). */
export default function HelpPage() {
  return (
    <>
      <header className="bg-forest px-5 pt-6 pb-5 text-white lg:px-page lg:py-10">
        <h1 className="font-display text-xl font-semibold lg:text-3xl">Aide</h1>
      </header>
      <div className="flex flex-col gap-3 px-4 pt-4 lg:mx-auto lg:w-full lg:max-w-3xl lg:px-8 lg:pt-8">
        <Link href="/aide/guide" className="flex items-center gap-3 rounded-[18px] bg-forest p-4 text-white hover:text-white">
          <span className="flex size-11 items-center justify-center rounded-full bg-clay font-display text-lg font-black">?</span>
          <span className="flex flex-col">
            <span className="text-[15px] font-semibold">Comment ça marche · How it works</span>
            <span className="text-[13px] text-mint-ink">Trouver, commander, payer, retirer : le guide en 4 étapes.</span>
          </span>
        </Link>
        <a
          href={`https://wa.me/${SUPPORT}?text=${encodeURIComponent("Bonjour, j'ai besoin d'aide sur Tripizi.")}`}
          className="flex items-center gap-3 rounded-[18px] bg-white p-4 text-ink"
        >
          <span className="flex size-11 items-center justify-center rounded-full bg-mint text-forest">
            <ChatIcon />
          </span>
          <span className="flex flex-col">
            <span className="text-[15px] font-semibold">Écrire à l&apos;équipe sur WhatsApp</span>
            <span className="text-[13px] text-muted">Réservation, commande, paiement, reçu : on vous répond.</span>
          </span>
        </a>
      </div>
      <div className="h-4 lg:h-16" />
      <BottomNav />
    </>
  );
}
