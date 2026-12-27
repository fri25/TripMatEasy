import type { Metadata } from "next";
import { Suspense } from "react";
import { BottomNav } from "@/components/BottomNav";
import { HotelResult } from "@/components/HotelResult";
import { ClearFilters, FilterGroup, FilterLink, ResultsShell, ResultsSkeleton, searchLink, SortLinks } from "@/components/Results";
import { Screen } from "@/components/motion/Screen";
import { SearchBar } from "@/components/SearchBar";
import { EmptyState, NoHotel } from "@/components/ui";
import { catalog, cityName } from "@/lib/api";
import { day, inPlace, nightsBetween } from "@/lib/format";
import type { Partner } from "@/lib/types";

export const metadata: Metadata = { title: "Hôtels" };

const str = (v: string | string[] | undefined) => (typeof v === "string" && v ? v : undefined);

/** Résultats de recherche d'hôtels. */
export default function HotelsPage({ searchParams }: PageProps<"/hotels">) {
  return (
    <Screen>
      <Suspense fallback={<ResultsSkeleton />}>
        <Results searchParams={searchParams} />
      </Suspense>
      <div className="h-4 lg:h-16" />
      <BottomNav />
    </Screen>
  );
}

async function Results({ searchParams }: Pick<PageProps<"/hotels">, "searchParams">) {
  const q = await searchParams;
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

  const base = { city, check_in: checkIn, check_out: checkOut, equipements: picked.join(",") || undefined, verifie: verifiedOnly ? "1" : undefined, tri: sort || undefined };
  const link = (change: Record<string, string | undefined>) => searchLink("/hotels", base, change);
  const toggle = (code: string) => link({ equipements: (picked.includes(code) ? picked.filter((c) => c !== code) : [...picked, code]).join(",") || undefined });
  const activeFilters = picked.length + (verifiedOnly ? 1 : 0);

  return (
    <ResultsShell
      title={`Hôtels ${inPlace(name)}`}
      subtitle={nights ? `Du ${day(checkIn!)} au ${day(checkOut!)} · ${nights} nuit${nights > 1 ? "s" : ""}` : "Choisissez vos dates pour voir les chambres libres et le prix du séjour"}
      search={<SearchBar key={`${city}|${checkIn}|${checkOut}`} path="/hotels" city={city} checkIn={checkIn} checkOut={checkOut} cities={cities} />}
      activeFilters={activeFilters}
      sorted={!!sort}
      count={shown.length ? `${shown.length} établissement${shown.length > 1 ? "s" : ""}` : undefined}
      filters={
        <>
          <FilterGroup>
            <FilterLink href={link({ verifie: verifiedOnly ? undefined : "1" })} checked={verifiedOnly} count={hotels.filter((h) => h.verified_at).length}>
              Vérifié sur place
            </FilterLink>
          </FilterGroup>
          {amenityFacets(hotels).length > 0 && (
            <FilterGroup title="Équipements">
              {amenityFacets(hotels).map((f) => (
                <FilterLink key={f.code} href={toggle(f.code)} checked={picked.includes(f.code)} count={f.count}>
                  {f.label}
                </FilterLink>
              ))}
            </FilterGroup>
          )}
          {activeFilters > 0 && <ClearFilters href={link({ equipements: undefined, verifie: undefined })} />}
        </>
      }
      sorts={
        <SortLinks
          options={[
            { href: link({ tri: undefined }), label: "Nos recommandations", active: !sort },
            { href: link({ tri: "prix" }), label: "Prix le plus bas", active: sort === "prix" },
            { href: link({ tri: "note" }), label: "Mieux notés", active: sort === "note" },
          ]}
        />
      }
    >
      {all && !hotels.length && !nights && city !== "natitingou" ? (
        <NoHotel city={name} />
      ) : !shown.length ? (
        <EmptyState>
          {hotels.length ? "Aucun hôtel ne correspond à ces filtres." : nights ? "Aucun hôtel n'a de chambre libre à ces dates. Essayez d'autres dates." : "Aucun hôtel disponible pour cette recherche."}
        </EmptyState>
      ) : (
        shown.map((h) => <HotelResult key={h.id} hotel={h} href={`/hotels/${h.slug}${dates}`} nights={nights} />)
      )}
    </ResultsShell>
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
