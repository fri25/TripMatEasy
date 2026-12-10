import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink, PhotoSlot } from "@/components/ui";
import { catalog, photoUrl } from "@/lib/api";
import { rating } from "@/lib/format";
import { MenuCart } from "./MenuCart";

/** Écran 3 de la maquette : restaurant / maquis et commande. */
export default function RestaurantPage(props: PageProps<"/restaurants/[slug]">) {
  return (
    <Suspense fallback={<div className="h-[170px] animate-pulse bg-sand-deep" />}>
      <Restaurant {...props} />
    </Suspense>
  );
}

function hoursToday(hours: Record<string, [string, string][]> | null) {
  const slots = hours && Object.values(hours)[0];
  return slots?.length ? slots.map(([a, b]) => `${a}–${b}`).join(", ") : null;
}

async function Restaurant({ params }: PageProps<"/restaurants/[slug]">) {
  const { slug } = await params;
  const place = await catalog.partner(slug);
  if (!place || place.type === "hotel") notFound();
  const hours = hoursToday(place.opening_hours);

  return (
    <div className="flex flex-1 flex-col lg:mx-auto lg:w-full lg:max-w-6xl lg:px-8 lg:py-8">
      <PhotoSlot src={place.photos?.[0] && photoUrl(place.photos[0].path)} alt={place.name} label="Photo du maquis" className="h-[170px] shrink-0 text-[13px] lg:h-[260px] lg:rounded-3xl">
        <span className="absolute top-5 left-4">
          <BackLink href={`/restaurants?city=${place.city?.slug ?? "tanguieta"}`} />
        </span>
      </PhotoSlot>

      <div className="relative -mt-[22px] flex flex-1 flex-col rounded-t-3xl bg-sand lg:mt-0 lg:rounded-none">
        <div className="flex flex-col gap-1.5 px-5 pt-5 lg:px-0 lg:pt-6">
          <h1 className="font-display text-[22px] font-semibold lg:text-4xl">{place.name}</h1>
          <div className="flex flex-wrap gap-2 text-xs">
            {hours && <span className="rounded-[10px] bg-mint px-2.5 py-1.5 font-semibold text-forest">Ouvert · {hours}</span>}
            {place.reviews_count > 0 && <span className="rounded-[10px] bg-white px-2.5 py-1.5 font-semibold text-amber">★ {rating(place.rating_avg)}</span>}
            {place.delivers_to_hotel && <span className="rounded-[10px] bg-white px-2.5 py-1.5 text-muted">Livraison à l&apos;hôtel</span>}
          </div>
        </div>
        <MenuCart partnerId={place.id} categories={place.menu_categories ?? []} delivers={place.delivers_to_hotel} deliveryFee={place.delivery_fee} />
      </div>
    </div>
  );
}
