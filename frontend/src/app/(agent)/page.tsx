import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { BottomNav } from "@/components/BottomNav";
import { eateryKind } from "@/components/EateryResult";
import { HotelCard } from "@/components/HotelCard";
import { BedIcon, BookingsIcon, ForkIcon, PinIcon, StarIcon } from "@/components/icons";
import { Logo } from "@/components/Logo";
import { OpenStatus } from "@/components/OpenStatus";
import { FORWARD, Screen } from "@/components/motion/Screen";
import { CardLink, SharedPhoto } from "@/components/motion/SharedPhoto";
import { CardSkeleton, EmptyState, PhotoSlot, SectionTitle } from "@/components/ui";
import { VodunBanner } from "@/components/VodunBanner";
import { catalog, cityName, photoUrl } from "@/lib/api";
import { defaultCity, FESTIVAL_CITY } from "@/lib/festival";
import { rating } from "@/lib/format";
import { beninClock, momentAt, openingOf, openState, type Clock } from "@/lib/hours";
import type { Partner } from "@/lib/types";
import { Doors } from "./Doors";
import { HomeFacts, HomeScene, HomeStage, type HomeCity } from "./HomeStage";
import { HowItWorks } from "./HowItWorks";
import { MapJourney } from "./MapJourney";
import { SearchCard } from "./SearchCard";
import { Story } from "./Story";

/** Accueil Tripizi : la ville où l'on arrive, ce qui y est ouvert, puis l'histoire, les trois publics et la carte. */
export default function HomePage({ searchParams }: PageProps<"/">) {
  return (
    <Screen>
      <HomeStage
        scene={
          <Suspense fallback={null}>
            <Scene searchParams={searchParams} />
          </Suspense>
        }
        facts={
          <Suspense fallback={null}>
            <Facts searchParams={searchParams} />
          </Suspense>
        }
      >
        <Suspense fallback={<SearchCard city={FESTIVAL_CITY} />}>
          <HomeSearch searchParams={searchParams} />
        </Suspense>
      </HomeStage>

      <Suspense fallback={<QuickLinks city={FESTIVAL_CITY} />}>
        <CityLinks searchParams={searchParams} />
      </Suspense>

      {/* Pendant la saison des Vodun Days, le festival passe avant le reste */}
      <Suspense fallback={null}>
        <VodunBanner />
      </Suspense>

      <Suspense fallback={<CardSkeleton />}>
        <Eateries searchParams={searchParams} />
      </Suspense>

      <Story />

      <Suspense fallback={<CardSkeleton />}>
        <Hotels searchParams={searchParams} />
      </Suspense>

      <HowItWorks />
      <Doors />

      <Suspense fallback={null}>
        <MapJourney />
      </Suspense>

      <footer className="mt-16 flex flex-col items-center gap-4 px-6 pb-8 text-center text-[13px] text-muted lg:mt-28 lg:pb-14">
        <Logo className="reveal h-16 w-auto lg:h-24" />
        <span className="max-w-xs text-balance lg:max-w-none">Paiement Mobile Money sécurisé · Reçus automatiques · Vendeurs vérifiés sur place</span>
        <Link href="/credits-photos" className="flex h-11 items-center underline underline-offset-4">Crédits photos</Link>
      </footer>
      <BottomNav />
    </Screen>
  );
}

type Search = Pick<PageProps<"/">, "searchParams">;
const cityOf = (q: Record<string, string | string[] | undefined>) => (typeof q.city === "string" ? q.city : undefined);

/** Ville choisie dans la recherche ; à défaut, celle de la saison (calculée à la requête, jamais au pré-rendu). */
async function currentCity(searchParams: Search["searchParams"]) {
  const q = await searchParams;
  await connection();
  return cityOf(q) ?? defaultCity();
}

async function HomeSearch({ searchParams }: Search) {
  const [q, cities] = await Promise.all([searchParams, catalog.cities()]);
  await connection();
  const city = cityOf(q);
  return <SearchCard city={city ?? defaultCity()} fromUrl={!!city} cities={cities} />;
}

/** Ce que l'en-tête montre de la ville : l'heure là-bas, les adresses et leurs horaires, les hôtels. */
async function homeCity(searchParams: Search["searchParams"]): Promise<HomeCity> {
  const slug = await currentCity(searchParams);
  const [name, eateries, hotels] = await Promise.all([cityName(slug), catalog.eateries(slug), catalog.hotels(slug)]);
  const prices = (hotels ?? []).flatMap((h) => h.price_from ?? []);
  return {
    slug,
    name,
    now: beninClock(),
    eateries: (eateries ?? []).map(openingOf),
    hotels: { count: hotels?.length ?? 0, from: prices.length ? Math.min(...prices) : null },
  };
}

async function Scene({ searchParams }: Search) {
  const city = await homeCity(searchParams);
  // Nouvelle ville : nouveau paysage, qui se lève à son tour
  return <HomeScene key={city.slug} city={city} />;
}

async function Facts({ searchParams }: Search) {
  const city = await homeCity(searchParams);
  return <HomeFacts key={city.slug} city={city} />;
}

async function CityLinks({ searchParams }: Search) {
  return <QuickLinks city={await currentCity(searchParams)} />;
}

