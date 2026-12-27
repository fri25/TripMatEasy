import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { CheckIcon, ChevronIcon } from "./icons";
import { HeaderThread } from "./motion/Thread";
import { BackLink } from "./ui";

/**
 * Page de résultats, partagée par les hôtels et les restaurants : en-tête, barre de recherche
 * posée à cheval, filtres à gauche (PC) ou repliés sous « Trier / Filtrer » (téléphone), nombre
 * de résultats et tri, puis la liste. Filtres et tri sont de simples liens : tout marche sans
 * JavaScript.
 */
export function ResultsShell({
  title,
  subtitle,
  search,
  filters,
  activeFilters,
  sorts,
  sorted,
  count,
  children,
}: {
  title: string;
  subtitle: string;
  search: ReactNode;
  filters: ReactNode;
  activeFilters: number;
  sorts: ReactNode;
  sorted: boolean;
  /** Absent quand la liste est vide : on n'affiche pas « 0 adresse ». */
  count?: string;
  children: ReactNode;
}) {
  return (
    <>
      <ResultsHeader>
        <h1 className="rise font-display text-2xl leading-tight text-balance lg:text-display">{title}</h1>
        <p className="rise max-w-xl text-base text-white [--i:1]">{subtitle}</p>
      </ResultsHeader>

      <div className="rise relative z-20 mx-4 -mt-14 [--i:2] lg:mx-auto lg:-mt-12 lg:w-full lg:max-w-6xl lg:px-8">{search}</div>

      <div className="flex flex-col gap-3 px-4 pt-4 lg:mx-auto lg:grid lg:w-full lg:max-w-6xl lg:grid-cols-[260px_minmax(0,1fr)] lg:items-start lg:gap-8 lg:px-8 lg:pt-10">
        <aside className="hidden rounded-[28px] bg-white p-3 shadow-card lg:sticky lg:top-28 lg:block">
          <h2 className="px-3 pt-2 pb-3 font-display text-lg font-extrabold">Filtrer</h2>
          {filters}
        </aside>

        <section className="flex flex-col gap-4">
          {/* Reste sous le pouce pendant qu'on parcourt la liste */}
          <div className="sticky top-3 z-10 grid grid-cols-2 gap-2 lg:hidden">
            <Fold label="Trier" badge={sorted ? 1 : 0}>{sorts}</Fold>
            <Fold label="Filtrer" badge={activeFilters} align="right">{filters}</Fold>
          </div>

          <div className="flex flex-col gap-2 px-1 lg:flex-row lg:items-center lg:justify-between lg:px-0">
            {count && <p key={count} aria-live="polite" className="rise font-display text-lg font-extrabold lg:text-xl">{count}</p>}
            <div className="ml-auto hidden lg:block">{sorts}</div>
          </div>

          {children}
        </section>
      </div>
    </>
  );
}

function ResultsHeader({ children }: { children?: ReactNode }) {
  return (
    <header className="bg-weave relative isolate overflow-hidden rounded-b-[36px] px-5 pt-6 pb-20 text-white lg:rounded-b-[56px] lg:px-0 lg:pt-14 lg:pb-28">
      <HeaderThread className="-top-14 -right-28 -z-10 w-[420px] opacity-30 lg:-top-24 lg:right-[4%] lg:w-[720px]" />
      <div className="flex min-h-[92px] items-start gap-3 lg:mx-auto lg:min-h-[116px] lg:max-w-6xl lg:px-8">
        <BackLink href="/" variant="glass" className="lg:hidden" />
        <div className="flex min-w-0 flex-col gap-1.5 lg:gap-3">{children}</div>
      </div>
    </header>
  );
}

