"use client";

import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useState } from "react";
import { useToday } from "@/lib/useToday";
import { CalendarIcon, PinIcon, SearchIcon, TargetIcon } from "@/components/icons";
import { CityCombobox } from "@/components/CityCombobox";
import { Segmented } from "@/components/motion/Segmented";
import { FORWARD } from "@/components/motion/Screen";
import { DEFAULT_CITY, rememberCity, useRememberedCity } from "@/lib/city";
import { FESTIVAL_CITY, FESTIVAL_END, FESTIVAL_START, festivalSeason } from "@/lib/festival";
import type { City } from "@/lib/types";
import { ModeIcon, useHomeMode } from "./HomeStage";

/**
 * Recherche de l'accueil : « Manger » (autour de moi, ou les adresses d'une ville) ou « Dormir »
 * (ville et dates). La ville choisie est retenue et mise dans l'URL (?city=), pour que les
 * raccourcis et les adresses mises en avant suivent la destination.
 */
export function SearchCard({ city: initial = DEFAULT_CITY, fromUrl = false, cities }: { city?: string; fromUrl?: boolean; cities?: City[] | null }) {
  const router = useRouter();
  const { mode, setMode } = useHomeMode();
  const remembered = useRememberedCity();
  const [picked, setPicked] = useState<string | null>(null);
  // Accueil retrouvé plus tard : la ville choisie ailleurs entre-temps l'emporte
  useLayoutEffect(() => () => setPicked(null), []);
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
  const eating = mode === "manger";
  const festival = city === FESTIVAL_CITY && !!today && today <= FESTIVAL_START && festivalSeason(today);

  function search(e: React.FormEvent) {
    e.preventDefault();
    const q = new URLSearchParams({ city });
    if (!eating && checkIn && checkOut) {
      q.set("check_in", checkIn);
      q.set("check_out", checkOut);
    }
    router.push(`${eating ? "/restaurants" : "/hotels"}?${q}` as Route, { transitionTypes: FORWARD });
  }

  return (
    <form onSubmit={search} className="rise relative z-10 mx-4 -mt-16 flex flex-col gap-2 rounded-[32px] bg-white p-2.5 shadow-lift [--i:4] lg:mx-auto lg:-mt-20 lg:w-full lg:max-w-4xl lg:p-4">
      <Segmented
        label="Que cherchez-vous ?"
        value={mode}
        onChange={setMode}
        className="lg:max-w-sm"
        options={[
          { value: "manger", label: <><ModeIcon mode="manger" /> Manger</> },
          { value: "dormir", label: <><ModeIcon mode="dormir" /> Dormir</> },
        ]}
      />

      <div className="flex flex-col lg:flex-row lg:items-center lg:gap-2">
        <label className="flex items-center gap-3 rounded-[20px] px-3 py-2.5 transition-colors focus-within:bg-sand lg:w-64 lg:shrink-0">
          <PinIcon className="shrink-0 text-clay" />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-sm text-muted">Destination</span>
            <CityCombobox value={city} onChange={choose} initialCities={cities} label="Destination" inputClassName="bg-transparent text-base font-bold outline-none placeholder:font-normal placeholder:text-muted" />
          </span>
        </label>

        {/* Dates du séjour : se déplient quand on cherche où dormir */}
        <div className={`grid transition-[grid-template-rows,opacity] duration-500 ease-soft lg:flex-1 ${eating ? "grid-rows-[0fr] opacity-0 lg:hidden" : "grid-rows-[1fr] opacity-100 lg:starting:opacity-0"}`} inert={eating}>
          <div className="overflow-hidden">
            <div className="flex items-center gap-3 border-t border-line px-3 py-2.5 lg:border-t-0 lg:border-l lg:pl-5">
              <CalendarIcon className="shrink-0 text-clay" />
              <fieldset className="min-w-0 flex-1">
                <legend className="sr-only">Séjour</legend>
                <div className="grid grid-cols-2 gap-3">
                  <label className="flex min-w-0 flex-col">
                    <span className="text-sm text-muted">Arrivée</span>
                    <input type="date" min={today} value={checkIn} onChange={(e) => setCheckIn(e.target.value)} className="w-full min-w-0 bg-transparent text-base font-bold outline-none" />
                  </label>
                  <label className="flex min-w-0 flex-col">
                    <span className="text-sm text-muted">Départ</span>
                    <input type="date" min={checkIn || today} value={checkOut} onChange={(e) => setCheckOut(e.target.value)} className="w-full min-w-0 bg-transparent text-base font-bold outline-none" />
                  </label>
                </div>
              </fieldset>
            </div>
            {festival && (
              <button
                type="button"
                onClick={() => (setCheckIn(FESTIVAL_START), setCheckOut(FESTIVAL_END))}
                className="press mx-3 mb-2 h-10 rounded-full bg-sun/25 px-4 text-sm font-bold text-night lg:hidden"
              >
                Pendant les Vodun Days, du 2 au 9 janvier
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2 pt-1 lg:ml-auto lg:pt-0">
          {eating && (
            <button type="button" onClick={() => router.push("/autour", { transitionTypes: FORWARD })} className="press flex h-14 flex-1 items-center justify-center gap-2 rounded-full bg-clay px-3 text-base font-bold whitespace-nowrap text-white hover:bg-clay-dark sm:px-5">
              <TargetIcon /> Autour de moi
            </button>
          )}
          <button
            type="submit"
            aria-label={eating ? "Rechercher les adresses de la ville" : "Rechercher un hôtel"}
            className={`press flex h-14 items-center justify-center gap-2 rounded-full text-base font-bold whitespace-nowrap ${eating ? "flex-auto bg-mint px-3 text-forest hover:bg-mint-ink/60 sm:px-5" : "flex-1 bg-clay px-7 text-white hover:bg-clay-dark"}`}
          >
            <SearchIcon /> Rechercher
          </button>
        </div>
      </div>
    </form>
  );
}
