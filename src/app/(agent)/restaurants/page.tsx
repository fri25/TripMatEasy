import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BottomNav } from "@/components/BottomNav";
import { BackLink, CardSkeleton, EmptyState, PhotoSlot } from "@/components/ui";
import { CitySwitcher } from "@/components/CitySwitcher";
import { catalog, photoUrl } from "@/lib/api";
import { rating } from "@/lib/format";

export const metadata: Metadata = { title: "Restaurants et maquis" };

export default function RestaurantsPage({ searchParams }: PageProps<"/restaurants">) {
  return (
    <>
      <header className="flex items-center gap-3 bg-forest px-5 pt-6 pb-5 text-white lg:px-page lg:py-10">
        <BackLink href="/" variant="glass" className="lg:hidden" />
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h1 className="font-display text-xl font-semibold lg:text-3xl">Restos et maquis à</h1>
          <Suspense fallback={<span className="font-display text-xl font-semibold lg:text-3xl">…</span>}>
            <CityPicker searchParams={searchParams} />
          </Suspense>
        </div>
      </header>
      <Suspense fallback={<div className="pt-4"><CardSkeleton count={4} /></div>}>
        <List searchParams={searchParams} />
      </Suspense>
      <div className="h-4 lg:h-16" />
      <BottomNav />
    </>
  );
}

async function List({ searchParams }: Pick<PageProps<"/restaurants">, "searchParams">) {
  const q = await searchParams;
  const places = await catalog.eateries(typeof q.city === "string" ? q.city : "tanguieta");
  if (!places?.length) return <div className="pt-4"><EmptyState>Les restaurants partenaires seront bientôt en ligne.</EmptyState></div>;

  return (
    <div className="flex flex-col gap-2.5 px-4 pt-4 lg:mx-auto lg:grid lg:w-full lg:max-w-6xl lg:grid-cols-3 lg:gap-5 lg:px-8 lg:pt-8">
      {places.map((p) => (
        <Link key={p.id} href={`/restaurants/${p.slug}`} className="flex items-center gap-3 rounded-[18px] bg-white p-2.5 text-ink lg:flex-col lg:items-stretch lg:gap-0 lg:overflow-hidden lg:p-0 lg:hover:shadow-float">
          <PhotoSlot src={p.photos?.[0] && photoUrl(p.photos[0].path)} alt={p.name} label="Photo" className="size-16 shrink-0 rounded-xl text-[10px] lg:h-44 lg:w-full lg:rounded-none lg:text-xs" />
          <div className="flex min-w-0 flex-1 flex-col gap-[3px] lg:px-3.5 lg:py-3">
            <span className="text-[15px] font-semibold">{p.name}</span>
            <span className="text-xs text-muted">
              {p.type === "maquis" ? "Maquis" : "Restaurant"}
              {p.delivers_to_hotel && " · Livraison à l'hôtel"}
            </span>
            {p.reviews_count > 0 && <span className="text-xs font-semibold text-amber">★ {rating(p.rating_avg)}</span>}
          </div>
        </Link>
      ))}
    </div>
  );
}

const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

async function CityPicker({ searchParams }: Pick<PageProps<"/restaurants">, "searchParams">) {
  const [q, cities] = await Promise.all([searchParams, catalog.cities()]);
  return <CitySwitcher cities={cities} path="/restaurants" city={str(q.city) ?? "tanguieta"} keep={{}} />;
}
