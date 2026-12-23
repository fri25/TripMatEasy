import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { BackLink } from "./ui";

/**
 * Page de résultats disposée comme sur les sites de réservation, partagée par les hôtels
 * et les restaurants : bandeau, barre de recherche jaune, filtres à gauche (PC) ou repliés
 * sous « Trier / Filtrer » (téléphone), nombre de résultats et tri, puis la liste.
 * Filtres et tri sont de simples liens : tout marche sans JavaScript.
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
  count: string;
  children: ReactNode;
}) {
  return (
    <>
      <header className="flex items-start gap-3 bg-forest px-5 pt-6 pb-24 text-white lg:px-page lg:pt-10 lg:pb-20">
        <BackLink href="/" variant="glass" className="lg:hidden" />
        <div className="flex flex-col gap-1 lg:mx-auto lg:w-full lg:max-w-6xl lg:px-8">
          <h1 className="font-display text-2xl lg:text-4xl">{title}</h1>
          <p className="text-[13px] text-mint-ink lg:text-[15px]">{subtitle}</p>
        </div>
      </header>

      <div className="mx-4 -mt-16 lg:mx-auto lg:-mt-10 lg:w-full lg:max-w-6xl lg:px-8">{search}</div>

      <div className="flex flex-col gap-3 px-4 pt-4 lg:mx-auto lg:grid lg:w-full lg:max-w-6xl lg:grid-cols-[250px_minmax(0,1fr)] lg:items-start lg:gap-6 lg:px-8 lg:pt-6">
        <aside className="hidden rounded-2xl border border-line bg-white lg:sticky lg:top-24 lg:block">
          <h2 className="border-b border-line px-4 py-3 font-display text-base font-semibold">Filtrer par</h2>
          <div className="px-2 py-3">{filters}</div>
        </aside>

        <section className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2 lg:hidden">
            <Fold label="Trier" badge={sorted ? 1 : 0}>{sorts}</Fold>
            <Fold label="Filtrer" badge={activeFilters} align="right">{filters}</Fold>
          </div>

          <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
            <p className="font-display text-lg font-semibold lg:text-xl">{count}</p>
            <div className="hidden lg:block">{sorts}</div>
          </div>

          {children}
        </section>
      </div>
    </>
  );
}

export function ResultsSkeleton() {
  return (
    <>
      <header className="bg-forest px-5 pt-6 pb-24 lg:px-page lg:pt-10 lg:pb-20" />
      <div className="mx-4 -mt-16 flex flex-col gap-3 lg:mx-auto lg:-mt-10 lg:w-full lg:max-w-6xl lg:px-8" aria-busy="true">
        <div className="h-36 animate-pulse rounded-2xl bg-sun/60 lg:h-[70px]" />
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-[170px] animate-pulse rounded-2xl bg-white lg:h-[240px]" />
        ))}
      </div>
    </>
  );
}

/** Case à cocher qui est en fait un lien vers la même recherche, filtre ajouté ou retiré. */
export function FilterLink({ href, checked, count, children }: { href: Route; checked: boolean; count: number; children: ReactNode }) {
  return (
    <Link href={href} scroll={false} role="checkbox" aria-checked={checked} className="flex items-center gap-2.5 rounded-lg px-2 py-2 text-sm text-ink hover:bg-sand hover:text-ink">
      <span className={`flex size-5 shrink-0 items-center justify-center rounded border-2 text-xs font-bold ${checked ? "border-lagoon bg-lagoon text-white" : "border-muted/50 bg-white"}`}>{checked && "✓"}</span>
      <span className="flex-1">{children}</span>
      <span className="text-xs text-muted">{count}</span>
    </Link>
  );
}

export function FilterGroup({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 [&+&]:mt-3 [&+&]:border-t [&+&]:border-line [&+&]:pt-3">
      {title && <span className="px-2 pb-1 text-xs font-semibold tracking-wide text-muted uppercase">{title}</span>}
      {children}
    </div>
  );
}

export function ClearFilters({ href }: { href: Route }) {
  return (
    <Link href={href} className="mx-2 mt-3 inline-block text-[13px] font-semibold text-lagoon underline">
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
          className={`rounded-lg px-3 py-2 text-[13px] font-semibold whitespace-nowrap lg:rounded-full lg:border lg:py-1.5 ${s.active ? "bg-mint text-forest lg:border-forest" : "text-ink hover:bg-sand lg:border-line lg:bg-white"}`}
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
    <details className="group relative">
      <summary className="flex h-11 cursor-pointer list-none items-center justify-center gap-2 rounded-xl border border-line bg-white text-sm font-semibold [&::-webkit-details-marker]:hidden">
        {label}
        {badge > 0 && <span className="flex size-5 items-center justify-center rounded-full bg-lagoon text-[11px] text-white">{badge}</span>}
        <span aria-hidden className="text-muted transition-transform group-open:rotate-180">▾</span>
      </summary>
      <div className={`absolute top-12 z-20 w-[calc(100vw-2rem)] max-w-[398px] rounded-2xl border border-line bg-white p-2 shadow-float ${align === "right" ? "right-0" : "left-0"}`}>{children}</div>
    </details>
  );
}

/** Lien vers la même recherche, avec certains paramètres changés (vides = retirés). */
export function searchLink<P extends string>(path: P, base: Record<string, string | undefined>, change: Record<string, string | undefined> = {}) {
  const q = new URLSearchParams();
  Object.entries({ ...base, ...change }).forEach(([k, v]) => v && q.set(k, v));
  return `${path}?${q}` as Route;
}
