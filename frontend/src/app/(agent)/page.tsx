import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { BottomNav } from "@/components/BottomNav";
import { eateryKind } from "@/components/EateryResult";
import { HotelCard } from "@/components/HotelCard";
import { BedIcon, BookingsIcon, ForkIcon, PinIcon, UserIcon } from "@/components/icons";
import { Logo, LoopMotif } from "@/components/Logo";
import { ScoreBadge } from "@/components/ScoreBadge";
import { CardSkeleton, EmptyState, PhotoSlot, SectionTitle } from "@/components/ui";
import { VodunBanner } from "@/components/VodunBanner";
import { catalog, cityName, photoUrl } from "@/lib/api";
import { defaultCity, FESTIVAL_CITY } from "@/lib/festival";
import type { Partner } from "@/lib/types";
import { SearchCard } from "./SearchCard";

/** Accueil Tripizi : photo d'ambiance, recherche, raccourcis, repas et hôtels mis en avant. */
export default function HomePage({ searchParams }: PageProps<"/">) {
  return (
    <>
      <header className="relative isolate flex min-h-[340px] flex-col gap-5 overflow-hidden px-5 pt-5 pb-20 text-white lg:min-h-[520px] lg:justify-center lg:px-page lg:pt-10 lg:pb-32">
        {/* Photo d'ambiance (Wikimedia Commons, crédits sur /credits-photos) sous un voile vert Tripizi */}
        {/* eslint-disable-next-line @next/next/no-img-element -- image locale déjà compressée */}
        <img src="/images/marche-kpahou.jpg" alt="" fetchPriority="high" className="absolute inset-0 -z-20 size-full object-cover" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgb(11_36_25/0.55)_0%,rgb(18_54_42/0.82)_55%,rgb(18_54_42/0.96)_100%)]" />

        <div className="flex items-center justify-between lg:hidden">
          <Logo tone="light" className="h-9 w-auto" />
          <Link href="/reservations" aria-label="Mon compte" className="flex size-11 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur">
            <UserIcon />
          </Link>
        </div>

        <div className="mt-auto flex max-w-2xl flex-col gap-3 lg:mt-0">
          <span className="inline-flex w-fit items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-[13px] font-semibold backdrop-blur">
            <span className="size-2 rounded-full bg-clay-light" /> Bénin · Mobile Money · reçu immédiat
          </span>
          <h1 className="font-display text-[34px] leading-[1.05] font-extrabold lg:text-6xl">
            Bien manger, bien dormir,
            <br />
            <span className="text-clay-light">où que vous soyez.</span>
          </h1>
          <p className="text-[15px] text-white/85 lg:text-lg">
            Maquis, vendeurs de repas, restaurants et hôtels vérifiés près de vous. Commandez, payez par Mobile Money ou sur place.
          </p>
          <Link href="/vodun-days" className="mt-1 inline-flex h-12 w-fit items-center gap-2 rounded-full bg-clay px-5 text-[15px] font-bold text-white shadow-float hover:bg-clay-dark hover:text-white">
            <PinIcon size={18} /> Manger autour de moi
          </Link>
        </div>
        <LoopMotif className="absolute inset-x-0 bottom-6" />
      </header>

      <Suspense fallback={<SearchCard city={FESTIVAL_CITY} />}>
        <HomeSearch searchParams={searchParams} />
      </Suspense>

      {/* Pendant la saison des Vodun Days, le festival passe avant le reste */}
      <Suspense fallback={null}>
        <VodunBanner />
      </Suspense>

      <Suspense
        fallback={
          <>
            <QuickLinks city={FESTIVAL_CITY} />
            <CardSkeleton />
          </>
        }
      >
        <CityContent searchParams={searchParams} />
      </Suspense>

      <footer className="mt-10 flex flex-col items-center gap-2 px-5 pb-6 text-center text-xs text-muted lg:mt-16">
        <Logo className="h-7 w-auto opacity-80" />
        <span>Paiement Mobile Money sécurisé · Reçus automatiques · Vendeurs vérifiés sur place</span>
        <Link href="/credits-photos" className="underline underline-offset-2">Crédits photos</Link>
      </footer>
      <BottomNav />
    </>
  );
}

const cityOf = (q: Record<string, string | string[] | undefined>) => (typeof q.city === "string" ? q.city : undefined);

