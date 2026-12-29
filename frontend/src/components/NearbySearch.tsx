"use client";

import type { Route } from "next";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState } from "react";
import { API_BASE, photoUrl } from "@/lib/api";
import { rememberCity, useCities, useRememberedCity } from "@/lib/city";
import { CITY_CENTERS, nearestCity } from "@/lib/cityCenters";
import { money } from "@/lib/format";
import { KIND_TEXT, useT } from "@/lib/lang";
import type { NearbyPlace, NearbyResponse, Zone } from "@/lib/types";
import { ArrowIcon, ChevronIcon, ClockIcon, PinIcon, SearchIcon, StarIcon, WalkIcon } from "./icons";
import { Segmented } from "./motion/Segmented";
import { CardLink, SharedPhoto } from "./motion/SharedPhoto";
import { PhotoSlot } from "./ui";

/** Carte chargée seulement si le visiteur la demande : Leaflet ne pèse rien sur la liste en 3G. */
const NearbyMap = dynamic(() => import("./NearbyMap"), {
  ssr: false,
  loading: () => <div className="skeleton h-[60vh] rounded-[36px]" />,
});

type Center = { lat: number; lng: number; label: string };
type Filters = { ouvert: boolean; type: string; plat: string; prix_max: string };

// Page Vodun Days : centre de Ouidah, tant que l'admin n'a pas saisi de zones
const OUIDAH = centerOf("ouidah", "Ouidah centre");
/** Au-delà, on montre les vendeurs de la ville sans attendre (demande de localisation restée sans réponse). */
const LOCATE_PATIENCE = 8_000;
const TYPES: [string, string, string][] = [["", "Tous", "All sellers"], ["maquis", "Maquis", "Maquis"], ["stand", "Stands", "Food stalls"], ["restaurant", "Restaurants", "Restaurants"]];
const PRICES: [string, string, string][] = [["", "Tous les prix", "Any price"], ["1000", "Jusqu'à 1 000 F", "Up to 1,000 F"], ["2000", "Jusqu'à 2 000 F", "Up to 2,000 F"], ["3500", "Jusqu'à 3 500 F", "Up to 3,500 F"], ["5000", "Jusqu'à 5 000 F", "Up to 5,000 F"]];
const MY_POSITION = "Ma position";
const POSTER = "font-poster";

function centerOf(slug: string, label = CITY_CENTERS[slug].name): Center {
  return { lat: CITY_CENTERS[slug].lat, lng: CITY_CENTERS[slug].lng, label };
}

/**
 * « Manger autour de moi » : position du navigateur (ou zone choisie), vendeurs triés par
 * distance à pied, filtres, liste ou carte (Leaflet + OpenStreetMap, sans frais).
 *
 * Avec `city` : section de la page d'une ville (Vodun Days), avec son titre et les zones de la ville.
 * Sans `city` : page /autour, valable partout. Sans position, on part de la dernière ville choisie.
 */
