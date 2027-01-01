import type { Metadata } from "next";
import { Suspense } from "react";
import { Screen } from "@/components/motion/Screen";
import { OrderTracker } from "./OrderTracker";
import { PRIVATE_PAGE } from "@/lib/seo";

export const metadata: Metadata = { title: "Ma commande", robots: PRIVATE_PAGE };

/** Suivi d'une commande à emporter : numéro de retrait et statut en temps réel, lisible hors ligne. */
export default function OrderPage({ params }: PageProps<"/commandes/[id]">) {
  return (
    <Screen>
      <Suspense fallback={<div className="bg-weave h-[430px] rounded-b-[40px]" />}>
        <Tracker params={params} />
      </Suspense>
    </Screen>
  );
}

async function Tracker({ params }: Pick<PageProps<"/commandes/[id]">, "params">) {
  const { id } = await params;
  return <OrderTracker id={id} />;
}
