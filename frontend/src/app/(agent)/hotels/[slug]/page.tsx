import { notFound } from "next/navigation";
import { Suspense } from "react";
import { amenityIcon, HeartIcon } from "@/components/icons";
import { BackLink, PhotoSlot, VerifiedBadge } from "@/components/ui";
import { catalog, photoUrl } from "@/lib/api";
import { rating } from "@/lib/format";
import { RoomPicker } from "./RoomPicker";

/** Écran 2 de la maquette : fiche hôtel et réservation. */
export default function HotelPage(props: PageProps<"/hotels/[slug]">) {
  return (
    <Suspense fallback={<div className="h-[250px] animate-pulse bg-sand-deep" />}>
      <Hotel {...props} />
    </Suspense>
  );
}

async function Hotel({ params, searchParams }: PageProps<"/hotels/[slug]">) {
  const [{ slug }, q] = await Promise.all([params, searchParams]);
  const hotel = await catalog.partner(slug);
  if (!hotel || hotel.type !== "hotel") notFound();
  const photo = hotel.photos?.[0];

  return (
    <div className="flex flex-1 flex-col lg:mx-auto lg:grid lg:w-full lg:max-w-6xl lg:grid-cols-[minmax(0,1fr)_440px] lg:items-start lg:gap-10 lg:px-8 lg:py-8">
      <div className="flex flex-col">
        <PhotoSlot src={photo && photoUrl(photo.path)} alt={hotel.name} label="Photo de l'hôtel" className="h-[250px] shrink-0 text-[13px] lg:h-[420px] lg:rounded-3xl">
          <span className="absolute top-5 left-4">
            <BackLink href={`/hotels?city=${hotel.city?.slug ?? "tanguieta"}`} />
          </span>
          <button aria-label="Ajouter aux favoris" className="absolute top-5 right-4 flex size-11 items-center justify-center rounded-full bg-white text-clay">
            <HeartIcon />
          </button>
        </PhotoSlot>

        <div className="relative -mt-[22px] flex flex-col rounded-t-3xl bg-sand lg:mt-0 lg:rounded-none">
          <div className="flex flex-col gap-1.5 px-5 pt-5 lg:px-0 lg:pt-6">
            {hotel.verified_at && <span className="self-start"><VerifiedBadge tone="mint" /></span>}
            <h1 className="font-display text-2xl font-semibold lg:text-4xl">{hotel.name}</h1>
            <p className="text-[13px] text-muted lg:text-base">
              {hotel.city?.name ?? "Tanguiéta"}
              {hotel.district && ` · ${hotel.district}`}
              {hotel.reviews_count > 0 && (
                <span className="font-semibold text-amber">
                  {" "}· ★ {rating(hotel.rating_avg)} ({hotel.reviews_count} avis)
                </span>
              )}
            </p>
            {hotel.description && <p className="hidden pt-2 text-[15px] leading-relaxed lg:block">{hotel.description}</p>}
          </div>

          {!!hotel.amenities?.length && (
            <ul className="grid grid-cols-4 gap-2 px-5 pt-4 lg:max-w-xl lg:gap-3 lg:px-0 lg:pt-6">
              {hotel.amenities.map((a) => {
                const Icon = amenityIcon[a.code];
                return (
                  <li key={a.id} className="flex flex-col items-center gap-1.5 rounded-[14px] bg-white px-1 py-2.5 text-center text-[11px] font-medium lg:py-4 lg:text-xs">
                    {Icon && <Icon className="text-forest" />}
                    {a.code === "generator" ? "Électrogène" : a.label}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {/* Panneau de réservation : sous les infos sur mobile, colonne fixe à droite sur PC */}
      <aside className="flex flex-1 flex-col lg:sticky lg:top-24 lg:flex-none lg:overflow-hidden lg:rounded-3xl lg:bg-white lg:shadow-float">
        <RoomPicker
          rooms={hotel.room_types ?? []}
          initialCheckIn={typeof q.check_in === "string" ? q.check_in : ""}
          initialCheckOut={typeof q.check_out === "string" ? q.check_out : ""}
        />
      </aside>
    </div>
  );
}
