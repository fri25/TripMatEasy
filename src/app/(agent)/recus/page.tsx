import type { Metadata } from "next";
import { BottomNav } from "@/components/BottomNav";
import { Receipts } from "./Receipts";

export const metadata: Metadata = { title: "Mes reçus" };

export default function ReceiptsPage() {
  return (
    <>
      <header className="bg-forest px-5 pt-6 pb-5 text-white lg:px-page lg:py-10">
        <h1 className="font-display text-xl font-semibold lg:text-3xl">Mes reçus</h1>
      </header>
      <Receipts />
      <div className="h-4 lg:h-16" />
      <BottomNav />
    </>
  );
}
