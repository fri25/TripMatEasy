import { photoUrl } from "@/lib/api";
import { money, rating } from "@/lib/format";
import type { Partner } from "@/lib/types";
import { StarIcon } from "./icons";
import { CardLink, SharedPhoto } from "./motion/SharedPhoto";
import { PhotoSlot, VerifiedBadge } from "./ui";

/** Carte d'hôtel de l'accueil : la photo prend toute la place, nom et prix posés dessus. */
export function HotelCard({ hotel, href }: { hotel: Partner; href: string }) {
  const photo = hotel.photos?.[0] && photoUrl(hotel.photos[0].path);

  return (
    <CardLink slug={hotel.slug} photo={photo} href={href} className="press group relative isolate flex aspect-[4/5] flex-col justify-end overflow-hidden rounded-[32px] bg-forest text-white shadow-card transition-shadow hover:text-white lg:hover:shadow-lift">
      <SharedPhoto slug={hotel.slug}>
        <PhotoSlot src={photo} alt={hotel.name} label="Photo de l'hôtel" empty="bed" className="absolute! inset-0 -z-20 rounded-[32px]" />
      </SharedPhoto>
      <span aria-hidden className="absolute inset-x-0 bottom-0 -z-10 h-3/5 rounded-b-[32px] bg-[linear-gradient(180deg,transparent,rgb(11_36_25/0.92))]" />
      {hotel.verified_at && (
        <span className="absolute top-4 left-4">
          <VerifiedBadge />
        </span>
      )}
      <span className="flex items-end justify-between gap-3 p-5">
        <span className="flex min-w-0 flex-col gap-1">
          <span className="font-display text-[21px] leading-tight font-extrabold text-balance">{hotel.name}</span>
          <span className="flex items-center gap-1.5 text-[14px] text-white/85">
            {hotel.reviews_count > 0 && (
              <span className="flex items-center gap-1 font-bold text-sun">
                <StarIcon size={14} fill="currentColor" /> {rating(hotel.rating_avg)}
              </span>
            )}
            {hotel.district ?? hotel.city?.name}
          </span>
        </span>
        <span className="shrink-0 rounded-[18px] bg-white px-3 py-2 text-right text-ink">
          <span className="block font-display text-[17px] leading-none font-extrabold">{hotel.price_from ? `${money(hotel.price_from)} F` : "Prix à venir"}</span>
          {hotel.price_from ? <span className="text-[12px] text-muted">la nuit, dès</span> : null}
        </span>
      </span>
    </CardLink>
  );
}
