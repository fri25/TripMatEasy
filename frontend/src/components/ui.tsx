import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { inPlace } from "@/lib/format";
import { T } from "@/lib/lang";
import { cityLink } from "@/lib/links";
import { ArrowIcon, BackIcon, BedIcon, CheckIcon, ForkIcon } from "./icons";
import { BACK } from "./motion/Screen";
import { HeaderThread, RING, THREAD } from "./motion/Thread";
import { TopNav } from "./TopNav";

/** Bouton d'action principal, et sa version discrète. */
export const CTA = "press flex h-14 items-center justify-center gap-2 rounded-full bg-clay px-7 text-base font-bold text-white hover:bg-clay-dark hover:text-white disabled:opacity-60";
export const CTA_SOFT = "press flex h-12 items-center justify-center gap-2 rounded-full bg-white px-5 text-base font-bold text-forest shadow-card hover:text-forest disabled:opacity-60";

/** Cadre : colonne mobile de 480 px max, pleine largeur sur PC (≥ lg) avec barre de navigation haute. */
export function MobileFrame({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col overflow-x-clip bg-sand lg:max-w-none">
      <TopNav />
      {children}
    </div>
  );
}

export function BackLink({ href, variant = "light", className = "" }: { href: string; variant?: "light" | "glass"; className?: string }) {
  return (
    <Link
      href={href as Route}
      transitionTypes={BACK}
      aria-label="Retour"
      className={`press flex size-11 shrink-0 items-center justify-center rounded-full ${variant === "light" ? "bg-white text-ink shadow-card" : "bg-white/12 text-white"} ${className}`}
    >
      <BackIcon />
    </Link>
  );
}

/** En-tête vert des pages simples (reçus, aide, commandes…) : titre, et la boucle qui traverse le fond. */
export function PageHeader({ title, subtitle, back, aside }: { title: ReactNode; subtitle?: ReactNode; back?: string; aside?: ReactNode }) {
  return (
    <header className="bg-weave relative isolate overflow-hidden rounded-b-[36px] px-5 pt-6 pb-9 text-white lg:rounded-none lg:px-page lg:py-14">
      <HeaderThread className="-top-16 -right-24 -z-10 w-[420px] opacity-35 lg:-top-20 lg:right-[8%] lg:w-[620px]" />
      <div className="flex items-start gap-3">
        {back && <BackLink href={back} variant="glass" className="lg:hidden" />}
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <h1 className="rise font-display text-2xl text-balance lg:text-display">{title}</h1>
          {subtitle && <p className="rise max-w-xl text-base text-white [--i:1]">{subtitle}</p>}
        </div>
        {aside}
      </div>
    </header>
  );
}

/** Emplacement photo. Sans photo : la boucle du logo, avec un lit (et « Photo à venir ») ou des couverts. `drift` : la photo glisse au défilement. */
export function PhotoSlot({ src, alt, label, className = "", drift = false, eager = false, empty = "food", children }: { src?: string; alt: string; label: string; className?: string; empty?: "food" | "bed"; drift?: boolean; eager?: boolean; children?: ReactNode }) {
  return (
    <div className={`relative flex items-center justify-center overflow-hidden bg-sand-deep text-sm text-muted ${drift ? "drift" : ""} ${className}`}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- images déjà compressées côté API (3G)
        <img src={src} alt={alt} loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : undefined} decoding="async" className="absolute inset-0 size-full object-cover transition-[scale] duration-700 ease-soft group-hover:scale-105" />
      ) : (
        <NoPhoto label={label} hotel={empty === "bed"} />
      )}
      {children}
    </div>
  );
}