async function Eateries({ searchParams }: Search) {
  const city = await currentCity(searchParams);
  const [name, eateries] = await Promise.all([cityName(city), catalog.eateries(city)]);
  if (!eateries?.length) return null;
  const now = beninClock();
  // Ce qui est ouvert d'abord, puis les adresses sans horaires, puis ce qui est fermé
  const rank = (p: Partner) => ({ true: 0, undefined: 1, false: 2 })[String(openState(p, now)?.open) as "true"];
  const places = [...eateries].sort((a, b) => rank(a) - rank(b));

  return (
    <section>
      <SectionTitle href={`/restaurants?city=${city}`}>{rank(places[0]) === 0 ? momentAt(now) : "Où manger à"} {name}</SectionTitle>
      <ul className="nav-hidden-scrollbar flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-3 lg:mx-auto lg:grid lg:w-full lg:max-w-6xl lg:grid-cols-4 lg:gap-x-6 lg:gap-y-10 lg:overflow-visible lg:px-8">
        {places.slice(0, 8).map((p) => (
          <li key={p.id} className="focus-card w-[58%] max-w-[260px] shrink-0 snap-start lg:w-auto lg:max-w-none">
            <EateryCard place={p} now={now} />
          </li>
        ))}
      </ul>
    </section>
  );
}

async function Hotels({ searchParams }: Search) {
  const city = await currentCity(searchParams);
  const [name, hotels] = await Promise.all([cityName(city), catalog.hotels(city)]);

  return (
    <section>
      <SectionTitle href={`/hotels?city=${city}`}>Où dormir à {name}</SectionTitle>
      {!hotels?.length ? (
        <EmptyState>Les hôtels partenaires seront bientôt en ligne.</EmptyState>
      ) : (
        <ul className="nav-hidden-scrollbar flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-3 lg:mx-auto lg:grid lg:w-full lg:max-w-6xl lg:grid-cols-3 lg:gap-6 lg:overflow-visible lg:px-8">
          {hotels.slice(0, 6).map((hotel) => (
            <li key={hotel.id} className="focus-card w-[78%] max-w-[340px] shrink-0 snap-start lg:w-auto lg:max-w-none">
              <HotelCard hotel={hotel} href={`/hotels/${hotel.slug}`} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Carte repas : photo dans une arche (la porte de la maison du logo), nom, type et quartier. */
function EateryCard({ place, now }: { place: Partner; now: Clock }) {
  const photo = place.photos?.[0] && photoUrl(place.photos[0].path);
  return (
    <CardLink slug={place.slug} photo={photo} href={`/restaurants/${place.slug}`} className="press group flex flex-col gap-3 text-ink hover:text-ink">
      <SharedPhoto slug={place.slug}>
        <PhotoSlot src={photo} alt={place.name} label="Photo" className="arch aspect-[4/5] w-full shadow-card" />
      </SharedPhoto>
      <span className="flex flex-col gap-0.5 px-1 text-center">
        <span className="line-clamp-2 font-display text-[17px] leading-tight font-extrabold text-balance">{place.name}</span>
        <span className="flex items-center justify-center gap-1.5 text-[14px] text-muted">
          {place.reviews_count > 0 && (
            <span className="flex items-center gap-0.5 font-bold text-amber">
              <StarIcon size={13} fill="currentColor" /> {rating(place.rating_avg)}
            </span>
          )}
          <span className="truncate">
            {eateryKind(place)}
            {place.district && ` · ${place.district}`}
          </span>
        </span>
        <OpenStatus place={openingOf(place)} now={now} className="justify-center pt-0.5 text-[14px]" />
      </span>
    </CardLink>
  );
}

const LINKS = [
  { href: () => "/vodun-days", label: "Autour de moi", Icon: PinIcon, look: "bg-forest text-clay-light" },
  { href: (city: string) => `/restaurants?city=${city}`, label: "Restos", Icon: ForkIcon, look: "bg-clay text-white" },
  { href: (city: string) => `/hotels?city=${city}`, label: "Hôtels", Icon: BedIcon, look: "bg-sun text-night" },
  { href: () => "/reservations", label: "Mes commandes", Icon: BookingsIcon, look: "bg-white text-clay" },
];

/** Raccourcis : quatre portes, comme celle de la maison du logo. */
function QuickLinks({ city }: { city: string }) {
  return (
    <nav aria-label="Raccourcis" className="grid grid-cols-4 gap-2.5 px-5 pt-8 lg:mx-auto lg:w-full lg:max-w-3xl lg:gap-8 lg:px-0 lg:pt-14">
      {LINKS.map(({ href, label, Icon, look }, i) => (
        <Link
          key={label}
          href={href(city) as "/"}
          transitionTypes={FORWARD}
          className="press rise group flex flex-col items-center gap-2 text-center text-[13px] leading-tight font-bold text-ink hover:text-ink lg:text-base"
          style={{ "--i": i + 5 } as React.CSSProperties}
        >
          <span className={`arch flex aspect-[4/5] w-full max-w-[84px] items-end justify-center pb-[26%] shadow-card transition-transform duration-500 ease-spring group-hover:-translate-y-1.5 lg:max-w-[104px] ${look}`}>
            <Icon size={28} />
          </span>
          {label}
        </Link>
      ))}
    </nav>
  );
}
