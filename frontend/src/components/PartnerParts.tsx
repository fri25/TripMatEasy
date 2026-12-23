import type { ReactNode } from "react";
import { photoUrl } from "@/lib/api";
import type { Partner, Photo } from "@/lib/types";
import { ScoreBadge } from "./ScoreBadge";
import { PhotoSlot } from "./ui";

/* Morceaux communs aux fiches hôtel et restaurant (disposition des sites de réservation). */

export function Strong({ children }: { children: ReactNode }) {
  return (
    <li className="flex gap-2">
      <span aria-hidden className="font-bold text-forest">✓</span>
      {children}
    </li>
  );
}

/** Téléphone : photos qui défilent au doigt, avec le nombre de photos. */
export function MobileGallery({ photos, name, label = "Photo" }: { photos: Photo[]; name: string; label?: string }) {
  if (photos.length <= 1) {
    return <PhotoSlot src={photos[0] && photoUrl(photos[0].path)} alt={name} label={label} className="h-[260px] text-[13px]" />;
  }
  return (
    <>
      <div className="flex h-[260px] snap-x snap-mandatory overflow-x-auto [scrollbar-width:none]">
        {photos.map((p, i) => (
          <PhotoSlot key={p.id} src={photoUrl(p.path)} alt={p.alt ?? `${name}, photo ${i + 1}`} label="Photo" className="h-full w-full shrink-0 snap-center" />
        ))}
      </div>
      <span className="absolute right-4 bottom-3 rounded-full bg-night/70 px-2.5 py-1 text-xs font-semibold text-white">
        {photos.length} photos · faites glisser
      </span>
    </>
  );
}

/** PC : une grande photo et jusqu'à quatre petites, comme sur les sites de réservation. */
export function DesktopGallery({ photos, name, label = "Photo" }: { photos: Photo[]; name: string; label?: string }) {
  if (photos.length <= 1) {
    return <PhotoSlot src={photos[0] && photoUrl(photos[0].path)} alt={name} label={label} className="h-[420px] rounded-2xl text-[13px]" />;
  }
  const small = photos.slice(1, 5);
  const more = photos.length - 5;
  return (
    <div className={`grid h-[420px] gap-2 ${small.length >= 3 ? "grid-cols-[2fr_1fr_1fr] grid-rows-2" : "grid-cols-[2fr_1fr] grid-rows-2"}`}>
      <PhotoSlot src={photoUrl(photos[0].path)} alt={photos[0].alt ?? name} label="Photo" className="row-span-2 rounded-l-2xl" />
      {small.map((p, i) => {
        const last = i === small.length - 1;
        const corner = small.length >= 3 ? (i === 1 ? "rounded-tr-2xl" : i === 3 || (last && i === 2) ? "rounded-br-2xl" : "") : i === 0 ? "rounded-tr-2xl" : "rounded-br-2xl";
        return (
          <PhotoSlot
            key={p.id}
            src={photoUrl(p.path)}
            alt={p.alt ?? `${name}, photo ${i + 2}`}
            label="Photo"
            className={`${corner} ${small.length === 3 && last ? "col-span-2" : ""} ${small.length === 1 ? "row-span-2" : ""}`}
          >
            {last && more > 0 && <span className="absolute inset-0 flex items-center justify-center bg-night/55 text-lg font-semibold text-white">+{more} photos</span>}
          </PhotoSlot>
        );
      })}
    </div>
  );
}

export function Reviews({ partner: hotel }: { partner: Partner }) {
  return (
    <section className="flex flex-col gap-3 pt-8 lg:pt-4">
      <div className="flex items-center justify-between gap-4 px-5 lg:justify-start lg:px-0">
        <h2 className="font-display text-lg font-semibold lg:text-2xl">Ce qu&apos;en disent les clients</h2>
        <span className="shrink-0"><ScoreBadge partner={hotel} size="sm" /></span>
      </div>
      <ul className="flex snap-x gap-3 overflow-x-auto px-5 pb-2 [scrollbar-width:none] lg:grid lg:grid-cols-3 lg:overflow-visible lg:px-0">
        {hotel.reviews!.slice(0, 6).map((r) => (
          <li key={r.id} className="flex w-[78%] shrink-0 snap-start flex-col gap-2 rounded-2xl border border-line bg-white p-4 lg:w-auto">
            <div className="flex items-center gap-2.5">
              <span className="flex size-8 items-center justify-center rounded-full bg-clay text-[13px] font-bold text-white">
                {(r.user?.name ?? "A").charAt(0).toUpperCase()}
              </span>
              <span className="flex-1 text-[13px] font-semibold">{r.user?.name ?? "Agent"}</span>
              <span className="text-[13px] font-semibold text-amber">★ {r.rating}</span>
            </div>
            {r.comment && <p className="line-clamp-5 text-[13px] leading-relaxed">« {r.comment} »</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}
