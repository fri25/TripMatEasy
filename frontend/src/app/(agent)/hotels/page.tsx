import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { BottomNav } from "@/components/BottomNav";
import { HotelResult } from "@/components/HotelResult";
import { BackLink, EmptyState } from "@/components/ui";
import { catalog, cityName } from "@/lib/api";
import { day, nightsBetween } from "@/lib/format";
import type { Partner } from "@/lib/types";
import { SearchBar } from "./SearchBar";

export const metadata: Metadata = { title: "Hôtels" };

type Query = Record<string, string | string[] | undefined>;
const str = (v: string | string[] | undefined) => (typeof v === "string" && v ? v : undefined);

const SORTS = [
  { key: "", label: "Nos recommandations" },
  { key: "prix", label: "Prix le plus bas" },
  { key: "note", label: "Mieux notés" },
] as const;

/**
 * Résultats de recherche d'hôtels, disposés comme sur les sites de réservation :
 * barre de recherche jaune, filtres à gauche (PC) ou repliés sous « Filtrer » (téléphone),
 * tri, puis une fiche par hôtel.
 */
export default function HotelsPage({ searchParams }: PageProps<"/hotels">) {
  return (
    <>
      <Suspense fallback={<Skeleton />}>
        <Results searchParams={searchParams} />
      </Suspense>
      <div className="h-4 lg:h-16" />
      <BottomNav />
    </>
  );
}

