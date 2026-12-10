"use client";

import { useRouter } from "next/navigation";
import { CityCombobox } from "./CityCombobox";
import { RememberCity, rememberCity } from "@/lib/city";
import type { City } from "@/lib/types";

/**
 * Ville modifiable dans le titre des listes (« Hôtels à [Natitingou ▾] »).
 * Les autres paramètres de recherche (dates) sont conservés.
 */
export function CitySwitcher({ path, city, cities, keep = {} }: { path: string; city: string; cities?: City[] | null; keep?: Record<string, string | undefined> }) {
  const router = useRouter();

  function change(slug: string) {
    rememberCity(slug);
    const q = new URLSearchParams({ city: slug });
    Object.entries(keep).forEach(([k, v]) => v && q.set(k, v));
    router.push(`${path}?${q}`);
  }

  return (
    <>
      <RememberCity slug={city} />
      <CityCombobox
        value={city}
        onChange={change}
        initialCities={cities}
        className="w-44 lg:w-64"
        inputClassName="rounded-xl bg-white/12 px-3 py-1 font-display text-xl font-semibold text-white outline-none placeholder:text-mint-ink focus:bg-white/20 lg:text-3xl"
      />
    </>
  );
}
