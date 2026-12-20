import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { amenityIcon, HeartIcon, PinIcon } from "@/components/icons";
import { ScoreBadge } from "@/components/ScoreBadge";
import { BackLink, PhotoSlot, VerifiedBadge } from "@/components/ui";
import { catalog, photoUrl } from "@/lib/api";
import { mapUrl, rating } from "@/lib/format";
import type { Partner, Photo } from "@/lib/types";
import { RoomPicker } from "./RoomPicker";

/**
 * Fiche hôtel disposée comme sur les sites de réservation : nom, adresse et note en tête,
 * galerie de photos, équipements et points forts, tableau des disponibilités, avis.
 */
export default function HotelPage(props: PageProps<"/hotels/[slug]">) {
  return (
    <Suspense fallback={<div className="h-[260px] animate-pulse bg-sand-deep lg:mx-auto lg:mt-8 lg:h-[420px] lg:w-full lg:max-w-6xl lg:rounded-2xl" />}>
      <Hotel {...props} />
    </Suspense>
  );
}

async function Hotel({ params, searchParams }: PageProps<"/hotels/[slug]">) {
  const [{ slug }, q] = await Promise.all([params, searchParams]);
  const hotel = await catalog.partner(slug);
  if (!hotel || hotel.type !== "hotel") notFound();

  const citySlug = hotel.city?.slug ?? "tanguieta";
  const checkIn = typeof q.check_in === "string" ? q.check_in : "";
  const checkOut = typeof q.check_out === "string" ? q.check_out : "";
  const back = `/hotels?city=${citySlug}${checkIn && checkOut ? `&check_in=${checkIn}&check_out=${checkOut}` : ""}` as const;
  const place = [hotel.address, hotel.district, hotel.city?.name].filter(Boolean).join(", ");
  const map = mapUrl(hotel.latitude, hotel.longitude);
  const reviews = hotel.reviews ?? [];

  return (
    <div className="flex flex-1 flex-col pb-4 lg:mx-auto lg:w-full lg:max-w-6xl lg:gap-6 lg:px-8 lg:pt-5 lg:pb-12">
      {/* PC : fil d'Ariane */}
      <nav aria-label="Fil d'Ariane" className="hidden text-[13px] text-muted lg:block">
        <Link href="/" className="text-lagoon hover:underline">Accueil</Link> ›{" "}
        <Link href={back} className="text-lagoon hover:underline">Hôtels à {hotel.city?.name ?? "Tanguiéta"}</Link> › {hotel.name}
      </nav>

      {/* Téléphone : galerie en premier, avec retour et favori */}
      <div className="relative lg:hidden">
        <MobileGallery photos={hotel.photos ?? []} name={hotel.name} />
        <span className="absolute top-5 left-4">
          <BackLink href={back} />
        </span>
        <button aria-label="Ajouter aux favoris" className="absolute top-5 right-4 flex size-11 items-center justify-center rounded-full bg-white text-clay">
          <HeartIcon />
        </button>
      </div>

      {/* En-tête : nom, adresse, note, bouton */}
      <header className="flex flex-col gap-2 px-5 pt-4 lg:flex-row lg:items-start lg:justify-between lg:gap-6 lg:px-0 lg:pt-0">
        <div className="flex min-w-0 flex-col gap-1.5">
          {hotel.verified_at && <span className="self-start"><VerifiedBadge tone="mint" /></span>}
          <h1 className="font-display text-[26px] lg:text-4xl">{hotel.name}</h1>
          <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] lg:text-sm">
            <PinIcon className="size-4 shrink-0 text-lagoon" />
            <span>{place || "Adresse communiquée à la réservation"}</span>
            {map && (
              <a href={map} target="_blank" rel="noopener noreferrer" className="font-semibold text-lagoon underline">
                Voir sur la carte
              </a>
            )}
          </p>
        </div>
        <div className="flex items-center justify-between gap-4 pt-1 lg:flex-col lg:items-end lg:pt-0">
          <ScoreBadge partner={hotel} align="left" />
          <a href="#disponibilites" className="hidden h-11 items-center rounded-lg bg-lagoon px-6 text-[15px] font-semibold text-white hover:bg-lagoon-dark hover:text-white lg:flex">
            Réserver
          </a>
        </div>
      </header>

      <div className="hidden lg:block">
        <DesktopGallery photos={hotel.photos ?? []} name={hotel.name} />
      </div>

      {/* Description et équipements | points forts */}
      <div className="flex flex-col gap-4 px-5 pt-4 lg:grid lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start lg:gap-8 lg:px-0 lg:pt-0">
        <div className="flex flex-col gap-4">
          {hotel.description && <p className="text-[15px] leading-relaxed whitespace-pre-line">{hotel.description}</p>}
          {!!hotel.amenities?.length && (
            <div className="flex flex-col gap-2.5">
              <h2 className="font-display text-lg font-semibold">Équipements les plus demandés</h2>
              <ul className="flex flex-wrap gap-2">
                {hotel.amenities.map((a) => {
                  const Icon = amenityIcon[a.code];
                  return (
                    <li key={a.id} className="flex items-center gap-2 rounded-lg border border-line bg-white px-3 py-2 text-[13px] font-medium">
                      {Icon && <Icon className="size-[18px] text-forest" />}
                      {a.code === "generator" ? "Groupe électrogène" : a.label}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>

        <aside className="flex flex-col gap-3 rounded-2xl bg-mint p-4 lg:p-5">
          <h2 className="font-display text-base font-semibold">Points forts de l&apos;établissement</h2>
          <ul className="flex flex-col gap-2 text-[13px]">
            {hotel.verified_at && <Strong>Visité et vérifié sur place par notre équipe</Strong>}
            <Strong>Paiement MTN MoMo ou Moov Money</Strong>
            <Strong>Reçu officiel pour vos frais de mission</Strong>
            {hotel.reviews_count > 0 && <Strong>Noté {rating(hotel.rating_avg)}/5 par {hotel.reviews_count} agent{hotel.reviews_count > 1 ? "s" : ""}</Strong>}
          </ul>
          <a href="#disponibilites" className="hidden h-11 items-center justify-center rounded-lg bg-lagoon text-[15px] font-semibold text-white hover:bg-lagoon-dark hover:text-white lg:flex">
            Voir les chambres
          </a>
        </aside>
      </div>

      <section id="disponibilites" className="flex scroll-mt-24 flex-col pt-6 lg:pt-2">
        <h2 className="px-5 pb-3 font-display text-xl font-semibold lg:px-0 lg:text-2xl">Disponibilités</h2>
        <RoomPicker rooms={hotel.room_types ?? []} initialCheckIn={checkIn} initialCheckOut={checkOut} />
      </section>

      {reviews.length > 0 && <Reviews hotel={hotel} />}
    </div>
  );
}

function Strong({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex gap-2">
      <span aria-hidden className="font-bold text-forest">✓</span>
      {children}
    </li>
  );
}

/** Téléphone : photos qui défilent au doigt, avec le nombre de photos. */
function MobileGallery({ photos, name }: { photos: Photo[]; name: string }) {
  if (photos.length <= 1) {
    return <PhotoSlot src={photos[0] && photoUrl(photos[0].path)} alt={name} label="Photo de l'hôtel" className="h-[260px] text-[13px]" />;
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
function DesktopGallery({ photos, name }: { photos: Photo[]; name: string }) {
  if (photos.length <= 1) {
    return <PhotoSlot src={photos[0] && photoUrl(photos[0].path)} alt={name} label="Photo de l'hôtel" className="h-[420px] rounded-2xl text-[13px]" />;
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

function Reviews({ hotel }: { hotel: Partner }) {
  return (
    <section className="flex flex-col gap-3 pt-8 lg:pt-4">
      <div className="flex items-center justify-between gap-4 px-5 lg:justify-start lg:px-0">
        <h2 className="font-display text-lg font-semibold lg:text-2xl">Ce qu&apos;en disent les agents</h2>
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
