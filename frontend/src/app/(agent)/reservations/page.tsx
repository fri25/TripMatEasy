import type { Metadata } from "next";
import { BottomNav } from "@/components/BottomNav";
import { Screen } from "@/components/motion/Screen";
import { PageHeader } from "@/components/ui";
import { MyActivity } from "./MyActivity";
import { PRIVATE_PAGE } from "@/lib/seo";

export const metadata: Metadata = { title: "Mes commandes et réservations", robots: PRIVATE_PAGE };

export default function ReservationsPage() {
  return (
    <Screen>
      <PageHeader title="Mes commandes" subtitle="Vos repas et vos chambres, lisibles même sans réseau." />
      <MyActivity />
      <div className="h-4 lg:h-16" />
      <BottomNav />
    </Screen>
  );
}
