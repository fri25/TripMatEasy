import Link from "next/link";
import { connection } from "next/server";
import { Raffia } from "@/app/vodun-days/Band";
import { beninToday, FESTIVAL_START, festivalSeason } from "@/lib/festival";
import { ArrowIcon } from "./icons";
import { FORWARD } from "./motion/Screen";

/**
 * Bandeau d'accueil vers la page Vodun Days, sous un rideau de raffia. Disparaît de lui-même
 * après la fin du festival (date du jour à chaque requête, heure du Bénin).
 */
export async function VodunBanner() {
  await connection();
  const today = beninToday();
  if (!festivalSeason(today)) return null;
  const days = Math.round((Date.parse(FESTIVAL_START) - Date.parse(today)) / 86_400_000);

  return (
    <div className="reveal mx-4 mt-10 lg:mx-auto lg:mt-20 lg:w-full lg:max-w-6xl lg:px-8">
      <Link
        href="/vodun-days"
        transitionTypes={FORWARD}
        className="press group relative isolate flex min-h-[400px] flex-col justify-end overflow-hidden rounded-[36px] text-cream shadow-lift hover:text-cream lg:min-h-[440px] lg:rounded-[48px]"
      >
        <span className="drift absolute inset-0 -z-20 overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element -- image locale compressée (crédits : /credits-photos) */}
          <img src="/images/vodun-banniere.webp" alt="" loading="lazy" decoding="async" className="size-full object-cover" />
        </span>
        <span aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgb(15_44_34/0)_25%,rgb(15_44_34/0.86)_68%,rgb(15_44_34/0.97)_100%)]" />
        <Raffia className="absolute! inset-x-0 top-0" />

        <span className="flex items-end justify-between gap-4 p-6 lg:p-10">
          <span className="flex max-w-xl flex-col gap-2">
            <span className="w-fit rounded-full bg-sun px-3.5 py-1 text-sm font-extrabold text-night">
              {days > 0 ? `Dans ${days} jour${days > 1 ? "s" : ""}` : "C'est maintenant"} · Ouidah
            </span>
            <span className="font-poster text-2xl leading-[0.98] sm:text-display">Vodun Days</span>
            <span className="text-base leading-relaxed text-white">Du 2 au 9 janvier : où manger à quelques pas du festival, et où dormir si besoin.</span>
          </span>
          <span aria-hidden className="flex size-14 shrink-0 items-center justify-center rounded-full bg-clay text-white transition-transform duration-500 ease-spring group-hover:translate-x-1.5 lg:size-16">
            <ArrowIcon size={24} />
          </span>
        </span>
      </Link>
    </div>
  );
}
