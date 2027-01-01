import type { Metadata } from "next";
import { Suspense } from "react";
import { BottomNav } from "@/components/BottomNav";
import { ResultsSkeleton } from "@/components/Results";
import { Screen } from "@/components/motion/Screen";
import { HOME_CITY } from "@/lib/festival";
import { listingMetadata } from "@/lib/seo";
import { EateryResults } from "./EateryResults";

type Props = PageProps<"/restaurants">;
const cityOf = async (searchParams: Props["searchParams"]) => {
  const { city } = await searchParams;
  return typeof city === "string" && city ? city : HOME_CITY;
};

/** L'adresse officielle, pour Google, est celle de la ville : /restaurants/ouidah. */
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  return listingMetadata("/restaurants", await cityOf(searchParams));
}

/** Recherche de restaurants et maquis. Ancienne adresse d'une ville (/restaurants?city=…), toujours acceptée : voir [slug]. */
export default function Page({ searchParams }: Props) {
  return (
    <Screen>
      <Suspense fallback={<ResultsSkeleton />}>
        <Results searchParams={searchParams} />
      </Suspense>
      <div className="h-4 lg:h-16" />
      <BottomNav />
    </Screen>
  );
}

async function Results({ searchParams }: Pick<Props, "searchParams">) {
  return <EateryResults city={await cityOf(searchParams)} q={await searchParams} />;
}
