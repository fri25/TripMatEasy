"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useRef } from "react";
import { money } from "@/lib/format";
import type { NearbyPlace } from "@/lib/types";

/**
 * Carte Leaflet + tuiles OpenStreetMap (gratuites). Marqueurs dessinés (cercles) : aucune
 * image d'icône à télécharger. Chargée à la demande depuis NearbySearch.
 */
export default function NearbyMap({ center, places }: { center: { lat: number; lng: number; label: string }; places: NearbyPlace[] }) {
  const el = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!el.current) return;
    const map = L.map(el.current, { scrollWheelZoom: false }).setView([center.lat, center.lng], 16);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "© OpenStreetMap",
    }).addTo(map);

    L.circleMarker([center.lat, center.lng], { radius: 9, color: "#fff", weight: 3, fillColor: "#dd193a", fillOpacity: 1 })
      .addTo(map)
      .bindTooltip(center.label);

    const bounds = L.latLngBounds([[center.lat, center.lng]]);
    for (const p of places) {
      const marker = L.circleMarker([p.latitude, p.longitude], { radius: 8, color: "#1d1e22", weight: 2, fillColor: p.is_open ? "#067963" : "#9ca3af", fillOpacity: 0.95 }).addTo(map);
      const popup = document.createElement("div");
      const title = document.createElement("strong");
      title.textContent = p.name;
      const info = document.createElement("div");
      info.textContent = `${p.walk_minutes} min à pied${p.price_from != null ? ` · dès ${money(p.price_from)} F` : ""}`;
      const link = document.createElement("a");
      link.href = `/restaurants/${p.slug}`;
      link.textContent = "Commander";
      popup.append(title, info, link);
      marker.bindPopup(popup);
      bounds.extend([p.latitude, p.longitude]);
    }
    map.fitBounds(bounds, { padding: [24, 24], maxZoom: 17 });

    return () => {
      map.remove();
    };
  }, [center, places]);

  return <div ref={el} className="h-80 w-full overflow-hidden rounded-[18px] border-2 border-night/8" role="region" aria-label="Carte des vendeurs" />;
}
