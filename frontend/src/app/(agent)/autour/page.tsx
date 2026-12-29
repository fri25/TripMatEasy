import type { Metadata } from "next";
import { BottomNav } from "@/components/BottomNav";
import { Screen } from "@/components/motion/Screen";
import { NearbySearch } from "@/components/NearbySearch";
import { PageHeader } from "@/components/ui";
import { LangSwitch, T } from "@/lib/lang";

export const metadata: Metadata = {
  title: "Restaurants autour de moi au Bénin",
  description: "Les restaurants, maquis et stands les plus proches de vous, avec le temps à pied et les prix. Commandez et payez par Mobile Money ou sur place.",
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
            fr="Commandez, payez en Mobile Money ou sur place, et récupérez votre plat avec votre numéro de retrait."
            en="Order, pay by Mobile Money or cash at pickup, and collect your meal with your pickup number."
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
