import type { Metadata } from "next";
import { Screen } from "@/components/motion/Screen";
import { GroupBookingForm } from "./GroupBookingForm";
import { PRIVATE_PAGE } from "@/lib/seo";

export const metadata: Metadata = { title: "Réservation de groupe", robots: PRIVATE_PAGE };

export default function NewMissionPage() {
  return (
    <Screen>
      <GroupBookingForm />
    </Screen>
  );
}
