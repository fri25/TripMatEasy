import Link from "next/link";
import { photoUrl } from "@/lib/api";
import { money } from "@/lib/format";
import type { Partner } from "@/lib/types";
import { BagIcon, PinIcon } from "./icons";
import { ScoreBadge } from "./ScoreBadge";
import { PhotoSlot } from "./ui";

/** Horaires du jour, au format « 11:00–15:00, 18:00–23:00 ». */
export function hoursToday(hours: Partner["opening_hours"]): string | null {
  const slots = hours && Object.values(hours)[0];
  return slots?.length ? slots.map(([a, b]) => `${a}–${b}`).join(", ") : null;
}

export const eateryKind = (p: Pick<Partner, "type">) => (p.type === "maquis" ? "Maquis" : p.type === "stand" ? "Stand" : "Restaurant");

/** Résultat restaurant / maquis, même disposition que les hôtels (photo, infos, note, bouton). */
export function EateryResult({ place }: { place: Partner }) {
  const photo = place.photos?.[0];
  const where = [place.district, place.city?.name].filter(Boolean).join(", ");
  const hours = hoursToday(place.opening_hours);

  return (
    <Link
      href={`/restaurants/${place.slug}`}
      className="group flex gap-3 rounded-2xl border border-line bg-white p-2.5 text-ink transition-shadow hover:text-ink lg:gap-4 lg:p-4 lg:hover:shadow-float"
    >
      <PhotoSlot src={photo && photoUrl(photo.path)} alt={place.name} label="Photo" className="min-h-[130px] w-[112px] shrink-0 self-stretch rounded-xl text-[13px] lg:min-h-[180px] lg:w-60 lg:text-[13px]" />

      <div className="flex min-w-0 flex-1 flex-col gap-1.5 lg:gap-2">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <span className="self-start rounded-md bg-sand px-2 py-0.5 text-[13px] font-semibold text-clay-dark">{eateryKind(place)}</span>
            <h2 className="font-display text-[16px] leading-snug font-bold text-lagoon group-hover:underline lg:text-xl">{place.name}</h2>
            {where && (
              <span className="flex items-center gap-1 text-[13px] text-lagoon underline lg:text-[13px]">
                <PinIcon className="size-3.5 shrink-0" />
                <span className="truncate">{where}</span>
              </span>
            )}
          </div>
          <span className="hidden shrink-0 lg:block">
            <ScoreBadge partner={place} />
          </span>
        </div>

        <span className="lg:hidden">
          <ScoreBadge partner={place} size="sm" align="left" />
        </span>

        <ul className="flex flex-col gap-0.5 text-[13px]">
          {hours && <li className="text-muted">Horaires : {hours}</li>}
          {place.delivers_to_hotel && (
            <li className="flex items-center gap-1 font-semibold text-forest">
              <BagIcon className="size-3.5" /> Livraison à votre hôtel{place.delivery_fee > 0 ? ` · ${money(place.delivery_fee)} FCFA` : " offerte"}
            </li>
          )}
        </ul>

        <div className="mt-auto flex items-end justify-between gap-3">
          {place.verified_at ? <span className="rounded-md bg-mint px-2 py-0.5 text-[13px] font-semibold text-forest">✓ Vérifié sur place</span> : <span />}
          <span className="hidden h-10 items-center rounded-lg bg-lagoon px-4 text-sm font-semibold text-white group-hover:bg-lagoon-dark lg:flex">Voir le menu ›</span>
        </div>
      </div>
    </Link>
  );
}
