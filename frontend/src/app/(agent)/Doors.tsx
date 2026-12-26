import type { Route } from "next";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { ArrowIcon, BedIcon, CheckIcon, ReceiptIcon } from "@/components/icons";
import { FORWARD } from "@/components/motion/Screen";

const SUPPORT = process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP ?? "";
const JOIN = `https://wa.me/${SUPPORT}?text=${encodeURIComponent("Bonjour, je voudrais inscrire mon établissement sur Tripizi.")}`;

/**
 * Les trois publics de Tripizi : trois portes de la maison du logo. Chacune s'ouvre quand elle
 * arrive sous les yeux, et montre ce que la personne trouvera vraiment derrière.
 */
export function Doors() {
  return (
    <section aria-labelledby="portes" className="pt-14 lg:pt-28">
      <h2 id="portes" className="reveal px-5 font-display text-[30px] text-balance [--lift:14px] lg:mx-auto lg:w-full lg:max-w-6xl lg:px-8 lg:text-center lg:text-6xl">
        Une porte ouverte pour chacun
      </h2>
      <ul className="nav-hidden-scrollbar flex snap-x snap-mandatory scroll-px-5 gap-4 overflow-x-auto px-5 pt-6 pb-4 lg:mx-auto lg:grid lg:w-full lg:max-w-6xl lg:grid-cols-3 lg:gap-12 lg:overflow-visible lg:px-8 lg:pt-14">
        <Door
          leaf="bg-forest"
          title="Agents et voyageurs"
          text="Trouvez où dormir et où manger sur place."
          action={<Action href="/vodun-days">Chercher autour de moi</Action>}
          i={0}
        >
          <PickupTicket />
        </Door>
        <Door
          leaf="bg-clay"
          title="Ministères et structures"
          text="Organisez vos missions de groupe depuis un seul espace."
          action={<Action href="/structure">Organiser une mission</Action>}
          i={1}
        >
          <Mission />
        </Door>
        <Door
          leaf="bg-sun"
          title="Hôtels, restaurants et petits commerces"
          text="Faites-vous connaître des gens de passage."
          action={
            <>
              <Action href={JOIN} external>Inscrire mon établissement</Action>
              <Link href="/partenaire" transitionTypes={FORWARD} className="press flex h-11 items-center px-1 text-[15px] font-bold text-clay underline underline-offset-4 hover:text-clay-dark">Déjà partenaire</Link>
            </>
          }
          i={2}
        >
          <OrderMessage />
        </Door>
      </ul>
    </section>
  );
}

function Door({ leaf, title, text, action, i, children }: { leaf: string; title: string; text: string; action: ReactNode; i: number; children: ReactNode }) {
  return (
    <li className="door flex w-[80%] max-w-[330px] shrink-0 snap-start flex-col gap-5 lg:w-auto lg:max-w-none" style={{ "--i": i } as CSSProperties}>
      <div aria-hidden className="arch relative flex aspect-[4/4.6] w-full items-end justify-center overflow-hidden bg-[radial-gradient(90%_70%_at_50%_100%,#fff,var(--color-sand-deep))] shadow-[inset_0_10px_40px_rgb(18_54_42/0.18)] perspective-[900px]">
        {children}
        {/* Le battant : fermé, il cache tout ; il s'ouvre vers l'intérieur et reste sur le côté */}
        <div className={`door-leaf arch absolute inset-0 origin-left ${leaf}`}>
          <span className="arch absolute inset-[9%] bg-white/10" />
          <span className="absolute top-[54%] right-[13%] size-4 rounded-full bg-cream shadow-card" />
        </div>
      </div>
      <div className="flex flex-col gap-1.5 lg:flex-1">
        <h3 className="font-display text-[22px] leading-tight font-extrabold text-balance lg:text-[28px]">{title}</h3>
        <p className="text-[15px] leading-relaxed text-muted lg:text-lg">{text}</p>
      </div>
      <div className="flex flex-col items-start gap-1">{action}</div>
    </li>
  );
}

function Action({ href, external = false, children }: { href: string; external?: boolean; children: ReactNode }) {
  const className = "press group flex h-12 items-center gap-2 rounded-full bg-forest px-5 text-[15px] font-bold text-white hover:text-white lg:h-13 lg:px-6";
  const arrow = <ArrowIcon size={17} className="transition-transform duration-300 ease-soft group-hover:translate-x-1" />;
  return external ? (
    <a href={href} className={className}>{children} {arrow}</a>
  ) : (
    <Link href={href as Route} transitionTypes={FORWARD} className={className}>{children} {arrow}</Link>
  );
}

/* Ce qu'il y a derrière chaque porte : des exemples, dessinés comme dans l'application. */

/** Voyageur : le numéro de retrait, prêt. */
function PickupTicket() {
  return (
    <div className="mb-[13%] flex w-[72%] flex-col items-center rounded-[26px] bg-forest px-4 pt-4 pb-5 text-white shadow-lift">
      <span className="text-[12px] text-mint-ink">Numéro de retrait</span>
      <span className="font-poster text-[46px] leading-none lg:text-[56px]">A-042</span>
      <span className="mt-3 flex items-center gap-1.5 rounded-full bg-sun px-3 py-1 text-[13px] font-extrabold text-night"><CheckIcon size={14} /> C&apos;est prêt</span>
    </div>
  );
}

/** Structure : douze agents répartis dans deux hôtels, une seule facture. */
function Mission() {
  return (
    <div className="mb-[11%] flex w-[76%] flex-col gap-2">
      <span className="self-center rounded-full bg-forest px-3.5 py-1.5 text-[13px] font-bold text-white">Mission de 12 agents</span>
      {[7, 5].map((n, i) => (
        <span key={n} className="flex items-center gap-2 rounded-[18px] bg-white px-3 py-2.5 text-[13px] font-bold text-forest shadow-card">
          <BedIcon size={18} className="shrink-0 text-clay" /> Hôtel {i + 1}
          <span className="ml-auto text-muted">{n} agents</span>
        </span>
      ))}
      <span className="flex items-center justify-center gap-2 rounded-[18px] bg-sun px-3 py-2.5 text-[14px] font-extrabold text-night shadow-card">
        <ReceiptIcon size={18} /> Une seule facture
      </span>
    </div>
  );
}

/** Commerçant : la commande arrive par WhatsApp, un bouton suffit. */
function OrderMessage() {
  return (
    <div className="mb-[12%] flex w-[76%] flex-col overflow-hidden rounded-[22px] rounded-bl-[6px] bg-white text-[13px] text-ink shadow-lift">
      <span className="flex flex-col gap-0.5 px-4 pt-3.5 pb-3">
        <span className="font-extrabold text-forest">Nouvelle commande A-042</span>
        <span>2 × Akassa, poisson frit</span>
        <span>1 × Jus de bissap</span>
      </span>
      <span className="flex items-center justify-center gap-1.5 border-t border-line py-3 text-[14px] font-extrabold text-clay"><CheckIcon size={15} /> En préparation</span>
    </div>
  );
}
