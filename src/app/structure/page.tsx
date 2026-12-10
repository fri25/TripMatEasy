import type { Metadata } from "next";
import { BackLink } from "@/components/ui";
import { Missions, NewMissionLink } from "./Missions";

export const metadata: Metadata = { title: "Missions de la structure" };

export default function StructurePage() {
  return (
    <>
      <header className="flex items-center gap-3 bg-forest px-5 pt-6 pb-5 text-white lg:px-page lg:py-10">
        <BackLink href="/" variant="glass" className="lg:hidden" />
        <h1 className="font-display text-xl font-semibold lg:text-3xl">Missions</h1>
      </header>
      <NewMissionLink />
      <Missions />
    </>
  );
}
