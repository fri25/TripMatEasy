"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CalendarIcon, PinIcon, SearchIcon } from "@/components/icons";
import { CityCombobox } from "@/components/CityCombobox";
import { RememberCity, rememberCity } from "@/lib/city";
import { useToday } from "@/lib/useToday";
import type { City } from "@/lib/types";

/**
 * Barre de recherche des résultats, encadrée de jaune comme sur les sites de réservation :
 * en ligne sur PC, empilée sur téléphone. Les hôtels ont en plus l'arrivée et le départ.
 * Une nouvelle recherche repart sans filtres.
 */
export function SearchBar({
  path,
  city: initialCity,
  checkIn: ci = "",
  checkOut: co = "",
  cities,
}: {
  path: "/hotels" | "/restaurants";
  city: string;
  checkIn?: string;
  checkOut?: string;
  cities?: City[] | null;
}) {
  const withDates = path === "/hotels";
  const router = useRouter();
  const today = useToday();
  const [city, setCity] = useState(initialCity);
  const [checkIn, setCheckIn] = useState(ci);
  const [checkOut, setCheckOut] = useState(co);

  function search(e: React.FormEvent) {
    e.preventDefault();
    rememberCity(city);
    const q = new URLSearchParams({ city });
    if (withDates && checkIn && checkOut && checkOut > checkIn) {
      q.set("check_in", checkIn);
      q.set("check_out", checkOut);
    }
    router.push(`${path}?${q}`);
  }

  return (
    <form
      onSubmit={search}
      className="flex flex-col gap-1 rounded-2xl border-[3px] border-sun bg-sun shadow-float lg:flex-row lg:items-stretch"
    >
      <RememberCity slug={initialCity} />
      <label className="flex items-center gap-3 rounded-xl bg-white px-3.5 py-2.5 lg:flex-1">
        <PinIcon className="shrink-0 text-clay" />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-[11px] text-muted">Destination</span>
          <CityCombobox value={city} onChange={setCity} initialCities={cities} label="Destination" inputClassName="w-full bg-transparent text-[15px] font-semibold outline-none" />
        </span>
      </label>
      {withDates && (
        <div className="flex items-center gap-3 rounded-xl bg-white px-3.5 py-2.5 lg:flex-1">
          <CalendarIcon className="shrink-0 text-clay" />
          <div className="grid flex-1 grid-cols-2 gap-2">
            <label className="flex min-w-0 flex-col">
              <span className="text-[11px] text-muted">Arrivée</span>
              <input type="date" min={today} value={checkIn} onChange={(e) => setCheckIn(e.target.value)} className="w-full min-w-0 bg-transparent text-[15px] font-semibold outline-none" />
            </label>
            <label className="flex min-w-0 flex-col border-l border-line pl-2">
              <span className="text-[11px] text-muted">Départ</span>
              <input type="date" min={checkIn || today} value={checkOut} onChange={(e) => setCheckOut(e.target.value)} className="w-full min-w-0 bg-transparent text-[15px] font-semibold outline-none" />
            </label>
          </div>
        </div>
      )}
      <button type="submit" className="flex h-12 items-center justify-center gap-2 rounded-xl bg-lagoon px-7 text-[15px] font-semibold text-white hover:bg-lagoon-dark lg:h-auto">
        <SearchIcon />
        Rechercher
      </button>
    </form>
  );
}
