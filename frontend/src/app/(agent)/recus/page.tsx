import type { Metadata } from "next";
import { BottomNav } from "@/components/BottomNav";
import { Screen } from "@/components/motion/Screen";
import { PageHeader } from "@/components/ui";
import { Receipts } from "./Receipts";

export const metadata: Metadata = { title: "Mes reçus" };

export default function ReceiptsPage() {
  return (
    <Screen>
      <PageHeader title="Mes reçus" subtitle="Un reçu officiel pour chaque paiement, à garder pour vos frais de mission." />
      <Receipts />
      <div className="h-4 lg:h-16" />
      <BottomNav />
    </Screen>
  );
}
