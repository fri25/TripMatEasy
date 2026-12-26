import { photoUrl } from "@/lib/api";
import { money } from "@/lib/format";
import type { Partner } from "@/lib/types";
import { amenityIcon, ArrowIcon, PinIcon, UserIcon } from "./icons";
import { CardLink, SharedPhoto } from "./motion/SharedPhoto";
import { ScoreBadge } from "./ScoreBadge";
import { PhotoSlot, VerifiedBadge } from "./ui";

/**
 * Résultat de recherche d'hôtel. Téléphone : grande photo, puis nom, note et prix.
 * PC : photo à gauche, chambre la moins chère et prix à droite. La photo suit jusqu'à la fiche.
 */
export function HotelResult({ hotel, href, nights = 0 }: { hotel: Partner; href: string; nights?: number }) {
  const photo = hotel.photos?.[0] && photoUrl(hotel.photos[0].path);
  const rooms = (hotel.room_types ?? []).filter((r) => r.available_rooms === undefined || r.available_rooms > 0);
  const cheapest = rooms.reduce<(typeof rooms)[number] | undefined>((min, r) => (!min || r.price_per_night < min.price_per_night ? r : min), undefined);
  const price = cheapest?.price_per_night ?? hotel.price_from;
  const place = [hotel.district, hotel.city?.name].filter(Boolean).join(", ");
  const few = cheapest?.available_rooms !== undefined && cheapest.available_rooms <= 2;

  return (
    <div className="reveal">
      <CardLink
        slug={hotel.slug}
        photo={photo}
        href={href}
        className="press group flex flex-col rounded-[32px] bg-white p-2.5 text-ink shadow-card transition-shadow hover:text-ink lg:flex-row lg:gap-6 lg:p-3 lg:hover:shadow-lift"
      >
        <div className="relative lg:w-[300px] lg:shrink-0">
          <SharedPhoto slug={hotel.slug}>
            <PhotoSlot src={photo} alt={hotel.name} label="Photo de l'hôtel" empty="bed" className="aspect-[16/11] w-full rounded-[24px] lg:aspect-auto lg:h-full lg:min-h-[240px]" />
          </SharedPhoto>
          {hotel.verified_at && (
            <span className="absolute top-3 left-3">
              <VerifiedBadge />
            </span>
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-3 px-2.5 pt-4 pb-2.5 lg:py-3 lg:pr-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-col gap-1">
              <h2 className="font-display text-[21px] leading-tight font-extrabold text-balance lg:text-[26px]">{hotel.name}</h2>
              {place && (
                <span className="flex items-center gap-1.5 text-[14px] text-muted">
                  <PinIcon size={15} className="shrink-0 text-clay" />
                  <span className="truncate">{place}</span>
                </span>
              )}
            </div>
            <ScoreBadge partner={hotel} />
          </div>

          {!!hotel.amenities?.length && (
            <ul className="hidden flex-wrap gap-2 text-[13px] lg:flex">
              {hotel.amenities.map((a) => {
                const Icon = amenityIcon[a.code];
                return (
                  <li key={a.id} className="flex items-center gap-1.5 rounded-full bg-sand px-3 py-1.5">
                    {Icon && <Icon size={15} className="text-forest" />}
                    {a.label}
                  </li>
                );
              })}
            </ul>
          )}

          <div className="mt-auto flex items-end justify-between gap-4 border-t border-line pt-3">
            <div className="flex min-w-0 flex-col gap-0.5 text-[14px]">
              {cheapest && (
                <>
                  <span className="truncate font-bold">{cheapest.name}</span>
                  <span className="flex items-center gap-1.5 text-muted">
                    <UserIcon size={14} /> {cheapest.capacity} pers. max
                  </span>
                </>
              )}
              {few && (
                <span className="font-bold text-flame">
                  Plus que {cheapest!.available_rooms} chambre{cheapest!.available_rooms! > 1 ? "s" : ""}
                </span>
              )}
            </div>
            {price ? (
              <span className="flex shrink-0 items-center gap-3 text-right">
                <span className="flex flex-col">
                  <span className="font-display text-[22px] leading-none font-black whitespace-nowrap lg:text-[28px]">{money(nights ? price * nights : price)} F</span>
                  <span className="pt-1 text-[13px] text-muted">{nights ? `pour ${nights} nuit${nights > 1 ? "s" : ""}` : "la nuit, dès"}</span>
                </span>
                <Go />
              </span>
            ) : (
              <span className="text-[14px] text-muted">Tarifs bientôt en ligne</span>
            )}
          </div>
        </div>
      </CardLink>
    </div>
  );
}

/** Pastille « ouvrir » des cartes : la flèche avance au survol. */
export function Go() {
  return (
    <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-full bg-clay text-white transition-transform duration-500 ease-spring group-hover:translate-x-1 lg:size-14">
      <ArrowIcon size={22} />
    </span>
  );
}
