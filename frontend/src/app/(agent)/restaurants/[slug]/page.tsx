import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { hoursToday } from "@/components/EateryResult";
import { Gallery } from "@/components/Gallery";
import { BagIcon, ClockIcon } from "@/components/icons";
import { Screen } from "@/components/motion/Screen";
import { Nearby } from "@/components/Nearby";
import { OpenStatus } from "@/components/OpenStatus";
import { Address, Crumbs, Highlights, PartnerBar, PartnerSheet, PartnerSkeleton, Reviews, Strong } from "@/components/PartnerParts";
import { ScoreBadge } from "@/components/ScoreBadge";
import { VerifiedBadge } from "@/components/ui";
import { catalog } from "@/lib/api";
import { mapUrl, money } from "@/lib/format";
import { beninClock, openingOf } from "@/lib/hours";
import { LangSwitch, T } from "@/lib/lang";
import { KIND_TEXT } from "@/lib/texts";
import { MenuCart } from "./MenuCart";

/** Fiche restaurant / maquis / stand : photos, nom et note, infos pratiques, menu et commande, avis. */
export default function RestaurantPage(props: PageProps<"/restaurants/[slug]">) {
  return (
    <Screen>
      <Suspense fallback={<PartnerSkeleton />}>
        <Restaurant {...props} />
      </Suspense>
    </Screen>
  );
}

async function Restaurant({ params }: PageProps<"/restaurants/[slug]">) {
  const { slug } = await params;
  const place = await catalog.partner(slug);
  if (!place || place.type === "hotel") notFound();

  const hours = hoursToday(place.opening_hours);
  await connection();
  const back = `/restaurants?city=${place.city?.slug ?? "tanguieta"}` as const;
  const where = [place.address, place.district, place.city?.name].filter(Boolean).join(", ");
  const map = mapUrl(place.latitude, place.longitude);

  return (
    <>
      <PartnerBar back={back} name={place.name}>
        <LangSwitch />
      </PartnerBar>
      <div className="flex flex-1 flex-col lg:mx-auto lg:w-full lg:max-w-6xl lg:px-8 lg:pt-5 lg:pb-20">
        <Crumbs back={back} label={`Restos et maquis à ${place.city?.name ?? "Tanguiéta"}`} name={place.name} />
        <Gallery slug={place.slug} photos={place.photos ?? []} name={place.name} label="Photo du maquis" />

        <PartnerSheet>
          <header className="flex flex-col gap-4 px-5 lg:flex-row lg:items-start lg:justify-between lg:gap-8 lg:px-0">
            <div className="flex min-w-0 flex-col items-start gap-2.5">
              <div className="flex flex-wrap gap-2">
                <span className="rounded-full bg-clay px-3 py-1 text-[12px] font-bold text-white"><T fr={KIND_TEXT[place.type][0]} en={KIND_TEXT[place.type][1]} /></span>
                {place.verified_at && <VerifiedBadge tone="mint" />}
              </div>
              <h1 className="font-display text-[31px] leading-[1.08] text-balance lg:text-6xl">{place.name}</h1>
              <Address place={where || <T fr="Adresse communiquée à la commande" en="Address given when you order" />} map={map} mapLabel={<T fr="Voir sur la carte" en="View on map" />} />
              <OpenStatus place={openingOf(place)} now={beninClock()} className="rounded-full bg-white px-4 py-2 text-[15px] shadow-card" />
            </div>
            <div className="flex items-center justify-between gap-4 lg:flex-col lg:items-end">
              <ScoreBadge partner={place} align="left" endOnPc />
              <a href="#menu" className="press flex h-13 items-center rounded-full bg-clay px-6 text-[16px] font-bold text-white hover:bg-clay-dark hover:text-white">
                <T fr="Voir le menu" en="See the menu" />
              </a>
              <span className="hidden lg:block"><LangSwitch /></span>
            </div>
          </header>

          <div className="flex flex-col gap-4 px-5 pt-5 lg:gap-6 lg:px-0 lg:pt-0">
            {place.description && <p className="max-w-prose text-[16px] leading-relaxed whitespace-pre-line lg:text-lg">{place.description}</p>}
            <dl className="flex flex-wrap gap-2">
              <Info Icon={ClockIcon} label={<T fr="Aujourd'hui" en="Today" />} value={hours ?? <T fr="Horaires non communiqués" en="Hours not given" />} />
              <Info
                Icon={BagIcon}
                label={<T fr="Livraison à l'hôtel" en="Hotel delivery" />}
                value={
                  place.delivers_to_hotel ? (
                    place.delivery_fee > 0 ? <>{money(place.delivery_fee)} F</> : <T fr="Offerte" en="Free" />
                  ) : (
                    <T fr="Non, à emporter" en="No, takeaway" />
                  )
                }
              />
            </dl>
          </div>

          <section id="menu" className="flex scroll-mt-20 flex-col pt-10 lg:scroll-mt-28 lg:pt-2">
            <h2 className="px-5 font-display text-[26px] lg:px-0 lg:text-4xl">Menu</h2>
            <MenuCart partnerId={place.id} categories={place.menu_categories ?? []} delivers={place.delivers_to_hotel} deliveryFee={place.delivery_fee} isOpen={place.is_open ?? true} />
          </section>

          <div className="px-5 pt-10 lg:px-0 lg:pt-0">
            <Highlights title={<T fr="Pourquoi commander ici" en="Why order here" />}>
              {place.verified_at && <Strong><T fr="Visité et vérifié sur place par notre équipe" en="Visited and checked on site by our team" /></Strong>}
              <Strong><T fr="Paiement MTN MoMo ou Moov Money, ou sur place" en="Pay by MTN MoMo, Moov Money or cash at pickup" /></Strong>
              <Strong><T fr="Reçu officiel à chaque paiement" en="Official receipt for every payment" /></Strong>
              {place.delivers_to_hotel && <Strong><T fr="Livré à l'hôtel où vous avez réservé" en="Delivered to the hotel you booked" /></Strong>}
            </Highlights>
          </div>

          <Suspense fallback={null}>
            <Nearby from={place} />
          </Suspense>

          {(place.reviews?.length ?? 0) > 0 && <Reviews partner={place} />}
          <div className="h-10 lg:hidden" />
        </PartnerSheet>
      </div>
    </>
  );
}

function Info({ Icon, label, value }: { Icon: typeof ClockIcon; label: React.ReactNode; value: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 rounded-[22px] bg-white py-2.5 pr-5 pl-3 text-[14px] shadow-card">
      <span aria-hidden className="flex size-9 items-center justify-center rounded-full bg-sand text-clay"><Icon size={18} /></span>
      <span className="flex flex-col">
        <dt className="text-[13px] text-muted">{label}</dt>
        <dd className="font-bold">{value}</dd>
      </span>
    </div>
  );
}
