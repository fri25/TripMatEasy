import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Gallery } from "@/components/Gallery";
import { amenityIcon } from "@/components/icons";
import { Screen } from "@/components/motion/Screen";
import { Nearby } from "@/components/Nearby";
import { Address, Crumbs, Highlights, PartnerBar, PartnerSheet, PartnerSkeleton, Reviews, Strong } from "@/components/PartnerParts";
import { ScoreBadge } from "@/components/ScoreBadge";
import { VerifiedBadge } from "@/components/ui";
import { catalog } from "@/lib/api";
import { mapUrl, money, rating } from "@/lib/format";
import { RoomPicker } from "./RoomPicker";

/** Fiche hôtel : photos, nom, adresse et note, équipements et points forts, chambres libres, avis. */
export default function HotelPage(props: PageProps<"/hotels/[slug]">) {
  return (
    <Screen>
      <Suspense fallback={<PartnerSkeleton />}>
        <Hotel {...props} />
      </Suspense>
    </Screen>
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
  const rooms = hotel.room_types ?? [];
  const from = rooms.length ? Math.min(...rooms.map((r) => r.price_per_night)) : null;

  return (
    <>
      <PartnerBar back={back} name={hotel.name} />
      <div className="flex flex-1 flex-col pb-4 lg:mx-auto lg:w-full lg:max-w-6xl lg:px-8 lg:pt-5 lg:pb-20">
        <Crumbs back={back} label={`Hôtels à ${hotel.city?.name ?? "Tanguiéta"}`} name={hotel.name} />
        <Gallery slug={hotel.slug} photos={hotel.photos ?? []} name={hotel.name} label="Photo de l'hôtel" empty="bed" />

        <PartnerSheet>
          <header className="flex flex-col gap-4 px-5 lg:flex-row lg:items-start lg:justify-between lg:gap-8 lg:px-0">
            <div className="flex min-w-0 flex-col items-start gap-2.5">
              {hotel.verified_at && <VerifiedBadge tone="mint" />}
              <h1 className="font-display text-[31px] leading-[1.08] text-balance lg:text-6xl">{hotel.name}</h1>
              <Address place={place || "Adresse communiquée à la réservation"} map={map} mapLabel="Voir sur la carte" />
            </div>
            <div className="flex items-center justify-between gap-4 lg:flex-col lg:items-end">
              <ScoreBadge partner={hotel} align="left" endOnPc />
              {from !== null && (
                <a href="#disponibilites" className="press flex h-13 items-center rounded-full bg-clay px-6 text-[16px] font-bold text-white hover:bg-clay-dark hover:text-white">
                  Dès {money(from)} F la nuit
                </a>
              )}
            </div>
          </header>

          <div className="flex flex-col gap-7 px-5 pt-7 lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-12 lg:px-0 lg:pt-0">
            <div className="flex flex-col gap-6">
              {hotel.description && <p className="max-w-prose text-[16px] leading-relaxed whitespace-pre-line lg:text-lg">{hotel.description}</p>}
              {!!hotel.amenities?.length && (
                <ul aria-label="Équipements" className="flex flex-wrap gap-2">
                  {hotel.amenities.map((a) => {
                    const Icon = amenityIcon[a.code];
                    return (
                      <li key={a.id} className="flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-[14px] font-semibold shadow-card">
                        {Icon && <Icon size={18} className="text-clay" />}
                        {a.code === "generator" ? "Groupe électrogène" : a.label}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
            <Highlights title="Réservez l'esprit tranquille">
              {hotel.verified_at && <Strong>Visité et vérifié sur place par notre équipe</Strong>}
              <Strong>Paiement MTN MoMo ou Moov Money</Strong>
              <Strong>Reçu officiel à chaque paiement, utile pour les frais de mission</Strong>
              {hotel.reviews_count > 0 && (
                <Strong>
                  Noté {rating(hotel.rating_avg)}/5 par {hotel.reviews_count} client{hotel.reviews_count > 1 ? "s" : ""}
                </Strong>
              )}
            </Highlights>
          </div>

          <section id="disponibilites" className="flex scroll-mt-20 flex-col pt-12 lg:scroll-mt-28 lg:pt-4">
            <h2 className="px-5 pb-4 font-display text-[26px] lg:px-0 lg:pb-6 lg:text-4xl">Choisissez votre chambre</h2>
            <RoomPicker rooms={rooms} initialCheckIn={checkIn} initialCheckOut={checkOut} />
          </section>

          <Suspense fallback={null}>
            <Nearby from={hotel} />
          </Suspense>

          {(hotel.reviews?.length ?? 0) > 0 && <Reviews partner={hotel} />}
        </PartnerSheet>
      </div>
    </>
  );
}
