import Link from "next/link";
import { photoUrl } from "@/lib/api";
import { money, rating } from "@/lib/format";
import type { Partner } from "@/lib/types";
import { PhotoSlot, VerifiedBadge } from "./ui";

function Rating({ partner }: { partner: Partner }) {
  if (!partner.reviews_count) return <span className="text-xs text-muted">Nouveau</span>;
  return (
    <span className="text-xs font-semibold text-amber">
      ★ {rating(partner.rating_avg)} · {partner.reviews_count} avis d&apos;agents
    </span>
  );
}

function Price({ amount }: { amount?: number }) {
  return (
    <span className="flex shrink-0 flex-col items-end">
      <span className="font-display text-[15px] font-bold">{amount ? money(amount) : "—"}</span>
      <span className="text-[11px] text-muted">FCFA / nuit</span>
    </span>
  );
}

/** Grande carte (premier résultat) ou ligne compacte, comme sur l'écran d'accueil. */
export function HotelCard({ hotel, href, featured = false }: { hotel: Partner; href: string; featured?: boolean }) {
  const photo = hotel.photos?.[0];

  if (featured) {
    return (
      <Link href={href} className="flex flex-col overflow-hidden rounded-[18px] bg-white text-ink transition-shadow lg:hover:shadow-float">
        <PhotoSlot src={photo && photoUrl(photo.path)} alt={hotel.name} label="Photo de l'hôtel" className="h-32 w-full lg:h-44">
          {hotel.verified_at && (
            <span className="absolute top-2.5 left-2.5">
              <VerifiedBadge />
            </span>
          )}
        </PhotoSlot>
        <div className="flex items-end justify-between gap-2.5 px-3.5 py-3">
          <div className="flex min-w-0 flex-col gap-[3px]">
            <span className="text-[15px] font-semibold">{hotel.name}</span>
            {!!hotel.amenities?.length && <span className="text-xs text-muted">{hotel.amenities.map((a) => a.label).join(" · ")}</span>}
            <Rating partner={hotel} />
          </div>
          <Price amount={hotel.price_from} />
        </div>
      </Link>
    );
  }

  return (
    <Link href={href} className="flex items-center gap-3 rounded-[18px] bg-white p-2.5 text-ink lg:flex-col lg:items-stretch lg:gap-0 lg:overflow-hidden lg:p-0">
      <PhotoSlot src={photo && photoUrl(photo.path)} alt={hotel.name} label="Photo" className="size-16 shrink-0 rounded-xl text-[10px] lg:h-44 lg:w-full lg:rounded-none lg:text-xs" />
      <div className="flex min-w-0 flex-1 items-center gap-3 lg:items-end lg:justify-between lg:px-3.5 lg:py-3">
        <div className="flex min-w-0 flex-1 flex-col gap-[3px]">
          <span className="text-[15px] font-semibold">{hotel.name}</span>
          {!!hotel.amenities?.length && <span className="hidden text-xs text-muted lg:block">{hotel.amenities.map((a) => a.label).join(" · ")}</span>}
          <Rating partner={hotel} />
        </div>
        <span className="pr-1 lg:pr-0">
          <Price amount={hotel.price_from} />
        </span>
      </div>
    </Link>
  );
}
