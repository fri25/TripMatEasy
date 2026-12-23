import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { hoursToday } from "@/components/EateryResult";
import { PinIcon } from "@/components/icons";
import { DesktopGallery, MobileGallery, Reviews, Strong } from "@/components/PartnerParts";
import { ScoreBadge } from "@/components/ScoreBadge";
import { BackLink, VerifiedBadge } from "@/components/ui";
import { catalog } from "@/lib/api";
import { mapUrl, money } from "@/lib/format";
import { LangSwitch, T } from "@/lib/lang";
import { KIND_TEXT } from "@/lib/texts";
import { MenuCart } from "./MenuCart";

/**
 * Fiche restaurant / maquis, même disposition que la fiche hôtel :
 * nom, adresse et note en tête, photos, infos pratiques, menu et commande, avis.
 */
export default function RestaurantPage(props: PageProps<"/restaurants/[slug]">) {
  return (
    <Suspense fallback={<div className="h-[220px] animate-pulse bg-sand-deep lg:mx-auto lg:mt-8 lg:h-[320px] lg:w-full lg:max-w-6xl lg:rounded-2xl" />}>
      <Restaurant {...props} />
    </Suspense>
  );
}

async function Restaurant({ params }: PageProps<"/restaurants/[slug]">) {
  const { slug } = await params;
  const place = await catalog.partner(slug);
  if (!place || place.type === "hotel") notFound();

  const hours = hoursToday(place.opening_hours);
  const back = `/restaurants?city=${place.city?.slug ?? "tanguieta"}` as const;
  const where = [place.address, place.district, place.city?.name].filter(Boolean).join(", ");
  const map = mapUrl(place.latitude, place.longitude);
  const photos = place.photos ?? [];

  return (
    <div className="flex flex-1 flex-col pb-4 lg:mx-auto lg:w-full lg:max-w-6xl lg:gap-6 lg:px-8 lg:pt-5 lg:pb-12">
      <nav aria-label="Fil d'Ariane" className="hidden text-[13px] text-muted lg:block">
        <Link href="/" className="text-lagoon hover:underline">Accueil</Link> ›{" "}
        <Link href={back} className="text-lagoon hover:underline">Restos et maquis à {place.city?.name ?? "Tanguiéta"}</Link> › {place.name}
      </nav>

      <div className="relative lg:hidden">
        <MobileGallery photos={photos} name={place.name} label="Photo du maquis" />
        <span className="absolute top-5 left-4">
          <BackLink href={back} />
        </span>
        <span className="absolute top-5 right-4">
          <LangSwitch />
        </span>
      </div>

      <header className="flex flex-col gap-2 px-5 pt-4 lg:flex-row lg:items-start lg:justify-between lg:gap-6 lg:px-0 lg:pt-0">
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex flex-wrap gap-2">
            <span className="rounded-[10px] bg-sand-deep/60 px-2.5 py-1.5 text-[13px] font-semibold text-clay-dark"><T fr={KIND_TEXT[place.type][0]} en={KIND_TEXT[place.type][1]} /></span>
            {place.verified_at && <VerifiedBadge tone="mint" />}
          </div>
          <h1 className="font-display text-[26px] lg:text-4xl">{place.name}</h1>
          <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] lg:text-sm">
            <PinIcon className="size-4 shrink-0 text-lagoon" />
            <span>{where || <T fr="Adresse communiquée à la commande" en="Address given when you order" />}</span>
            {map && (
              <a href={map} target="_blank" rel="noopener noreferrer" className="font-semibold text-lagoon underline">
                <T fr="Voir sur la carte" en="View on map" />
              </a>
            )}
          </p>
        </div>
        <div className="flex items-center justify-between gap-4 pt-1 lg:flex-col lg:items-end lg:pt-0">
          <ScoreBadge partner={place} align="left" />
          <a href="#menu" className="hidden h-11 items-center rounded-lg bg-lagoon px-6 text-[15px] font-semibold text-white hover:bg-lagoon-dark hover:text-white lg:flex">
            <T fr="Voir le menu" en="See the menu" />
          </a>
          <span className="hidden lg:block"><LangSwitch /></span>
        </div>
      </header>

      {photos.length > 0 && (
        <div className="hidden lg:block">
          <DesktopGallery photos={photos} name={place.name} label="Photo du maquis" />
        </div>
      )}

      <div className="flex flex-col gap-4 px-5 pt-4 lg:grid lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start lg:gap-8 lg:px-0 lg:pt-0">
        <div className="flex flex-col gap-3">
          {place.description && <p className="text-[15px] leading-relaxed whitespace-pre-line">{place.description}</p>}
          <dl className="grid grid-cols-2 gap-2 text-[13px] lg:max-w-xl">
            <Info label={<T fr="Horaires du jour" en="Today's hours" />} value={hours ?? <T fr="Non communiqués" en="Not given" />} />
            <Info
              label={<T fr="Livraison à l'hôtel" en="Hotel delivery" />}
              value={
                place.delivers_to_hotel ? (
                  place.delivery_fee > 0 ? <T fr={`Oui · ${money(place.delivery_fee)} FCFA`} en={`Yes · ${money(place.delivery_fee)} FCFA`} /> : <T fr="Oui · offerte" en="Yes · free" />
                ) : (
                  <T fr="Non, à emporter" en="No, takeaway" />
                )
              }
            />
          </dl>
        </div>
        <aside className="flex flex-col gap-3 rounded-2xl bg-mint p-4 lg:p-5">
          <h2 className="font-display text-base font-semibold"><T fr="Pourquoi commander ici" en="Why order here" /></h2>
          <ul className="flex flex-col gap-2 text-[13px]">
            {place.verified_at && <Strong><T fr="Visité et vérifié sur place par notre équipe" en="Visited and checked on site by our team" /></Strong>}
            <Strong><T fr="Paiement MTN MoMo ou Moov Money, ou sur place" en="Pay by MTN MoMo, Moov Money or cash at pickup" /></Strong>
            <Strong><T fr="Reçu officiel à chaque paiement" en="Official receipt for every payment" /></Strong>
            {place.delivers_to_hotel && <Strong><T fr="Livré à l'hôtel où vous avez réservé" en="Delivered to the hotel you booked" /></Strong>}
          </ul>
        </aside>
      </div>

      <section id="menu" className="flex scroll-mt-24 flex-col pt-6 lg:pt-2">
        <h2 className="px-5 pb-1 font-display text-xl font-semibold lg:px-0 lg:text-2xl">Menu</h2>
        <MenuCart partnerId={place.id} categories={place.menu_categories ?? []} delivers={place.delivers_to_hotel} deliveryFee={place.delivery_fee} isOpen={place.is_open ?? true} />
      </section>

      {(place.reviews?.length ?? 0) > 0 && <Reviews partner={place} />}
    </div>
  );
}

function Info({ label, value }: { label: React.ReactNode; value: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-xl border border-line bg-white px-3 py-2.5">
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd className="font-semibold">{value}</dd>
    </div>
  );
}
