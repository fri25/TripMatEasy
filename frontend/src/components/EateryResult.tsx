import { photoUrl } from "@/lib/api";
import { money } from "@/lib/format";
import { openingOf, openState, type Clock } from "@/lib/hours";
import type { Partner } from "@/lib/types";
import { Go } from "./HotelResult";
import { BagIcon, PinIcon } from "./icons";
import { CardLink, SharedPhoto } from "./motion/SharedPhoto";
import { OpenStatus } from "./OpenStatus";
import { ScoreBadge } from "./ScoreBadge";
import { PhotoSlot, VerifiedBadge } from "./ui";

/** Horaires du jour, au format « 11:00–15:00, 18:00–23:00 ». */
export function hoursToday(hours: Partner["opening_hours"]): string | null {
  const slots = hours && Object.values(hours)[0];
  return slots?.length ? slots.map(([a, b]) => `${a}–${b}`).join(", ") : null;
}

export const eateryKind = (p: Pick<Partner, "type">) => (p.type === "maquis" ? "Maquis" : p.type === "stand" ? "Stand" : "Restaurant");

/** Résultat restaurant / maquis / stand, même disposition que les hôtels. */
export function EateryResult({ place, now }: { place: Partner; now: Clock }) {
  const photo = place.photos?.[0] && photoUrl(place.photos[0].path);
  const where = [place.district, place.city?.name].filter(Boolean).join(", ");
  const known = openState(place, now) !== null;

  return (
    <div className="reveal">
      <CardLink
        slug={place.slug}
        photo={photo}
        href={`/restaurants/${place.slug}`}
        className="press group flex flex-col rounded-[32px] bg-white p-2.5 text-ink shadow-card transition-shadow hover:text-ink lg:flex-row lg:gap-6 lg:p-3 lg:hover:shadow-lift"
      >
        <div className="relative lg:w-[300px] lg:shrink-0">
          <SharedPhoto slug={place.slug}>
            <PhotoSlot src={photo} alt={place.name} label="Photo" className="aspect-[16/10] w-full rounded-[24px] lg:aspect-auto lg:h-full lg:min-h-[210px]" />
          </SharedPhoto>
          <span className="absolute top-3 left-3 flex flex-wrap gap-1.5">
            <span className="rounded-full bg-clay px-3 py-1 text-[12px] font-bold text-white">{eateryKind(place)}</span>
            {place.verified_at && <VerifiedBadge />}
          </span>
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-3 px-2.5 pt-4 pb-2.5 lg:py-3 lg:pr-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-col gap-1">
              <h2 className="font-display text-[21px] leading-tight font-extrabold text-balance lg:text-[26px]">{place.name}</h2>
              {where && (
                <span className="flex items-center gap-1.5 text-[14px] text-muted">
                  <PinIcon size={15} className="shrink-0 text-clay" />
                  <span className="truncate">{where}</span>
                </span>
              )}
            </div>
            <ScoreBadge partner={place} />
          </div>

          <div className="mt-auto flex items-end justify-between gap-4 border-t border-line pt-3">
            <ul className="flex min-w-0 flex-col gap-1 self-center text-[14px]">
              {known && (
                <li>
                  <OpenStatus place={openingOf(place)} now={now} />
                </li>
              )}
              {place.delivers_to_hotel && (
                <li className="flex items-center gap-1.5 font-bold text-forest">
                  <BagIcon size={15} className="shrink-0" /> Livré à votre hôtel{place.delivery_fee > 0 ? ` · ${money(place.delivery_fee)} F` : ", offert"}
                </li>
              )}
              {!known && !place.delivers_to_hotel && <li className="text-muted">À emporter ou sur place</li>}
            </ul>
            <Go />
          </div>
        </div>
      </CardLink>
    </div>
  );
}