export function NearbySearch({ city: fixed }: { city?: string }) {
  const remembered = useRememberedCity();
  const cities = useCities();
  const [center, setCenter] = useState<Center | null>(null);
  const [located, setLocated] = useState<"pending" | "ok" | "refused">("pending");
  const [zones, setZones] = useState<Zone[]>([]);
  const [filters, setFilters] = useState<Filters>({ ouvert: true, type: "", plat: "", prix_max: "" });
  const [plat, setPlat] = useState("");
  const [view, setView] = useState<"liste" | "carte">("liste");
  // Dernière réponse reçue, avec la requête qui l'a produite (chargement = requête différente)
  const [result, setResult] = useState<{ key: string; data: NearbyResponse | null; error: string | null } | null>(null);

  // Ville dont on propose les zones et les restos : la page, sinon la plus proche, sinon la dernière choisie
  const city = fixed ?? (center?.label === MY_POSITION ? nearestCity(center.lat, center.lng) : remembered);
  const cityName = cities?.find((c) => c.slug === city)?.name ?? CITY_CENTERS[city]?.name;

  // Zones de repli (lieux de référence saisis dans l'admin)
  useEffect(() => {
    fetch(`${API_BASE}/cities/${city}/zones`, { headers: { Accept: "application/json" } })
      .then((r) => (r.ok ? r.json() : []))
      .then((z: Zone[]) => setZones(Array.isArray(z) ? z : []))
      .catch(() => {});
  }, [city]);

  /** `auto` : demande faite à l'ouverture de la page. Elle ne remplace jamais une zone déjà choisie. */
  function locate(auto = false) {
    if (!navigator.geolocation) {
      setTimeout(() => setLocated("refused"), 0);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocated("ok");
        const here = { lat: pos.coords.latitude, lng: pos.coords.longitude, label: MY_POSITION };
        setCenter((chosen) => (auto && chosen ? chosen : here));
      },
      () => setLocated("refused"),
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
    );
  }

  useEffect(() => {
    locate(true);
    const timer = setTimeout(() => setLocated((l) => (l === "pending" ? "refused" : l)), LOCATE_PATIENCE);
    return () => clearTimeout(timer);
  }, []);

  // Refus (ou pas de GPS) : première zone de la page, ou centre de la dernière ville choisie. Le visiteur peut en changer.
  const fallback: Center = fixed
    ? zones[0] ? { lat: zones[0].latitude, lng: zones[0].longitude, label: zones[0].name } : OUIDAH
    : CITY_CENTERS[remembered] ? centerOf(remembered) : OUIDAH;
  const effective: Center | null = center ?? (located === "refused" ? fallback : null);

  let key = "";
  if (effective) {
    const q = new URLSearchParams({ lat: String(effective.lat), lng: String(effective.lng), rayon: "3000", ouvert: filters.ouvert ? "1" : "0" });
    if (filters.type) q.set("type", filters.type);
    if (filters.plat) q.set("plat", filters.plat);
    if (filters.prix_max) q.set("prix_max", filters.prix_max);
    key = q.toString();
  }

  useEffect(() => {
    if (!key) return;
    const ctrl = new AbortController();
    fetch(`${API_BASE}/nearby?${key}`, { headers: { Accept: "application/json" }, signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: NearbyResponse) => setResult({ key, data: d, error: null }))
      .catch((e) => {
        if (e?.name !== "AbortError") setResult((prev) => ({ key, data: prev?.data ?? null, error: "network" }));
      });
    return () => ctrl.abort();
  }, [key]);

  const loading = !!key && result?.key !== key;
  const data = result?.data ?? null;
  const error = result?.key === key ? result.error : null;

  function chooseZone(id: string) {
    if (id === "gps") return locate();
    const town = !fixed && cities?.find((c) => c.slug === id);
    if (town) {
      rememberCity(town.slug);
      return setCenter(centerOf(town.slug, town.name));
    }
    const z = zones.find((x) => String(x.id) === id);
    if (!z) return;
    if (!fixed) rememberCity(city);
    setCenter({ lat: z.latitude, lng: z.longitude, label: z.name });
  }

  const places = data?.partners ?? [];
  const t = useT();

  const waiting = !data && !error;
  const zoneOptions = zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>);
  const chooseLabel = fixed ? t("Choisir une zone", "Choose an area") : t("Choisir une ville", "Choose a town");
  const pill = "h-12 rounded-full bg-white text-base font-bold shadow-card";

  return (
    <section aria-labelledby={fixed && "autour"} aria-label={fixed ? undefined : t("Vendeurs autour de vous", "Sellers around you")} className={`flex flex-col gap-4 px-4 ${fixed ? "pt-10 lg:pt-20" : "pt-5 lg:pt-10"}`}>
      {fixed && (
        <div className="reveal flex flex-col gap-2 px-1 [--lift:16px]">
          <h2 id="autour" className={`text-2xl leading-[0.98] text-balance sm:text-display ${POSTER}`}>
            {t("Manger", "Food")} <span className="text-clay">{t("autour de moi", "around me")}</span>
          </h2>
          <p className="max-w-2xl text-base leading-relaxed text-muted">
            {t(
              "Commandez, payez en Mobile Money ou sur place, et récupérez votre plat avec votre numéro de retrait.",
              "Order, pay by Mobile Money or cash at pickup, and collect your meal with your pickup number.",
            )}
          </p>
        </div>
      )}

      {/* Position */}
      <div className="bg-weave-night flex items-center gap-4 rounded-[32px] p-4 text-cream lg:p-5">
        <span aria-hidden className="relative flex size-16 shrink-0 items-center justify-center">
          {/* Les ondes tournent tant qu'on cherche, puis s'arrêtent */}
          {[0, 1].map((i) => (
            <span key={i} className={`absolute inset-0 rounded-full border-2 border-sun ${effective && !loading ? "opacity-25" : "opacity-0"}`} style={effective && !loading ? { scale: 0.75 + i * 0.25 } : { animation: `tz-ring 1.8s var(--ease-soft) ${i * 900}ms infinite` }} />
          ))}
          <span key={effective?.label ?? "wait"} className="pop flex size-10 items-center justify-center rounded-full bg-clay text-white"><PinIcon size={20} /></span>
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span aria-live="polite" className="text-base leading-snug font-bold">
            {!effective
              ? t("Recherche de votre position…", "Finding your location…")
              : effective.label === MY_POSITION
                ? t("Autour de ma position", "Around my location")
                : `${t("Autour de :", "Around:")} ${effective.label}`}
          </span>
          <label className="relative flex w-full max-w-72 items-center text-base font-bold text-sun">
            <span className="sr-only">{chooseLabel}</span>
            <select className="h-11 w-full cursor-pointer appearance-none rounded-full bg-white/12 pr-10 pl-4 [&_optgroup]:text-ink [&_option]:text-ink" value="" onChange={(e) => chooseZone(e.target.value)}>
              <option value="" disabled>
                {chooseLabel}
              </option>
              <option value="gps">{t("Ma position", "My location")}</option>
              {!fixed && (
                <optgroup label={t("Villes", "Towns")}>
                  {cities?.filter((c) => CITY_CENTERS[c.slug]).map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
                </optgroup>
              )}
              {fixed ? zoneOptions : zones.length > 0 && <optgroup label={`${t("Quartiers et lieux de", "Places in")} ${cityName ?? ""}`}>{zoneOptions}</optgroup>}
            </select>
            <ChevronIcon size={18} className="pointer-events-none absolute right-3" />
          </label>
        </div>
      </div>
      {located === "refused" && !center && (
        <p className="rise px-1 text-base leading-relaxed text-muted">
          {fixed
            ? t(
                "Position non disponible : choisissez une zone ci-dessus, ou autorisez la localisation dans votre navigateur.",
                "Location unavailable: choose an area above, or allow location access in your browser.",
              )
            : t(
                "Position non disponible : choisissez une ville ci-dessus, ou autorisez la localisation dans votre navigateur.",
                "Location unavailable: choose a town above, or allow location access in your browser.",
              )}
        </p>
      )}

      {/* Recherche d'un plat et filtres */}
      <form
        className="relative"
        onSubmit={(e) => {
          e.preventDefault();
          setFilters({ ...filters, plat: plat.trim() });
        }}
      >
        <input
          type="search"
          value={plat}
          onChange={(e) => setPlat(e.target.value)}
          placeholder={t("Un plat : poisson, akassa…", "A dish: fish, akassa…")}
          className="h-15 w-full rounded-full border-2 border-transparent bg-white pr-16 pl-6 text-base font-bold shadow-card outline-none transition-colors placeholder:font-normal placeholder:text-muted focus:border-clay"
          aria-label={t("Type de plat", "Dish")}
        />
        <button type="submit" aria-label={t("Chercher ce plat", "Search this dish")} className="press absolute top-2 right-2 flex size-11 items-center justify-center rounded-full bg-clay text-white hover:bg-clay-dark">
          <SearchIcon />
        </button>
      </form>
      <div className="flex flex-wrap gap-2 pb-1">
        <button type="button" role="switch" aria-checked={filters.ouvert} onClick={() => setFilters({ ...filters, ouvert: !filters.ouvert })} className={`press flex shrink-0 items-center gap-2.5 px-4 ${pill} ${filters.ouvert ? "bg-forest! text-white" : ""}`}>
          <span aria-hidden className={`flex h-6 w-10 items-center rounded-full p-1 transition-colors duration-300 ${filters.ouvert ? "bg-clay" : "bg-sand-deep"}`}>
            <span className={`size-4 rounded-full bg-white transition-transform duration-400 ease-spring ${filters.ouvert ? "translate-x-4" : ""}`} />
          </span>
          {t("Ouvert maintenant", "Open now")}
        </button>
        <Choice label={t("Type de vendeur", "Type of seller")} value={filters.type} onChange={(type) => setFilters({ ...filters, type })} options={TYPES.map(([v, l, en]) => [v, t(l, en)])} className={pill} />
        <Choice label={t("Prix maximum", "Maximum price")} value={filters.prix_max} onChange={(prix_max) => setFilters({ ...filters, prix_max })} options={PRICES.map(([v, l, en]) => [v, t(l, en)])} className={pill} />
      </div>

      {/* Liste / carte */}
      <div className="flex items-center gap-4">
        <Segmented
          label={t("Affichage", "View")}
          tone="night"
          value={view}
          onChange={setView}
          className="w-60"
          options={[
            { value: "liste", label: t("Liste", "List") },
            { value: "carte", label: t("Carte", "Map") },
          ]}
        />
        <span aria-live="polite" className="text-sm leading-tight text-muted">
          {loading ? t("Mise à jour…", "Updating…") : places.length > 0 ? `${places.length} ${t(places.length > 1 ? "vendeurs" : "vendeur", places.length > 1 ? "sellers" : "seller")}` : ""}
        </span>
      </div>

      {error && <p role="alert" className="shake rounded-[28px] bg-white p-5 text-base font-bold text-flame shadow-card">{t("Réseau trop lent ou coupé. Réessayez dans un instant.", "Network too slow or down. Try again in a moment.")}</p>}
      {!error && data && places.length === 0 && (
        <div className="rise flex flex-col items-start gap-3 rounded-[28px] bg-white p-5 text-base leading-relaxed shadow-card">
          <p>
            {filters.ouvert ? (
              <>
                {t("Aucun vendeur ouvert à moins de 3 km.", "No seller open within 3 km.")}{" "}
                <button type="button" onClick={() => setFilters({ ...filters, ouvert: false })} className="font-bold text-clay underline underline-offset-4 hover:text-clay-dark">
                  {t("Affichez aussi ceux qui sont fermés.", "Show closed ones too.")}
                </button>
              </>
            ) : (
              t("Aucun vendeur ne correspond à moins de 3 km. Essayez sans filtre ou une autre zone.", "No seller matches within 3 km. Try without filters or another area.")
            )}
          </p>
          {!fixed && cityName && (
            <Link href={`/restaurants?city=${city}` as Route} className="press flex min-h-12 items-center gap-2 rounded-full bg-clay px-5 py-2 font-bold text-white hover:bg-clay-dark hover:text-white">
              {t(`Voir les restos de ${cityName}`, `See places to eat in ${cityName}`)} <ArrowIcon size={18} className="shrink-0" />
            </Link>
          )}
        </div>
      )}
      {waiting && (
        <div className="flex flex-col gap-3 lg:grid lg:grid-cols-2 lg:gap-5" aria-busy="true">
          {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-[150px] rounded-[32px]" />)}
        </div>
      )}
      {view === "carte" && effective && places.length > 0 && <div className="pop"><NearbyMap center={effective} places={places} /></div>}
      {view === "liste" && places.length > 0 && (
        <ul className={`flex flex-col gap-3 transition-opacity duration-300 lg:grid lg:grid-cols-2 lg:gap-5 ${loading ? "opacity-55" : ""}`}>
          {places.map((p, i) => (
            <NearbyItem key={p.id} place={p} rank={i} />
          ))}
        </ul>
      )}
      <p className="px-1 text-base leading-relaxed text-muted">
        {t(
          "Temps à pied estimés (rues et foule non comptées précisément). Carte © contributeurs OpenStreetMap.",
          "Estimated walking times (streets and crowds not precisely counted). Map © OpenStreetMap contributors.",
        )}
      </p>
    </section>
  );
}

function Choice({ label, value, onChange, options, className }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][]; className: string }) {
  return (
    <label className="relative flex shrink-0 items-center">
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className={`cursor-pointer appearance-none pr-9 pl-4 [&>option]:bg-white [&>option]:text-ink ${className} ${value ? "bg-forest! text-white" : ""}`}>
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
      <ChevronIcon size={18} className={`pointer-events-none absolute right-3 ${value ? "text-white" : "text-muted"}`} />
    </label>
  );
}

