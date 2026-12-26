import Link from "next/link";
import { ArrowIcon, PinIcon, PhoneIcon, TicketIcon, BagIcon } from "@/components/icons";

const STEPS = [
  { Icon: PinIcon, title: "Trouvez", text: "Les vendeurs les plus proches, avec le temps à pied et les plats du jour." },
  { Icon: PhoneIcon, title: "Commandez", text: "Payez par MTN MoMo ou Moov Money, ou réglez le vendeur au retrait, sans frais." },
  { Icon: TicketIcon, title: "Gardez votre numéro", text: "Un numéro court par commande, lisible même sans réseau." },
  { Icon: BagIcon, title: "Retirez", text: "Un message vous prévient quand c'est prêt. Montrez le numéro, c'est à vous." },
];

const X = [150, 450, 750, 1050];
/** PC : le fil fait une boucle autour de chaque étape. */
const LINE = `M-40 92C40 92 80 22 150 22${X.map((x, i) => `A44 44 0 1 1 ${x - 0.1} 22${i < 3 ? `C${x + 90} 22 ${x + 90} 112 ${x + 150} 112S${x + 210} 22 ${x + 300} 22` : "C1130 22 1160 92 1240 92"}`).join("")}`;

/** « Comment ça marche » : le fil se trace pendant qu'on descend et relie les quatre étapes. */
export function HowItWorks() {
  return (
    <section aria-labelledby="etapes" className="bg-weave-night relative mt-14 overflow-hidden rounded-[40px] px-5 py-12 text-white lg:mx-auto lg:mt-24 lg:w-[calc(100%-4rem)] lg:max-w-[84rem] lg:rounded-[56px] lg:px-16 lg:py-20">
      <h2 id="etapes" className="font-display text-[30px] text-balance lg:text-center lg:text-5xl">Votre repas, sans faire la queue</h2>

      <div className="thread-scope relative mt-8 lg:mt-14">
        {/* Téléphone : fil vertical */}
        <span aria-hidden className="absolute top-6 bottom-16 left-[23px] w-1.5 rounded-full bg-white/10 lg:hidden" />
        <span aria-hidden className="thread-fill absolute top-6 bottom-16 left-[23px] w-1.5 origin-top rounded-full bg-clay lg:hidden" />
        <svg viewBox="0 0 1200 134" aria-hidden="true" className="hidden w-full overflow-visible lg:block">
          <path d={LINE} fill="none" stroke="rgb(255 255 255 / 0.1)" strokeWidth="11" strokeLinecap="round" />
          <path d={LINE} pathLength="1" fill="none" stroke="var(--color-clay)" strokeWidth="11" strokeLinecap="round" className="thread-scroll" />
        </svg>

        <ol className="flex flex-col gap-8 lg:-mt-[8.1%] lg:grid lg:grid-cols-4 lg:gap-0">
          {STEPS.map(({ Icon, title, text }) => (
            <li key={title} className="thread-step relative flex items-start gap-5 lg:flex-col lg:items-center lg:gap-9 lg:px-5 lg:text-center">
              <span className="flex size-[52px] shrink-0 items-center justify-center rounded-full bg-cream text-clay">
                <Icon size={24} />
              </span>
              <span className="flex flex-col gap-1 pt-1">
                <span className="font-display text-[21px] font-extrabold lg:text-2xl">{title}</span>
                <span className="text-[15px] leading-relaxed text-white/80">{text}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>

      <Link href="/aide/guide" className="press group mt-10 inline-flex h-12 items-center gap-2 rounded-full bg-white/12 px-5 text-[15px] font-bold text-white hover:bg-white/20 hover:text-white lg:mx-auto lg:mt-12 lg:flex lg:w-fit">
        Voir le guide en images <ArrowIcon size={17} className="transition-transform duration-300 ease-soft group-hover:translate-x-1" />
      </Link>
    </section>
  );
}
