"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { API_BASE, photoUrl } from "@/lib/api";
import { money } from "@/lib/format";
import { KIND_TEXT, useT } from "@/lib/lang";
import type { NearbyPlace, NearbyResponse, Zone } from "@/lib/types";

/** Carte chargée seulement si le visiteur la demande : Leaflet ne pèse rien sur la liste en 3G. */
const NearbyMap = dynamic(() => import("./NearbyMap"), {
  ssr: false,
  loading: () => <div className="h-80 animate-pulse rounded-[18px] bg-sand" />,
});

type Center = { lat: number; lng: number; label: string };
type Filters = { ouvert: boolean; type: string; plat: string; prix_max: string };

// Ouidah centre, en attendant la position du visiteur ou les zones saisies dans l'admin
const OUIDAH: Center = { lat: 6.3622, lng: 2.0851, label: "Ouidah centre" };
const TYPES: [string, string, string][] = [["", "Tous", "All sellers"], ["maquis", "Maquis", "Maquis"], ["stand", "Stands", "Food stalls"], ["restaurant", "Restaurants", "Restaurants"]];
const PRICES: [string, string, string][] = [["", "Tous les prix", "Any price"], ["1000", "≤ 1 000 F", "≤ 1,000 F"], ["2000", "≤ 2 000 F", "≤ 2,000 F"], ["3500", "≤ 3 500 F", "≤ 3,500 F"], ["5000", "≤ 5 000 F", "≤ 5,000 F"]];
const MY_POSITION = "Ma position";
const POSTER = "font-poster";

/**
 * « Manger autour de moi » : position du navigateur (ou zone choisie), vendeurs triés par
 * distance à pied, filtres, liste ou carte (Leaflet + OpenStreetMap, sans frais).
 */
