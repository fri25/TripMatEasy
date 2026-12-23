"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useToday } from "@/lib/useToday";
import { CalendarIcon, PinIcon, SearchIcon } from "@/components/icons";
import { CityCombobox } from "@/components/CityCombobox";
import { DEFAULT_CITY, rememberCity, useRememberedCity } from "@/lib/city";
import type { City } from "@/lib/types";

/**
 * Recherche de l'accueil. La ville choisie est retenue et mise dans l'URL (?city=),
 * pour que les raccourcis et les hôtels mis en avant suivent la destination.
 */
export function SearchCard({ city: initial = DEFAULT_CITY, fromUrl = false, cities }: { city?: string; fromUrl?: boolean; cities?: City[] | null }) {
  const router = useRouter();
  const remembered = useRememberedCity();
  const [picked, setPicked] = useState<string | null>(null);
  const city = picked ?? (fromUrl ? initial : remembered);

  // Arrivée sur l'accueil sans ville dans l'URL : on reprend la dernière ville choisie.
  useEffect(() => {
    if (!fromUrl && remembered !== DEFAULT_CITY) router.replace(`/?city=${remembered}`, { scroll: false });
  }, [fromUrl, remembered, router]);

  function choose(slug: string) {
    setPicked(slug);
    rememberCity(slug);
    router.replace(`/?city=${slug}`, { scroll: false });
  }
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const today = useToday();

  function search(e: React.FormEvent) {
    e.preventDefault();
    const q = new URLSearchParams({ city });
    if (checkIn && checkOut) {
      q.set("check_in", checkIn);
      q.set("check_out", checkOut);
    }
    router.push(`/hotels?${q}`);
  }

  return (
    <form onSubmit={search} className="relative mx-4 -mt-11 flex flex-col gap-0.5 rounded-[18px] bg-white p-2 shadow-float ring-[3px] ring-sun lg:mx-auto lg:-mt-14 lg:w-full lg:max-w-4xl lg:flex-row lg:items-center lg:gap-2 lg:p-3">
      <label className="flex items-center gap-3 px-3 py-2.5 lg:w-64 lg:shrink-0">
        <PinIcon className="text-clay" />
        <span className="flex flex-1 flex-col">
          <span className="text-[11px] text-muted">Destination</span>
          <CityCombobox value={city} onChange={choose} initialCities={cities} label="Destination" inputClassName="bg-transparent text-[15px] font-semibold outline-none placeholder:font-normal placeholder:text-muted" />
        </span>
      </label>
      <div className="mx-3 h-px bg-line lg:mx-0 lg:h-10 lg:w-px" />
      <div className="flex items-center gap-2 py-1.5 pr-1 pl-3 lg:flex-1">
        <CalendarIcon className="shrink-0 text-clay" />
        <fieldset className="flex min-w-0 flex-1 flex-col pl-1">
          <legend className="text-[11px] text-muted">Séjour</legend>
          <div className="flex items-center gap-1 text-[15px] font-semibold">
            <input type="date" aria-label="Arrivée" min={today} value={checkIn} onChange={(e) => setCheckIn(e.target.value)} className="w-full min-w-0 bg-transparent outline-none" />
            <span aria-hidden>–</span>
            <input type="date" aria-label="Départ" min={checkIn || today} value={checkOut} onChange={(e) => setCheckOut(e.target.value)} className="w-full min-w-0 bg-transparent outline-none" />
          </div>
        </fieldset>
        <button type="submit" aria-label="Rechercher" className="flex size-12 shrink-0 items-center justify-center gap-2 rounded-[14px] bg-lagoon text-white lg:w-auto lg:px-6">
          <SearchIcon />
          <span className="hidden font-semibold lg:inline">Rechercher</span>
        </button>
      </div>
    </form>
  );
}
