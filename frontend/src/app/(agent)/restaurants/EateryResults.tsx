import { connection } from "next/server";
import { EateryResult } from "@/components/EateryResult";
import { ClearFilters, FilterGroup, FilterLink, ResultsShell, SortLinks } from "@/components/Results";
import { CityAbout } from "@/components/CityAbout";
import { SearchBar } from "@/components/SearchBar";
import { EmptyState } from "@/components/ui";
import { catalog, cityName } from "@/lib/api";
import { inPlace } from "@/lib/format";
import { beninClock, openState } from "@/lib/hours";
import { cityLink, isPlace, REGION } from "@/lib/links";
import { listing } from "@/lib/seo";
import type { Partner } from "@/lib/types";

type Query = Record<string, string | string[] | undefined>;
const str = (v: string | string[] | undefined) => (typeof v === "string" && v ? v : undefined);

/** Résultats de restaurants et maquis d'une ville, avec dates, filtres et tri lus dans l'adresse. */
export async function EateryResults({ city, q }: { city: string; q: Query }) {
  const kind = str(q.type); // restaurant | maquis
  const delivery = q.livraison === "1";
  const verifiedOnly = q.verifie === "1";
  const openOnly = q.ouvert === "1";
  const sort = str(q.tri) ?? "";

  const [all, name, cities] = await Promise.all([listing("/restaurants", city), cityName(city), catalog.cities()]);
  const places = all ?? [];
  await connection();
  const now = beninClock();
  const isOpen = (p: Partner) => openState(p, now)?.open === true;
  const matches = places.filter((p) => (!kind || p.type === kind) && (!delivery || p.delivers_to_hotel) && (!verifiedOnly || p.verified_at) && (!openOnly || isOpen(p)));
  const shown = sort === "note" ? [...matches].sort((a, b) => Number(b.rating_avg) - Number(a.rating_avg) || b.reviews_count - a.reviews_count) : matches;

  const base = { type: kind, livraison: delivery ? "1" : undefined, verifie: verifiedOnly ? "1" : undefined, ouvert: openOnly ? "1" : undefined, tri: sort || undefined };
  const link = (change: Record<string, string | undefined>) => cityLink("/restaurants", city, { ...base, ...change });
  const activeFilters = (kind ? 1 : 0) + (delivery ? 1 : 0) + (verifiedOnly ? 1 : 0) + (openOnly ? 1 : 0);
  const countOf = (type: string) => places.filter((p) => p.type === type).length;

  return (
    <>
    <ResultsShell
      title={`Restos et maquis ${inPlace(name)}`}
      subtitle="Commandez en ligne, à emporter ou livré à votre hôtel. Paiement Mobile Money."
      search={<SearchBar key={city} path="/restaurants" city={city === REGION ? "" : city} cities={cities} />}
      activeFilters={activeFilters}
      sorted={!!sort}
      count={shown.length ? `${shown.length} adresse${shown.length > 1 ? "s" : ""}` : undefined}
      filters={
        <>
          <FilterGroup title="En ce moment">
            <FilterLink href={link({ ouvert: openOnly ? undefined : "1" })} checked={openOnly} count={places.filter(isOpen).length}>
              Ouvert maintenant
            </FilterLink>
          </FilterGroup>
          <FilterGroup title="Type">
            <FilterLink href={link({ type: kind === "restaurant" ? undefined : "restaurant" })} checked={kind === "restaurant"} count={countOf("restaurant")}>
              Restaurant
            </FilterLink>
            <FilterLink href={link({ type: kind === "maquis" ? undefined : "maquis" })} checked={kind === "maquis"} count={countOf("maquis")}>
              Maquis
            </FilterLink>
          </FilterGroup>
          <FilterGroup title="Services">
            <FilterLink href={link({ livraison: delivery ? undefined : "1" })} checked={delivery} count={places.filter((p) => p.delivers_to_hotel).length}>
              Livraison à l&apos;hôtel
            </FilterLink>
            <FilterLink href={link({ verifie: verifiedOnly ? undefined : "1" })} checked={verifiedOnly} count={places.filter((p) => p.verified_at).length}>
              Vérifié sur place
            </FilterLink>
          </FilterGroup>
          {activeFilters > 0 && <ClearFilters href={link({ type: undefined, livraison: undefined, verifie: undefined, ouvert: undefined })} />}
        </>
      }
      sorts={
        <SortLinks
          options={[
            { href: link({ tri: undefined }), label: "Nos recommandations", active: !sort },
            { href: link({ tri: "note" }), label: "Mieux notés", active: sort === "note" },
          ]}
        />
      }
    >
      {!shown.length ? (
        <EmptyState>{places.length ? "Aucune adresse ne correspond à ces filtres." : "Les restaurants partenaires seront bientôt en ligne."}</EmptyState>
      ) : (
        shown.map((p) => <EateryResult key={p.id} place={p} now={now} />)
      )}
    </ResultsShell>
    {isPlace(city) && <CityAbout path="/restaurants" slug={city} name={name} list={places} />}
    </>
  );
}