function Skeleton() {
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

async function Results({ searchParams }: Pick<PageProps<"/hotels">, "searchParams">) {
  const q: Query = await searchParams;
  const city = str(q.city) ?? "tanguieta";
  const checkIn = str(q.check_in);
  const checkOut = str(q.check_out);
  const picked = (str(q.equipements) ?? "").split(",").filter(Boolean);
  const verifiedOnly = q.verifie === "1";
  const sort = str(q.tri) ?? "";

  const [all, name, cities] = await Promise.all([catalog.hotels(city, checkIn, checkOut), cityName(city), catalog.cities()]);
  const hotels = all ?? [];
  const nights = checkIn && checkOut ? nightsBetween(checkIn, checkOut) : 0;
  const dates = nights ? `?check_in=${checkIn}&check_out=${checkOut}` : "";

  // Filtres et tri appliqués ici : la liste d'une ville est courte et reste en cache.
  const shown = sortHotels(
    hotels.filter((h) => (!verifiedOnly || h.verified_at) && picked.every((code) => h.amenities?.some((a) => a.code === code))),
    sort,
  );

  /** Lien vers la même recherche avec un paramètre modifié. */
  const link = (change: Record<string, string | undefined>) => {
    const next = new URLSearchParams();
    const base = { city, check_in: checkIn, check_out: checkOut, equipements: picked.join(",") || undefined, verifie: verifiedOnly ? "1" : undefined, tri: sort || undefined, ...change };
    Object.entries(base).forEach(([k, v]) => v && next.set(k, v));
    return `/hotels?${next}` as const;
  };
  const toggle = (code: string) => link({ equipements: (picked.includes(code) ? picked.filter((c) => c !== code) : [...picked, code]).join(",") || undefined });

  const facets = amenityFacets(hotels);
  const activeFilters = picked.length + (verifiedOnly ? 1 : 0);

  const filters = (
    <div className="flex flex-col gap-1">
      <FilterLink href={link({ verifie: verifiedOnly ? undefined : "1" })} checked={verifiedOnly} count={hotels.filter((h) => h.verified_at).length}>
        Vérifié sur place
      </FilterLink>
      {facets.map((f) => (
        <FilterLink key={f.code} href={toggle(f.code)} checked={picked.includes(f.code)} count={f.count}>
          {f.label}
        </FilterLink>
      ))}
      {activeFilters > 0 && (
        <Link href={link({ equipements: undefined, verifie: undefined })} className="mt-2 text-[13px] font-semibold text-lagoon underline">
          Effacer les filtres
        </Link>
      )}
    </div>
  );

  const sorts = (
    <div className="flex flex-col gap-1 lg:flex-row lg:gap-2">
      {SORTS.map((s) => (
        <Link
          key={s.key}
          href={link({ tri: s.key || undefined })}
          aria-current={sort === s.key ? "true" : undefined}
          className={`rounded-lg px-3 py-2 text-[13px] whitespace-nowrap font-semibold lg:rounded-full lg:border lg:py-1.5 ${sort === s.key ? "bg-mint text-forest lg:border-forest" : "text-ink hover:bg-sand lg:border-line lg:bg-white"}`}
        >
          {s.label}
        </Link>
      ))}
    </div>
  );

  return (
    <>
      <header className="flex items-start gap-3 bg-forest px-5 pt-6 pb-24 text-white lg:px-page lg:pt-10 lg:pb-20">
        <BackLink href="/" variant="glass" className="lg:hidden" />
        <div className="flex flex-col gap-1 lg:mx-auto lg:w-full lg:max-w-6xl lg:px-8">
          <h1 className="font-display text-2xl lg:text-4xl">Hôtels à {name}</h1>
          <p className="text-[13px] text-mint-ink lg:text-[15px]">
            {nights ? `Du ${day(checkIn!)} au ${day(checkOut!)} · ${nights} nuit${nights > 1 ? "s" : ""}` : "Choisissez vos dates pour voir les chambres libres et le prix du séjour"}
          </p>
        </div>
      </header>

      <div className="mx-4 -mt-16 lg:mx-auto lg:-mt-10 lg:w-full lg:max-w-6xl lg:px-8">
        <SearchBar key={`${city}|${checkIn}|${checkOut}`} city={city} checkIn={checkIn} checkOut={checkOut} cities={cities} />
      </div>

      <div className="flex flex-col gap-3 px-4 pt-4 lg:mx-auto lg:grid lg:w-full lg:max-w-6xl lg:grid-cols-[250px_minmax(0,1fr)] lg:items-start lg:gap-6 lg:px-8 lg:pt-6">
        {/* PC : colonne de filtres */}
        <aside className="hidden rounded-2xl border border-line bg-white lg:sticky lg:top-24 lg:block">
          <h2 className="border-b border-line px-4 py-3 font-display text-base font-semibold">Filtrer par</h2>
          <div className="px-2 py-3">{filters}</div>
        </aside>

        <section className="flex flex-col gap-3">
          {/* Téléphone : Trier et Filtrer repliables, sans JavaScript */}
          <div className="grid grid-cols-2 gap-2 lg:hidden">
            <Fold label="Trier" badge={sort ? 1 : 0}>{sorts}</Fold>
            <Fold label="Filtrer" badge={activeFilters} align="right">{filters}</Fold>
          </div>

          <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
            <p className="font-display text-lg font-semibold lg:text-xl">
              {name} : {shown.length} établissement{shown.length > 1 ? "s" : ""} trouvé{shown.length > 1 ? "s" : ""}
            </p>
            <div className="hidden lg:block">{sorts}</div>
          </div>

          {!shown.length ? (
            <EmptyState>
              {hotels.length ? "Aucun hôtel ne correspond à ces filtres." : nights ? "Aucun hôtel n'a de chambre libre à ces dates. Essayez d'autres dates." : "Aucun hôtel disponible pour cette recherche."}
            </EmptyState>
          ) : (
            shown.map((h) => <HotelResult key={h.id} hotel={h} href={`/hotels/${h.slug}${dates}`} nights={nights} />)
          )}
        </section>
      </div>
    </>
  );
}

function sortHotels(list: Partner[], sort: string): Partner[] {
  if (sort === "prix") return [...list].sort((a, b) => (a.price_from ?? Infinity) - (b.price_from ?? Infinity));
  if (sort === "note") return [...list].sort((a, b) => Number(b.rating_avg) - Number(a.rating_avg) || b.reviews_count - a.reviews_count);
  return list;
}

function amenityFacets(hotels: Partner[]) {
  const map = new Map<string, { code: string; label: string; count: number }>();
  hotels.forEach((h) =>
    h.amenities?.forEach((a) => {
      const f = map.get(a.code) ?? { code: a.code, label: a.code === "generator" ? "Groupe électrogène" : a.label, count: 0 };
      f.count++;
      map.set(a.code, f);
    }),
  );
  return [...map.values()].sort((a, b) => b.count - a.count);
}

function FilterLink({ href, checked, count, children }: { href: `/hotels?${string}`; checked: boolean; count: number; children: ReactNode }) {
  return (
    <Link href={href} scroll={false} role="checkbox" aria-checked={checked} className="flex items-center gap-2.5 rounded-lg px-2 py-2 text-sm text-ink hover:bg-sand hover:text-ink">
      <span className={`flex size-5 shrink-0 items-center justify-center rounded border-2 text-xs font-bold ${checked ? "border-lagoon bg-lagoon text-white" : "border-muted/50 bg-white"}`}>{checked && "✓"}</span>
      <span className="flex-1">{children}</span>
      <span className="text-xs text-muted">{count}</span>
    </Link>
  );
}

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
