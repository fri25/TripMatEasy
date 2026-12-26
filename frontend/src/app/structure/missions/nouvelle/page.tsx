import type { Metadata } from "next";
import { Screen } from "@/components/motion/Screen";
import { GroupBookingForm } from "./GroupBookingForm";

export const metadata: Metadata = { title: "Réservation de groupe" };

export default function NewMissionPage() {
  return (
    <Screen>
      <GroupBookingForm />
    </Screen>
  );
}