function NearbyItem({ place, rank }: { place: NearbyPlace; rank: number }) {
  const t = useT();
  const photo = place.photo ? photoUrl(place.photo) : undefined;
  const distance = place.walk_meters >= 1000 ? `${(place.walk_meters / 1000).toLocaleString("fr-FR")} km` : `${place.walk_meters} m`;
  return (
    <li className="rise" style={{ "--i": Math.min(rank, 7) } as React.CSSProperties}>
      <CardLink slug={place.slug} photo={photo} href={`/restaurants/${place.slug}`} className="press group flex h-full gap-4 rounded-[32px] bg-white p-2.5 max-[400px]:gap-3 text-ink shadow-card transition-shadow hover:text-ink lg:hover:shadow-lift">
        <SharedPhoto slug={place.slug}>
          <PhotoSlot src={photo} alt="" label="" className="min-h-[148px] w-[118px] shrink-0 self-stretch max-[400px]:w-[100px] rounded-t-[59px] rounded-b-[24px] lg:w-[150px] lg:rounded-t-[75px]" />
        </SharedPhoto>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5 py-2 pr-2">
          <h3 className={`text-lg leading-tight text-balance ${POSTER}`}>{place.name}</h3>
          <p className="text-sm leading-snug text-muted">
            {t(...KIND_TEXT[place.type])}
            {place.district && ` · ${place.district}`}
          </p>
          {place.dishes.length > 0 && <p className="text-sm leading-snug">{place.dishes.map((d) => d.name).join(", ")}</p>}
          <p className="flex flex-wrap items-center gap-1.5 text-sm font-bold">
            <span className="flex items-center gap-1 rounded-full bg-mint px-2.5 py-1 text-forest"><WalkIcon size={15} /> {place.walk_minutes} min · {distance}</span>
            {place.rating_avg > 0 && <span className="flex items-center gap-1 rounded-full bg-sand px-2.5 py-1"><StarIcon size={13} fill="currentColor" className="text-sun" />{place.rating_avg.toLocaleString("fr-FR", { maximumFractionDigits: 1 })}</span>}
            {!place.is_open && <span className="flex items-center gap-1 rounded-full bg-blush px-2.5 py-1 text-clay-dark"><ClockIcon size={14} />{t("Fermé", "Closed")}</span>}
          </p>
          <span className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-1">
            {place.price_from != null ? <span className="font-poster text-lg leading-tight max-[400px]:w-min"><span className="font-sans text-sm font-normal text-muted">{t("dès", "from")}</span> <span className="inline-block whitespace-nowrap">{money(place.price_from)} F</span></span> : <span />}
            <span className="rounded-full bg-clay px-4 py-2 text-sm font-bold text-white transition-transform duration-500 ease-spring group-hover:scale-105 max-[400px]:px-3">{t("Commander", "Order")}</span>
          </span>
        </div>
      </CardLink>
    </li>
  );
}
