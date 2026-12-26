import { rating, scoreLabel } from "@/lib/format";
import type { Partner } from "@/lib/types";
import { StarIcon } from "./icons";

/** Note des clients dans une pastille, avec l'appréciation et le nombre d'avis. Sans avis : « Nouveau ». */
export function ScoreBadge({ partner, size = "md", align = "right", endOnPc = false }: { partner: Pick<Partner, "rating_avg" | "reviews_count">; size?: "sm" | "md"; align?: "left" | "right"; endOnPc?: boolean }) {
  if (!partner.reviews_count) {
    return <span className="shrink-0 self-start rounded-full bg-mint px-3 py-1.5 text-[13px] font-bold text-forest">Nouveau</span>;
  }
  return (
    <span className={`flex shrink-0 flex-col gap-1 ${align === "right" ? "items-end text-right" : `items-start ${endOnPc ? "lg:items-end" : ""}`}`}>
      <span aria-label={`Note ${rating(partner.rating_avg)} sur 5`} className={`flex items-center gap-1 rounded-full bg-forest font-display font-extrabold text-white ${size === "sm" ? "px-2.5 py-1 text-[14px]" : "px-3 py-1.5 text-[16px]"}`}>
        <StarIcon size={size === "sm" ? 13 : 15} fill="currentColor" className="text-sun" />
        {rating(partner.rating_avg)}
      </span>
      <span className="text-[12px] leading-tight whitespace-nowrap text-muted">
        {scoreLabel(partner.rating_avg)} · {partner.reviews_count} avis
      </span>
    </span>
  );
}
