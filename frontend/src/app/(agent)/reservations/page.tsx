import type { Metadata } from "next";
import { BottomNav } from "@/components/BottomNav";
import { MyActivity } from "./MyActivity";

export const metadata: Metadata = { title: "Mes commandes et réservations" };

export default function ReservationsPage() {
  return (
    <>
      <header className="bg-forest px-5 pt-6 pb-5 text-white lg:px-page lg:py-10">
        <h1 className="font-display text-xl font-semibold lg:text-3xl">Mes commandes et réservations</h1>
      </header>
      <MyActivity />
      <div className="h-4 lg:h-16" />
      <BottomNav />
    </>
  );
}
