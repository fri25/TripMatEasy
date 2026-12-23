import Link from "next/link";
import { Suspense } from "react";
import { BottomNav } from "@/components/BottomNav";
import { HotelCard } from "@/components/HotelCard";
import { BedIcon, ForkIcon, GroupIcon, LogoIcon, UserIcon } from "@/components/icons";
import { CardSkeleton, EmptyState, SectionTitle, Zigzag } from "@/components/ui";
import { catalog, cityName } from "@/lib/api";
import { VodunBanner } from "@/components/VodunBanner";
import { SearchCard } from "./SearchCard";

/** Écran 1 de la maquette : Accueil. */
export default function HomePage({ searchParams }: PageProps<"/">) {
  return (
    <>
      <header className="relative flex flex-col gap-4 bg-forest px-5 pt-6 pb-16 text-white lg:px-page lg:pt-16 lg:pb-28 lg:text-center">
        <div className="flex items-center justify-between lg:hidden">
          <div className="flex items-center gap-2.5">
            <span className="flex size-[34px] items-center justify-center rounded-[10px] bg-clay">
              <LogoIcon />
            </span>
            <span className="font-display text-lg font-bold">Mission&amp;Séjour</span>
          </div>
          <Link href="/reservations" aria-label="Mon compte" className="flex size-11 items-center justify-center rounded-full bg-white/12 text-white">
            <UserIcon />
          </Link>
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] text-mint-ink lg:text-base">Bonjour</span>
          <h1 className="font-display text-[25px] leading-tight font-semibold lg:text-5xl">Où êtes-vous en mission ?</h1>
          <p className="hidden text-base text-mint-ink lg:block">Hôtels, restaurants et maquis vérifiés dans l&apos;Atacora. Payez par Mobile Money, recevez votre reçu.</p>
        </div>
        <Zigzag className="absolute inset-x-0 bottom-[30px]" />
      </header>

      <Suspense fallback={<SearchCard city="tanguieta" />}>
        <HomeSearch searchParams={searchParams} />
      </Suspense>

      <Suspense fallback={null}>
        <VodunBanner />
      </Suspense>

      <Suspense
        fallback={
          <>
            <QuickLinks city="tanguieta" />
            <CardSkeleton />
          </>
        }
      >
        <CityContent searchParams={searchParams} />
      </Suspense>

      <div className="h-4 lg:h-16" />
      <BottomNav />
    </>
  );
}

const cityOf = (q: Record<string, string | string[] | undefined>) => (typeof q.city === "string" ? q.city : undefined);

async function HomeSearch({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const [q, cities] = await Promise.all([searchParams, catalog.cities()]);
  const city = cityOf(q);
  return <SearchCard city={city ?? "tanguieta"} fromUrl={!!city} cities={cities} />;
}

/** Raccourcis et hôtels mis en avant pour la ville choisie dans la recherche. */
async function CityContent({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const city = cityOf(await searchParams) ?? "tanguieta";
  const [name, hotels] = await Promise.all([cityName(city), catalog.hotels(city)]);

  return (
    <>
      <QuickLinks city={city} />
      <SectionTitle
        action={
          <Link href={`/hotels?city=${city}`} className="text-[13px] font-semibold text-clay">
            Voir tout
          </Link>
        }
      >
        Hôtels à {name}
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

function QuickLinks({ city }: { city: string }) {
  return (
    <nav className="grid grid-cols-3 gap-2 px-4 pt-4 lg:mx-auto lg:w-full lg:max-w-4xl lg:gap-4 lg:px-0 lg:pt-6">
      <QuickLink href={`/hotels?city=${city}`} active Icon={BedIcon} label="Hôtels" />
      <QuickLink href={`/restaurants?city=${city}`} Icon={ForkIcon} label="Restos et maquis" />
      <QuickLink href="/structure/missions/nouvelle" Icon={GroupIcon} label="Groupe" />
    </nav>
  );
}

function QuickLink({ href, label, Icon, active = false }: { href: string; label: string; Icon: typeof BedIcon; active?: boolean }) {
  return (
    <Link
      href={href}
      className={`flex h-16 flex-col items-center justify-center gap-1 rounded-[14px] text-xs font-semibold lg:h-14 lg:flex-row lg:gap-2.5 lg:text-sm ${active ? "bg-forest text-white hover:text-white" : "bg-white text-ink"}`}
    >
      <Icon className={active ? "" : "text-clay"} />
      {label}
    </Link>
  );
}
