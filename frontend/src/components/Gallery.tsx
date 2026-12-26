"use client";

import { useState } from "react";
import { photoUrl } from "@/lib/api";
import type { Photo } from "@/lib/types";
import { SharedPhoto } from "./motion/SharedPhoto";
import { PhotoSlot } from "./ui";

/** Disposition PC selon le nombre de photos : une grande à gauche, jusqu'à quatre petites à droite. */
const GRID = ["", "", "lg:grid-cols-[2fr_1fr]", "lg:grid-cols-[2fr_1fr] lg:grid-rows-2", "lg:grid-cols-[2fr_1fr_1fr] lg:grid-rows-2", "lg:grid-cols-[2fr_1fr_1fr] lg:grid-rows-2"];

/**
 * Photos d'une fiche. Téléphone : elles défilent au doigt et reculent quand la page monte.
 * PC : mosaïque. Un seul bloc pour les deux, donc une seule photo partagée avec la carte.
 */
export function Gallery({ slug, photos, name, label, empty }: { slug: string; photos: Photo[]; name: string; label: string; empty?: "food" | "bed" }) {
  const [at, setAt] = useState(0);
  const n = photos.length;
  const more = n - 5;

  return (
    <div className="relative h-[clamp(290px,84vw,410px)] overflow-hidden bg-sand-deep lg:h-[480px] lg:rounded-[40px]">
      <div
        role="group"
        aria-label={n > 1 ? `Photos de ${name}` : undefined}
        tabIndex={n > 1 ? 0 : undefined}
        onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        className={`hero-photo nav-hidden-scrollbar flex h-full snap-x snap-mandatory overflow-x-auto lg:grid lg:gap-2.5 lg:overflow-visible ${GRID[Math.min(n, 5)] ?? ""}`}
      >
        <SharedPhoto slug={slug}>
          <PhotoSlot src={photos[0] && photoUrl(photos[0].path)} alt={photos[0]?.alt ?? name} label={label} empty={empty} eager className={`group size-full shrink-0 snap-center text-[14px] ${n > 2 ? "lg:row-span-2" : ""}`} />
        </SharedPhoto>
        {photos.slice(1).map((p, i) => (
          <PhotoSlot
            key={p.id}
            src={photoUrl(p.path)}
            alt={p.alt ?? `${name}, photo ${i + 2}`}
            label="Photo"
            className={`group size-full shrink-0 snap-center ${n === 4 && i === 0 ? "lg:col-span-2" : ""} ${i > 3 ? "lg:hidden" : ""}`}
          >
            {i === 3 && more > 0 && <span className="absolute inset-0 hidden items-center justify-center bg-night/55 font-display text-2xl font-extrabold text-white lg:flex">+{more} photos</span>}
          </PhotoSlot>
        ))}
      </div>

      {n > 1 && (
        <div aria-hidden className="absolute inset-x-0 bottom-13 flex justify-center gap-1.5 lg:hidden">
          {photos.slice(0, 8).map((p, i) => (
            <span key={p.id} className={`h-2 rounded-full bg-white shadow-[0_1px_4px_rgb(0_0_0/0.35)] transition-[width,opacity] duration-400 ease-soft ${i === at ? "w-6" : "w-2 opacity-60"}`} />
          ))}
        </div>
      )}
    </div>
  );
}
