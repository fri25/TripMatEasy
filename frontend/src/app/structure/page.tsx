import type { Metadata } from "next";
import { Screen } from "@/components/motion/Screen";
import { PageHeader } from "@/components/ui";
import { Missions, NewMissionLink } from "./Missions";
import { PRIVATE_PAGE } from "@/lib/seo";

export const metadata: Metadata = { title: "Missions de la structure", robots: PRIVATE_PAGE };

export default function StructurePage() {
  return (
    <Screen className="pb-12">
      <PageHeader title="Missions" subtitle="Les déplacements de vos équipes, en cours et passés." back="/" />
      <NewMissionLink />
      <Missions />
    </Screen>
  );
}