export function ResultsSkeleton() {
  return (
    <>
      <ResultsHeader />
      <div className="relative z-10 mx-4 -mt-14 flex flex-col gap-4 lg:mx-auto lg:-mt-12 lg:w-full lg:max-w-6xl lg:px-8" aria-busy="true">
        <div className="h-[146px] rounded-[30px] bg-white shadow-lift lg:h-[84px]" />
        {[0, 1, 2].map((i) => (
          <div key={i} className="skeleton h-[330px] rounded-[32px] lg:h-[260px]" />
        ))}
      </div>
    </>
  );
}

/** Case à cocher qui est en fait un lien vers la même recherche, filtre ajouté ou retiré. */
export function FilterLink({ href, checked, count, children }: { href: Route; checked: boolean; count: number; children: ReactNode }) {
  return (
    <Link href={href} scroll={false} role="checkbox" aria-checked={checked} className="flex min-h-11 items-center gap-3 rounded-[16px] px-3 py-2 text-base text-ink transition-colors hover:bg-sand hover:text-ink">
      <span className={`flex size-6 shrink-0 items-center justify-center rounded-[8px] border-2 transition-colors duration-300 ${checked ? "border-clay bg-clay text-white" : "border-muted/40 bg-white text-transparent"}`}>
        <CheckIcon size={15} className={`transition-transform duration-300 ease-spring ${checked ? "scale-100" : "scale-0"}`} />
      </span>
      <span className="flex-1">{children}</span>
      <span className="text-sm text-muted tabular-nums">{count}</span>
    </Link>
  );
}

export function FilterGroup({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 [&+&]:mt-3 [&+&]:border-t [&+&]:border-line [&+&]:pt-3">
      {title && <span className="px-3 pb-1 text-sm font-bold text-muted">{title}</span>}
      {children}
    </div>
  );
}

export function ClearFilters({ href }: { href: Route }) {
  return (
    <Link href={href} className="press mx-3 mt-2 flex h-11 items-center text-base font-bold text-clay underline underline-offset-4 hover:text-clay-dark">
      Effacer les filtres
    </Link>
  );
}

export function SortLinks({ options }: { options: { href: Route; label: string; active: boolean }[] }) {
  return (
    <div className="flex flex-col gap-1 lg:flex-row lg:gap-2">
      {options.map((s) => (
        <Link
          key={s.label}
          href={s.href}
          aria-current={s.active ? "true" : undefined}
          className={`press flex min-h-11 items-center rounded-full px-4 text-base font-bold whitespace-nowrap ${s.active ? "bg-forest text-white hover:text-white" : "text-ink hover:bg-sand lg:bg-white lg:hover:bg-sand-deep"}`}
        >
          {s.label}
        </Link>
      ))}
    </div>
  );
}

/** Menu repliable de la version téléphone, sans JavaScript. */
function Fold({ label, badge, align = "left", children }: { label: string; badge: number; align?: "left" | "right"; children: ReactNode }) {
  return (
    <details className="fold group/fold relative">
      <summary className="press flex h-12 cursor-pointer list-none items-center justify-center gap-2 rounded-full bg-white text-base font-bold shadow-card [&::-webkit-details-marker]:hidden">
        {label}
        {badge > 0 && <span key={badge} className="pop flex size-6 items-center justify-center rounded-full bg-clay text-sm text-white">{badge}</span>}
        <ChevronIcon size={18} className="text-muted transition-transform duration-300 ease-soft group-open/fold:rotate-180" />
      </summary>
      <div className={`absolute top-14 z-20 w-[calc(100vw-2rem)] max-w-[448px] rounded-[28px] bg-white p-2.5 shadow-lift ${align === "right" ? "right-0" : "left-0"}`}>{children}</div>
    </details>
  );
}

/** Lien vers la même recherche, avec certains paramètres changés (vides = retirés). */
export function searchLink<P extends string>(path: P, base: Record<string, string | undefined>, change: Record<string, string | undefined> = {}) {
  const q = new URLSearchParams();
  Object.entries({ ...base, ...change }).forEach(([k, v]) => v && q.set(k, v));
  return `${path}?${q}` as Route;
}
