import { rating, scoreLabel } from "@/lib/format";
import type { Partner } from "@/lib/types";

/**
 * Note des agents dans un carré foncé, avec l'appréciation et le nombre d'avis à côté
 * (disposition des sites de réservation). Sans avis : « Nouveau ».
 */
export function ScoreBadge({ partner, size = "md", align = "right" }: { partner: Pick<Partner, "rating_avg" | "reviews_count">; size?: "sm" | "md"; align?: "left" | "right" }) {
  if (!partner.reviews_count) {
    return <span className="self-start rounded-md bg-mint px-2 py-1 text-[11px] font-semibold text-forest">Nouveau</span>;
  }
  const box = size === "sm" ? "size-8 text-[13px]" : "size-10 text-base";
  return (
    <span className={`flex items-center gap-2 ${align === "right" ? "flex-row" : "flex-row-reverse justify-end"}`}>
      <span className={`flex flex-col leading-tight ${align === "right" ? "items-end text-right" : "items-start"}`}>
        <span className={`font-semibold ${size === "sm" ? "text-[13px]" : "text-[15px]"}`}>{scoreLabel(partner.rating_avg)}</span>
        <span className="text-[11px] text-muted">{partner.reviews_count} avis</span>
      </span>
      <span
        aria-label={`Note ${rating(partner.rating_avg)} sur 5`}
        className={`flex shrink-0 items-center justify-center rounded-[8px_8px_8px_0] bg-forest font-display font-bold text-white ${box}`}
      >
        {rating(partner.rating_avg)}
      </span>
    </span>
  );
}