function NoPhoto({ label, hotel }: { label: string; hotel: boolean }) {
  const Icon = hotel ? BedIcon : ForkIcon;
  return (
    <span className="bg-weave-sand absolute inset-0 flex flex-col items-center justify-center gap-3 pb-[var(--empty-lift,0px)]">
      {label && !hotel && <span className="sr-only">{label} : pas encore de photo</span>}
      <svg viewBox="0 0 400 230" aria-hidden="true" className="w-[min(66%,230px)] overflow-visible">
        <path d={THREAD} fill="none" stroke="var(--color-cream)" strokeWidth="20" strokeLinecap="round" />
        <Icon x={RING.x - 38} y={RING.y - 38} size={76} strokeWidth={1.6} className="text-clay" />
      </svg>
      {hotel && <span className="rounded-full bg-cream px-3 py-1 text-sm font-bold text-forest"><T fr="Photo à venir" en="Photo coming soon" /></span>}
    </span>
  );
}

export function VerifiedBadge({ tone = "white" }: { tone?: "white" | "mint" }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-sm font-bold text-forest ${tone === "white" ? "bg-white" : "bg-mint"}`}>
      <CheckIcon size={13} /> Vérifié sur place
    </span>
  );
}

export function SectionTitle({ children, href, more = "Voir tout" }: { children: ReactNode; href?: string; more?: string }) {
  return (
    <div className="reveal [--lift:14px] flex items-center justify-between gap-4 px-5 pt-10 pb-4 lg:mx-auto lg:w-full lg:max-w-6xl lg:px-8 lg:pt-20 lg:pb-6">
      <h2 className="font-display text-xl text-balance lg:text-2xl">{children}</h2>
      {href && (
        <Link href={href as Route} className="press group flex h-11 shrink-0 items-center gap-1.5 rounded-full text-sm font-bold text-clay hover:text-clay-dark">
          {more}
          <ArrowIcon size={16} className="transition-transform duration-300 ease-soft group-hover:translate-x-1" />
        </Link>
      )}
    </div>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="rise mx-4 rounded-[26px] bg-white p-6 text-center text-base text-muted lg:mx-auto lg:w-full lg:max-w-6xl">{children}</p>;
}

/** Ville sans hôtel : on propose ceux de Natitingou. `city` est le nom de la ville. */
export function NoHotel({ city }: { city: string }) {
  return (
    <EmptyState>
      Pas encore d&apos;hôtel {inPlace(city)}.{" "}
      <Link href={cityLink("/hotels", "natitingou")} className="font-bold text-clay underline underline-offset-4 hover:text-clay-dark">Voir ceux de Natitingou</Link>
    </EmptyState>
  );
}

/** Le catalogue ne répond pas : la fiche existe sans doute, on propose de réessayer. */
export function Unavailable() {
  return (
    <div className="flex flex-1 flex-col justify-center py-24">
      <EmptyState>Cette fiche ne s&apos;affiche pas pour le moment. Réessayez dans quelques minutes.</EmptyState>
    </div>
  );
}

export function CardSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="nav-hidden-scrollbar flex gap-4 overflow-hidden px-5 pt-10 lg:mx-auto lg:grid lg:w-full lg:max-w-6xl lg:grid-cols-3 lg:px-8" aria-busy="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="skeleton h-64 w-[62%] shrink-0 rounded-[26px] lg:w-auto" />
      ))}
    </div>
  );
}

/** Lignes en attente dans une liste (commandes, reçus, missions). */
export function ListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="flex flex-col gap-3 px-4 pt-5 lg:mx-auto lg:w-full lg:max-w-3xl lg:px-8 lg:pt-8" aria-busy="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="skeleton h-24 rounded-[26px]" />
      ))}
    </div>
  );
}

/** Échec de chargement (réseau) : message clair et bouton pour réessayer. */
export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="rise mx-4 flex flex-col items-center gap-4 rounded-[26px] bg-white p-6 text-center text-base lg:mx-auto lg:w-full lg:max-w-3xl">
      <span className="text-muted">{message}</span>
      <button onClick={onRetry} className="press h-12 rounded-full bg-forest px-6 font-bold text-white">Réessayer</button>
    </div>
  );
}
