import Link from "next/link";
import { photoUrl } from "@/lib/api";
import { money } from "@/lib/format";
import type { Partner } from "@/lib/types";
import { amenityIcon, PinIcon, UserIcon } from "./icons";
import { ScoreBadge } from "./ScoreBadge";
import { PhotoSlot } from "./ui";

/**
 * Résultat de recherche d'hôtel, disposé comme sur les sites de réservation :
 * photo à gauche, nom, quartier et équipements au milieu, note en haut à droite,
 * prix et bouton en bas à droite. Sur téléphone : photo étroite à gauche, infos à droite.
 */
export function HotelResult({ hotel, href, nights = 0 }: { hotel: Partner; href: string; nights?: number }) {
  const photo = hotel.photos?.[0];
  const rooms = (hotel.room_types ?? []).filter((r) => r.available_rooms === undefined || r.available_rooms > 0);
  const cheapest = rooms.reduce<(typeof rooms)[number] | undefined>((min, r) => (!min || r.price_per_night < min.price_per_night ? r : min), undefined);
  const price = cheapest?.price_per_night ?? hotel.price_from;
  const place = [hotel.district, hotel.city?.name].filter(Boolean).join(", ");
  const few = cheapest?.available_rooms !== undefined && cheapest.available_rooms <= 2;

  return (
    <Link
      href={href}
      className="group flex gap-3 rounded-2xl border border-line bg-white p-2.5 text-ink transition-shadow hover:text-ink lg:gap-4 lg:p-4 lg:hover:shadow-float"
    >
      <PhotoSlot
        src={photo && photoUrl(photo.path)}
        alt={hotel.name}
        label="Photo"
        className="min-h-[150px] w-[112px] shrink-0 self-stretch rounded-xl text-[10px] lg:min-h-[210px] lg:w-60 lg:text-xs"
      />

      <div className="flex min-w-0 flex-1 flex-col gap-1.5 lg:gap-2">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <h2 className="font-display text-[16px] leading-snug font-bold text-lagoon group-hover:underline lg:text-xl">{hotel.name}</h2>
            {place && (
              <span className="flex items-center gap-1 text-xs text-lagoon underline lg:text-[13px]">
                <PinIcon className="size-3.5 shrink-0" />
                <span className="truncate">{place}</span>
              </span>
            )}
          </div>
          <span className="hidden shrink-0 lg:block">
            <ScoreBadge partner={hotel} />
          </span>
        </div>

        <span className="lg:hidden">
          <ScoreBadge partner={hotel} size="sm" align="left" />
        </span>

        {hotel.verified_at && <span className="self-start rounded-md bg-mint px-2 py-0.5 text-[11px] font-semibold text-forest">✓ Vérifié sur place</span>}

        {!!hotel.amenities?.length && (
          <ul className="hidden flex-wrap gap-x-3 gap-y-1 text-xs text-forest lg:flex">
            {hotel.amenities.map((a) => {
              const Icon = amenityIcon[a.code];
              return (
                <li key={a.id} className="flex items-center gap-1">
                  {Icon && <Icon className="size-4" />}
                  {a.label}
                </li>
              );
            })}
          </ul>
        )}

        <div className="mt-auto flex flex-col gap-2 lg:flex-row lg:items-end lg:justify-between lg:gap-4">
          {cheapest && (
            <div className="hidden flex-col gap-0.5 border-l-2 border-line pl-3 text-[13px] lg:flex">
              <span className="font-semibold">{cheapest.name}</span>
              <span className="flex items-center gap-1 text-xs text-muted">
                <UserIcon className="size-3.5" /> {cheapest.capacity} pers. max
              </span>
              <span className="text-xs font-semibold text-forest">✓ Paiement Mobile Money · reçu officiel</span>
              {few && <span className="text-xs font-semibold text-flame">Plus que {cheapest.available_rooms} chambre{cheapest.available_rooms! > 1 ? "s" : ""} à ce prix</span>}
            </div>
          )}

          <div className="flex flex-col items-end gap-0.5 text-right lg:ml-auto">
            {few && <span className="text-[11px] font-semibold text-flame lg:hidden">Plus que {cheapest!.available_rooms}</span>}
            {price ? (
              <>
                <span className="text-[11px] text-muted">{nights ? `${nights} nuit${nights > 1 ? "s" : ""}` : "À partir de"}</span>
                <span className="font-display text-lg leading-none font-bold lg:text-2xl">{money(nights ? price * nights : price)} FCFA</span>
                {!nights && <span className="text-[11px] text-muted">par nuit</span>}
              </>
            ) : (
              <span className="text-xs text-muted">Tarifs bientôt en ligne</span>
            )}
            <span className="mt-2 hidden h-10 items-center rounded-lg bg-lagoon px-4 text-sm font-semibold text-white group-hover:bg-lagoon-dark lg:flex">
              Voir les disponibilités ›
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}
