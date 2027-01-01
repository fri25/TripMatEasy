import type { Metadata } from "next";
import { BottomNav } from "@/components/BottomNav";
import { Screen } from "@/components/motion/Screen";
import { NearbySearch } from "@/components/NearbySearch";
import { PageHeader } from "@/components/ui";
import { LangSwitch, T } from "@/lib/lang";

export const metadata: Metadata = {
  title: "Restaurants autour de moi au Bénin",
  description: "Les restaurants, maquis et stands les plus proches de vous, avec le temps à pied et les prix. Commandez et payez sur place.",
  alternates: { canonical: "/autour" },
};

/** Vendeurs de repas autour du visiteur, partout au Bénin. La page des Vodun Days reste à part (/vodun-days). */
export default function AroundPage() {
  return (
    <Screen>
      <PageHeader
        title={<T fr="Manger autour de moi" en="Food around me" />}
        subtitle={
          <T
            fr="Commandez, récupérez votre plat avec votre numéro de retrait et payez sur place."
            en="Order, collect your meal with your pickup number and pay at pickup."
          />
        }
        aside={<LangSwitch tone="light" />}
      />
      <main className="lg:mx-auto lg:w-full lg:max-w-6xl lg:px-4">
        <NearbySearch />
      </main>
      <div className="h-4 lg:h-16" />
      <BottomNav />
    </Screen>
  );
}
