import { connection } from "next/server";
import { catalog, photoUrl } from "@/lib/api";
import { money } from "@/lib/format";
import { beninClock, openingOf } from "@/lib/hours";
import { T } from "@/lib/lang";
import { KIND_TEXT } from "@/lib/texts";
import type { Partner } from "@/lib/types";
import { walkMinutes } from "@/lib/walk";
import { BedIcon, ForkIcon, WalkIcon } from "./icons";
import { CardLink, SharedPhoto } from "./motion/SharedPhoto";
import { OpenStatus } from "./OpenStatus";
import { ScrollToMe } from "./ScrollToMe";
import { PhotoSlot } from "./ui";

/** Au-delà, ce n'est plus « à pied ». */
const MAX_MINUTES = 40;

/**
 * Le fil entre le lit et le repas : depuis un hôtel, où manger à pied ; depuis un restaurant, où
 * dormir à côté. Les adresses sont rangées le long du fil, de la plus proche à la plus lointaine.
 * Rien ne s'affiche si la ville n'a pas encore d'adresse assez proche.
 */
export async function Nearby({ from }: { from: Partner }) {
  await connection();
  if (!from.city) return null;
  const eating = from.type === "hotel";
  const all = (await (eating ? catalog.eateries(from.city.slug) : catalog.hotels(from.city.slug))) ?? [];
  const near = all
    .map((place) => ({ place, minutes: walkMinutes(from, place) }))
    .filter((n): n is { place: Partner; minutes: number } => n.minutes !== null && n.minutes <= MAX_MINUTES)
    .sort((a, b) => a.minutes - b.minutes)
    .slice(0, 6);
  if (!near.length) return null;
  const now = beninClock();
  const Start = eating ? BedIcon : ForkIcon;

  return (
    <section id="a-cote" aria-labelledby="a-cote-titre" className="scroll-mt-20 pt-12 lg:scroll-mt-28 lg:pt-4">
      <ScrollToMe />
      <div className="reveal flex flex-col gap-1 px-5 [--lift:14px] lg:px-0">
        <h2 id="a-cote-titre" className="font-display text-[26px] text-balance lg:text-4xl">
          {eating ? <T fr="Et pour manger, à pied" en="Where to eat, on foot" /> : <T fr="Et pour dormir, à pied" en="Where to sleep, on foot" />}
        </h2>
        <p className="text-[15px] text-muted lg:text-lg">
          <T fr={`Temps de marche estimé depuis ${eating ? "l'hôtel" : "cette adresse"}.`} en={`Estimated walking time from ${eating ? "the hotel" : "here"}.`} />
        </p>
      </div>

      <div className="nav-hidden-scrollbar flex snap-x snap-mandatory scroll-px-5 overflow-x-auto pt-5 pb-3 pl-5 lg:scroll-px-0 lg:pl-0">
        {/* Départ du fil : l'adresse où l'on est */}
        <span aria-hidden className="relative z-10 -mr-6 flex size-12 shrink-0 snap-start items-center justify-center rounded-full bg-forest text-clay-light shadow-card">
          <Start size={22} />
        </span>
        <ul className="flex lg:min-w-0 lg:flex-1">
          {near.map(({ place, minutes }, i) => {
            const photo = place.photos?.[0] && photoUrl(place.photos[0].path);
            return (
              <li key={place.id} className={`flex w-[218px] shrink-0 flex-col lg:w-1/4 lg:nth-[n+5]:hidden ${i ? "snap-start" : ""}`}>
                <span className="relative flex h-12 items-center justify-center">
                  <span aria-hidden className={`hop absolute left-0 h-[7px] origin-left bg-clay ${i === near.length - 1 ? "right-1/2" : i === 3 ? "-right-px lg:right-1/2" : "-right-px"}`} />
                  <span className="relative flex items-center gap-1 rounded-full bg-sun px-3 py-1.5 text-[14px] font-extrabold text-night shadow-card">
                    <WalkIcon size={16} /> {minutes} min
                  </span>
                </span>
                <CardLink slug={place.slug} photo={photo} href={`/${eating ? "restaurants" : "hotels"}/${place.slug}`} className="press group mr-3 flex flex-1 flex-col gap-3 rounded-[28px] bg-white p-2 pb-4 text-ink shadow-card hover:text-ink">
                  <SharedPhoto slug={place.slug}>
                    <PhotoSlot src={photo} alt={place.name} label="Photo" empty={eating ? "food" : "bed"} className="aspect-[16/11] w-full rounded-[22px]" />
                  </SharedPhoto>
                  <span className="flex flex-col gap-0.5 px-2">
                    <span className="line-clamp-2 font-display text-[17px] leading-tight font-extrabold text-balance">{place.name}</span>
                    <span className="text-[14px] text-muted">
                      {eating ? (
                        <T fr={KIND_TEXT[place.type][0]} en={KIND_TEXT[place.type][1]} />
                      ) : (
                        !!place.price_from && <T fr={`Dès ${money(place.price_from)} F la nuit`} en={`From ${money(place.price_from)} F a night`} />
                      )}
                    </span>
                    {eating && <OpenStatus place={openingOf(place)} now={now} className="pt-0.5 text-[14px]" />}
                  </span>
                </CardLink>
              </li>
            );
          })}
        </ul>
        <span aria-hidden className="w-2 shrink-0" />
      </div>
    </section>
  );
}