async function HomeSearch({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const [q, cities] = await Promise.all([searchParams, catalog.cities()]);
  await connection(); // ville par défaut selon la date : calculée à la requête, jamais au pré-rendu
  const city = cityOf(q);
  return <SearchCard city={city ?? defaultCity()} fromUrl={!!city} cities={cities} />;
}

/** Raccourcis, repas et hôtels mis en avant pour la ville choisie dans la recherche. */
async function CityContent({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const q = await searchParams;
  await connection();
  const city = cityOf(q) ?? defaultCity();
  const [name, hotels, eateries] = await Promise.all([cityName(city), catalog.hotels(city), catalog.eateries(city)]);

  return (
    <>
      <QuickLinks city={city} />

      {!!eateries?.length && (
        <>
          <SectionTitle
            action={
              <Link href={`/restaurants?city=${city}`} className="text-[13px] font-bold text-clay">
                Voir tout
              </Link>
            }
          >
            Où manger à {name}
          </SectionTitle>
          <div className="flex snap-x gap-3 overflow-x-auto px-4 pb-1 lg:mx-auto lg:grid lg:w-full lg:max-w-6xl lg:grid-cols-4 lg:gap-5 lg:overflow-visible lg:px-8">
            {eateries.slice(0, 8).map((p) => (
              <EateryCard key={p.id} place={p} />
            ))}
          </div>
        </>
      )}

      <SectionTitle
        action={
          <Link href={`/hotels?city=${city}`} className="text-[13px] font-bold text-clay">
            Voir tout
          </Link>
        }
      >
        Où dormir à {name}
      </SectionTitle>
      {!hotels?.length ? (
        <EmptyState>Les hôtels partenaires seront bientôt en ligne.</EmptyState>
      ) : (
        <div className="flex flex-col gap-2.5 px-4 lg:mx-auto lg:grid lg:w-full lg:max-w-6xl lg:grid-cols-3 lg:gap-5 lg:px-8">
          {hotels.slice(0, 3).map((hotel, i) => (
            <HotelCard key={hotel.id} hotel={hotel} href={`/hotels/${hotel.slug}`} featured={i === 0} />
          ))}
        </div>
      )}
    </>
  );
}

/** Carte repas : grande photo, nom, type et quartier. Défile horizontalement sur mobile. */
function EateryCard({ place }: { place: Partner }) {
  const photo = place.photos?.[0];
  return (
    <Link href={`/restaurants/${place.slug}`} className="group flex w-[62%] shrink-0 snap-start flex-col overflow-hidden rounded-[var(--radius-card)] bg-white text-ink shadow-[var(--shadow-card)] lg:w-auto">
      <PhotoSlot src={photo && photoUrl(photo.path)} alt={place.name} label="Photo" className="aspect-[4/3] w-full transition-transform group-hover:scale-[1.02]" />
      <span className="flex flex-col gap-0.5 p-3">
        <span className="truncate font-display text-[15px] font-extrabold">{place.name}</span>
        <span className="truncate text-xs text-muted">
          {eateryKind(place)}
          {place.district && ` · ${place.district}`}
        </span>
        <ScoreBadge partner={place} size="sm" align="left" />
      </span>
    </Link>
  );
}

function QuickLinks({ city }: { city: string }) {
  return (
    <nav className="grid grid-cols-4 gap-2 px-4 pt-5 lg:mx-auto lg:w-full lg:max-w-4xl lg:gap-4 lg:px-0 lg:pt-8">
      <QuickLink href="/vodun-days" active Icon={PinIcon} label="Autour de moi" />
      <QuickLink href={`/restaurants?city=${city}`} Icon={ForkIcon} label="Restos" />
      <QuickLink href={`/hotels?city=${city}`} Icon={BedIcon} label="Hôtels" />
      <QuickLink href="/reservations" Icon={BookingsIcon} label="Mes commandes" />
    </nav>
  );
}

function QuickLink({ href, label, Icon, active = false }: { href: string; label: string; Icon: typeof BedIcon; active?: boolean }) {
  return (
    <Link
      href={href}
      className={`flex h-[72px] flex-col items-center justify-center gap-1.5 rounded-[20px] text-center text-[12px] leading-tight font-bold shadow-[var(--shadow-card)] lg:h-14 lg:flex-row lg:gap-2.5 lg:text-sm ${active ? "bg-forest text-white hover:text-white" : "bg-white text-ink"}`}
    >
      <Icon className={active ? "text-clay-light" : "text-clay"} />
      {label}
    </Link>
  );
}
