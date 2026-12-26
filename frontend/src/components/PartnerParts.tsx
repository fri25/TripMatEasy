import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import type { Partner } from "@/lib/types";
import { CheckIcon, PinIcon, StarIcon } from "./icons";
import { PhotoGhost } from "./motion/SharedPhoto";
import { ScoreBadge } from "./ScoreBadge";
import { BackLink } from "./ui";

/* Morceaux communs aux fiches hôtel et restaurant. */

/** Téléphone : retour toujours sous le pouce ; le nom apparaît dans la barre quand la photo est passée. */
export function PartnerBar({ back, name, children }: { back: string; name: string; children?: ReactNode }) {
  return (
    <div className="sticky top-0 z-30 h-0 lg:hidden">
      <div className="relative flex h-[72px] items-center gap-3 px-4">
        <span aria-hidden className="bar-name absolute inset-0 rounded-b-[26px] bg-cream shadow-card" />
        <BackLink href={back} className="relative" />
        <span aria-hidden className="bar-name relative min-w-0 flex-1 truncate font-display text-[17px] font-extrabold">{name}</span>
        <span className="relative ml-auto">{children}</span>
      </div>
    </div>
  );
}

/** Fiche en cours d'arrivée : la photo de la carte tient la place, puis des lignes en attente. */
export function PartnerSkeleton() {
  return (
    <div className="lg:mx-auto lg:w-full lg:max-w-6xl lg:px-8 lg:pt-16" aria-busy="true">
      <PhotoGhost className="h-[clamp(290px,84vw,410px)] w-full lg:h-[480px] lg:rounded-[40px]" />
      <PartnerSheet>
        <div className="flex flex-col gap-3 px-5 lg:px-0">
          <div className="skeleton h-9 w-3/4 rounded-full lg:w-96" />
          <div className="skeleton h-5 w-1/2 rounded-full lg:w-64" />
          <div className="skeleton mt-3 h-40 rounded-[28px]" />
        </div>
      </PartnerSheet>
    </div>
  );
}

/** Feuille qui remonte sur la photo pendant le défilement (téléphone). */
export function PartnerSheet({ children }: { children: ReactNode }) {
  return <div className="relative z-10 -mt-9 flex flex-1 flex-col rounded-t-[36px] bg-sand pt-7 lg:mt-0 lg:gap-10 lg:rounded-none lg:pt-9">{children}</div>;
}

/** PC : fil d'Ariane. */
export function Crumbs({ back, label, name }: { back: string; label: ReactNode; name: string }) {
  return (
    <nav aria-label="Fil d'Ariane" className="hidden items-center gap-2 pb-5 text-[14px] text-muted lg:flex">
      <Link href="/" className="font-semibold text-clay hover:underline">Accueil</Link>
      <span aria-hidden>·</span>
      <Link href={back as Route} className="font-semibold text-clay hover:underline">{label}</Link>
      <span aria-hidden>·</span>
      <span className="truncate">{name}</span>
    </nav>
  );
}

export function Address({ place, map, mapLabel }: { place: ReactNode; map: string | null; mapLabel: ReactNode }) {
  return (
    <p className="flex flex-wrap items-center gap-x-2 text-[15px] text-muted">
      <PinIcon size={17} className="shrink-0 text-clay" />
      <span>{place}</span>
      {map && (
        <a href={map} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center font-bold text-clay underline underline-offset-4 hover:text-clay-dark">
          {mapLabel}
        </a>
      )}
    </p>
  );
}

export function Strong({ children }: { children: ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <span aria-hidden className="mt-px flex size-6 shrink-0 items-center justify-center rounded-full bg-clay text-white">
        <CheckIcon size={14} />
      </span>
      <span>{children}</span>
    </li>
  );
}

/** Encadré vert des points forts. */
export function Highlights({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <aside className="reveal bg-weave flex flex-col gap-4 rounded-[32px] p-6 text-white lg:p-7">
      <h2 className="font-display text-[20px] font-extrabold">{title}</h2>
      <ul className="flex flex-col gap-3 text-[15px] leading-snug">{children}</ul>
    </aside>
  );
}

export function Reviews({ partner }: { partner: Partner }) {
  return (
    <section className="flex flex-col gap-4 pt-12 lg:pt-4">
      <div className="reveal flex items-end justify-between gap-4 px-5 lg:justify-start lg:px-0">
        <h2 className="font-display text-[24px] text-balance lg:text-4xl">Ce qu&apos;en disent les clients</h2>
        <ScoreBadge partner={partner} />
      </div>
      <ul className="nav-hidden-scrollbar flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-3 lg:grid lg:grid-cols-3 lg:gap-5 lg:overflow-visible lg:px-0">
        {partner.reviews!.slice(0, 6).map((r) => (
          <li key={r.id} className="focus-card flex w-[80%] shrink-0 snap-start flex-col gap-3 rounded-[28px] bg-white p-5 shadow-card lg:w-auto">
            <div className="flex items-center gap-3">
              <span aria-hidden className="flex size-10 items-center justify-center rounded-full bg-forest font-display text-[17px] font-extrabold text-clay-light">{(r.user?.name ?? "C").charAt(0).toUpperCase()}</span>
              <span className="flex flex-1 flex-col">
                <span className="text-[15px] font-bold">{r.user?.name ?? "Client"}</span>
                <span role="img" aria-label={`${r.rating} étoiles sur 5`} className="flex gap-0.5 pt-0.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <StarIcon key={n} size={14} fill="currentColor" className={n <= r.rating ? "text-sun" : "text-sand-deep"} />
                  ))}
                </span>
              </span>
            </div>
            {r.comment && <p className="line-clamp-6 text-[15px] leading-relaxed">« {r.comment} »</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}
