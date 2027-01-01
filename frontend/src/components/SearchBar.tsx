"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CalendarIcon, PinIcon, SearchIcon } from "@/components/icons";
import { CityCombobox } from "@/components/CityCombobox";
import { RememberCity, rememberCity } from "@/lib/city";
import { cityLink } from "@/lib/links";
import { useToday } from "@/lib/useToday";
import type { City } from "@/lib/types";

/**
 * Barre de recherche des résultats : en ligne sur PC, empilée sur téléphone. Les hôtels ont en plus l'arrivée et le départ.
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
  /** Vide sur les pages de tout l'Atacora */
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
    if (!city) return;
    rememberCity(city);
    const dates = withDates && checkIn && checkOut && checkOut > checkIn;
    router.push(cityLink(path, city, dates ? { check_in: checkIn, check_out: checkOut } : {}));
  }

  return (
    <form
      onSubmit={search}
      className="flex flex-col rounded-[30px] bg-white p-2 shadow-lift lg:flex-row lg:items-center lg:gap-2 lg:rounded-full lg:p-2.5"
    >
      {initialCity && <RememberCity slug={initialCity} />}
      <label className="flex items-center gap-3 rounded-[22px] px-3.5 py-2.5 transition-colors focus-within:bg-sand lg:flex-1 lg:rounded-full lg:px-5">
        <PinIcon className="shrink-0 text-clay" />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-sm text-muted">Destination</span>
          <CityCombobox value={city} onChange={setCity} initialCities={cities} label="Destination" inputClassName="w-full bg-transparent text-base font-bold outline-none" />
        </span>
      </label>
      {withDates && (
        <div className="flex items-center gap-3 border-t border-line px-3.5 py-2.5 lg:flex-1 lg:border-t-0 lg:border-l lg:px-5">
          <CalendarIcon className="shrink-0 text-clay" />
          <div className="grid flex-1 grid-cols-2 gap-2">
            <label className="flex min-w-0 flex-col">
              <span className="text-sm text-muted">Arrivée</span>
              <input type="date" min={today} value={checkIn} onChange={(e) => setCheckIn(e.target.value)} className="w-full min-w-0 bg-transparent text-base font-bold outline-none" />
            </label>
            <label className="flex min-w-0 flex-col border-l border-line pl-3">
              <span className="text-sm text-muted">Départ</span>
              <input type="date" min={checkIn || today} value={checkOut} onChange={(e) => setCheckOut(e.target.value)} className="w-full min-w-0 bg-transparent text-base font-bold outline-none" />
            </label>
          </div>
        </div>
      )}
      <button type="submit" className="press mt-1 flex h-13 items-center justify-center gap-2 rounded-full bg-clay px-7 text-base font-bold text-white hover:bg-clay-dark lg:mt-0 lg:h-14">
        <SearchIcon />
        Rechercher
      </button>
    </form>
  );
}
