import type { Metadata } from "next";
import { Suspense } from "react";
import { BottomNav } from "@/components/BottomNav";
import { HotelCard } from "@/components/HotelCard";
import { BackLink, CardSkeleton, EmptyState } from "@/components/ui";
import { CitySwitcher } from "@/components/CitySwitcher";
import { catalog } from "@/lib/api";
import { day } from "@/lib/format";

export const metadata: Metadata = { title: "Hôtels" };

export default function HotelsPage({ searchParams }: PageProps<"/hotels">) {
  return (
    <>
      <header className="flex items-center gap-3 bg-forest px-5 pt-6 pb-5 text-white lg:px-page lg:py-10">
        <BackLink href="/" variant="glass" className="lg:hidden" />
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h1 className="font-display text-xl font-semibold lg:text-3xl">Hôtels à</h1>
          <Suspense fallback={<span className="font-display text-xl font-semibold lg:text-3xl">…</span>}>
            <CityPicker searchParams={searchParams} />
          </Suspense>
        </div>
      </header>
      <Suspense fallback={<div className="pt-4"><CardSkeleton count={4} /></div>}>
        <Results searchParams={searchParams} />
      </Suspense>
      <div className="h-4 lg:h-16" />
      <BottomNav />
    </>
  );
}

async function Results({ searchParams }: Pick<PageProps<"/hotels">, "searchParams">) {
  const q = await searchParams;
  const city = typeof q.city === "string" ? q.city : "tanguieta";
  const checkIn = typeof q.check_in === "string" ? q.check_in : undefined;
  const checkOut = typeof q.check_out === "string" ? q.check_out : undefined;
  const hotels = await catalog.hotels(city, checkIn, checkOut);
  const dates = checkIn && checkOut ? `?check_in=${checkIn}&check_out=${checkOut}` : "";

  return (
    <div className="flex flex-col gap-2.5 px-4 pt-4 lg:mx-auto lg:grid lg:w-full lg:max-w-6xl lg:grid-cols-3 lg:gap-5 lg:px-8 lg:pt-8">
      {checkIn && checkOut && (
        <p className="px-1 text-[13px] text-muted lg:col-span-3">
          Disponibles du {day(checkIn)} au {day(checkOut)}
        </p>
      )}
      {!hotels?.length ? (
        <EmptyState>Aucun hôtel disponible pour cette recherche.</EmptyState>
      ) : (
        hotels.map((h, i) => <HotelCard key={h.id} hotel={h} href={`/hotels/${h.slug}${dates}`} featured={i === 0} />)
      )}
    </div>
  );
}

const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

async function CityPicker({ searchParams }: Pick<PageProps<"/hotels">, "searchParams">) {
  const [q, cities] = await Promise.all([searchParams, catalog.cities()]);
  return <CitySwitcher cities={cities} path="/hotels" city={str(q.city) ?? "tanguieta"} keep={{ check_in: str(q.check_in), check_out: str(q.check_out) }} />;
}