export function NearbySearch({ city }: { city: string }) {
  const [center, setCenter] = useState<Center | null>(null);
  const [located, setLocated] = useState<"pending" | "ok" | "refused">("pending");
  const [zones, setZones] = useState<Zone[]>([]);
  const [filters, setFilters] = useState<Filters>({ ouvert: true, type: "", plat: "", prix_max: "" });
  const [plat, setPlat] = useState("");
  const [view, setView] = useState<"liste" | "carte">("liste");
  // Dernière réponse reçue, avec la requête qui l'a produite (chargement = requête différente)
  const [result, setResult] = useState<{ key: string; data: NearbyResponse | null; error: string | null } | null>(null);

  // Zones de repli (lieux de référence saisis dans l'admin)
  useEffect(() => {
    fetch(`${API_BASE}/cities/${city}/zones`, { headers: { Accept: "application/json" } })
      .then((r) => (r.ok ? r.json() : []))
      .then((z: Zone[]) => setZones(Array.isArray(z) ? z : []))
      .catch(() => {});
  }, [city]);

  function locate() {
    if (!navigator.geolocation) {
      setTimeout(() => setLocated("refused"), 0);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocated("ok");
        setCenter({ lat: pos.coords.latitude, lng: pos.coords.longitude, label: MY_POSITION });
      },
      () => setLocated("refused"),
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
    );
  }

  useEffect(locate, []);

  // Refus (ou pas de GPS) : on centre sur la première zone, le visiteur peut en choisir une autre
  const effective: Center | null =
    center ?? (located === "refused" ? (zones[0] ? { lat: zones[0].latitude, lng: zones[0].longitude, label: zones[0].name } : OUIDAH) : null);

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
    const z = zones.find((x) => String(x.id) === id);
    if (z) setCenter({ lat: z.latitude, lng: z.longitude, label: z.name });
  }

  const places = data?.partners ?? [];
  const t = useT();

  return (
    <section aria-labelledby="autour" className="px-4 pt-6">
      <h2 id="autour" className={`text-[2rem] leading-none tracking-[0.01em] ${POSTER}`}>
        {t("Manger", "Food")} <span className="text-flame">{t("autour de moi", "around me")}</span>
      </h2>
      <p className="mt-2 text-[15px] text-muted">
        {t(
          "Commandez, payez en Mobile Money ou sur place, et récupérez votre plat avec votre numéro de retrait.",
          "Order, pay by Mobile Money or cash at pickup, and collect your meal with your pickup number.",
        )}
      </p>

      {/* Position */}
      <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
        {located === "pending" && !center && <span className="rounded-full bg-sand px-3 py-2">{t("Recherche de votre position…", "Finding your location…")}</span>}
        {effective && (
          <span className="rounded-full bg-night px-3 py-2 font-semibold text-sun">
            {t("Autour de :", "Around:")} {effective.label === MY_POSITION ? t("Ma position", "My location") : effective.label}
          </span>
        )}
        <label className="flex items-center gap-2">
          <span className="sr-only">{t("Choisir une zone", "Choose an area")}</span>
          <select
            className="h-10 rounded-full border-2 border-night/15 bg-white px-3 text-sm font-semibold"
            value=""
            onChange={(e) => chooseZone(e.target.value)}
          >
            <option value="" disabled>
              {t("Choisir une zone", "Choose an area")}
            </option>
            <option value="gps">📍 {t("Ma position", "My location")}</option>
            {zones.map((z) => (
              <option key={z.id} value={z.id}>
                {z.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {located === "refused" && !center && (
        <p className="mt-2 text-[13px] text-muted">
          {t(
            "Position non disponible : choisissez une zone ci-dessus, ou autorisez la localisation dans votre navigateur.",
            "Location unavailable: choose an area above, or allow location access in your browser.",
          )}
        </p>
      )}

      {/* Filtres */}
      <div className="mt-3 flex flex-wrap gap-2 text-sm">
        <label className="flex h-10 items-center gap-2 rounded-full border-2 border-night/15 bg-white px-3 font-semibold">
          <input type="checkbox" checked={filters.ouvert} onChange={(e) => setFilters({ ...filters, ouvert: e.target.checked })} />
          {t("Ouvert maintenant", "Open now")}
        </label>
        <select className="h-10 rounded-full border-2 border-night/15 bg-white px-3 font-semibold" value={filters.type} onChange={(e) => setFilters({ ...filters, type: e.target.value })} aria-label={t("Type de vendeur", "Type of seller")}>
          {TYPES.map(([v, l, en]) => (
            <option key={v} value={v}>
              {t(l, en)}
            </option>
          ))}
        </select>
        <select className="h-10 rounded-full border-2 border-night/15 bg-white px-3 font-semibold" value={filters.prix_max} onChange={(e) => setFilters({ ...filters, prix_max: e.target.value })} aria-label={t("Prix maximum", "Maximum price")}>
          {PRICES.map(([v, l, en]) => (
            <option key={v} value={v}>
              {t(l, en)}
            </option>
          ))}
        </select>
        <form
          className="flex"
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
            className="h-10 w-48 rounded-l-full border-2 border-r-0 border-night/15 bg-white px-3"
            aria-label={t("Type de plat", "Dish")}
          />
          <button type="submit" className="h-10 rounded-r-full bg-night px-3 font-semibold text-sun">
            OK
          </button>
        </form>
      </div>

      {/* Liste / carte */}
      <div className="mt-4 flex gap-2" role="tablist">
        {(["liste", "carte"] as const).map((v) => (
          <button
            key={v}
            role="tab"
            aria-selected={view === v}
            onClick={() => setView(v)}
            className={`rounded-full px-4 py-2 text-[17px] tracking-wide ${POSTER} ${view === v ? "bg-night text-sun" : "border-2 border-night/15 bg-white text-night"}`}
          >
            {v === "liste" ? t("Liste", "List") : t("Carte", "Map")}
          </button>
        ))}
        {loading && <span className="self-center text-sm text-muted">{t("Mise à jour…", "Updating…")}</span>}
      </div>

      <div className="mt-3">
        {error && <p className="rounded-[18px] bg-white p-4 text-[15px] text-flame">{t("Réseau trop lent ou coupé. Réessayez dans un instant.", "Network too slow or down. Try again in a moment.")}</p>}
        {!error && data && places.length === 0 && (
          <p className="rounded-[18px] bg-white p-4 text-[15px]">
            {t("Aucun vendeur ne correspond à moins de 3 km. Essayez sans filtre ou une autre zone.", "No seller matches within 3 km. Try without filters or another area.")}
          </p>
        )}
        {view === "carte" && effective && places.length > 0 && <NearbyMap center={effective} places={places} />}
        {view === "liste" && places.length > 0 && (
          <ul className="flex flex-col gap-3">
            {places.map((p) => (
              <NearbyItem key={p.id} place={p} />
            ))}
          </ul>
        )}
      </div>
      <p className="mt-3 text-[13px] text-muted">
        {t(
          "Temps à pied estimés (rues et foule non comptées précisément). Carte © contributeurs OpenStreetMap.",
          "Estimated walking times (streets and crowds not precisely counted). Map © OpenStreetMap contributors.",
        )}
      </p>
    </section>
  );
}

function NearbyItem({ place }: { place: NearbyPlace }) {
  const t = useT();
  const distance = place.walk_meters >= 1000 ? `${(place.walk_meters / 1000).toLocaleString("fr-FR")} km` : `${place.walk_meters} m`;
  return (
    <li className="overflow-hidden rounded-[var(--radius-card)] bg-white shadow-[var(--shadow-card)]">
      <Link href={`/restaurants/${place.slug}`} className="flex items-stretch gap-3 p-2.5 text-ink hover:text-ink">
        {/* Photo du vendeur, temps de marche en pastille */}
        <div className="relative size-[104px] shrink-0 overflow-hidden rounded-[16px] bg-sand-deep">
          {place.photo && (
            // eslint-disable-next-line @next/next/no-img-element -- photos déjà compressées par l'API (3G)
            <img src={photoUrl(place.photo)} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
          )}
          <span className="absolute inset-x-1.5 bottom-1.5 flex items-baseline justify-center gap-1 rounded-full bg-forest/90 px-2 py-0.5 text-cream backdrop-blur">
            <span className="font-poster text-base leading-none">{place.walk_minutes}</span>
            <span className="text-[13px] font-bold">{t("min à pied", "min walk")}</span>
          </span>
        </div>
        <div className="flex min-w-0 flex-1 flex-col py-0.5">
          <div className="flex items-start justify-between gap-2">
            <h3 className={`min-w-0 text-[1.08rem] leading-tight ${POSTER}`}>{place.name}</h3>
            {place.price_from != null && (
              <p className="shrink-0 text-right text-[13px] text-muted">
                {t("dès", "from")} <span className="block font-poster text-base leading-none text-clay">{money(place.price_from)} F</span>
              </p>
            )}
          </div>
          <p className="text-[14px] text-muted">
            {t(...KIND_TEXT[place.type])}
            {place.district && ` · ${place.district}`} · {distance}
            {!place.is_open && <strong className="ml-1 text-flame">· {t("Fermé", "Closed")}</strong>}
          </p>
          {place.dishes.length > 0 && <p className="mt-1 line-clamp-1 text-[14px]">{place.dishes.map((d) => d.name).join(" · ")}</p>}
          <span className="mt-auto flex items-center justify-between gap-2 pt-1.5">
            {place.rating_avg > 0 ? (
              <span className="text-[13px] font-bold text-forest">★ {place.rating_avg.toLocaleString("fr-FR", { maximumFractionDigits: 1 })}</span>
            ) : (
              <span />
            )}
            <span className="rounded-full bg-clay px-3.5 py-1 text-[13px] font-bold text-white">{t("Commander", "Order")}</span>
          </span>
        </div>
      </Link>
    </li>
  );
}
