import type { Metadata } from "next";
import { GroupBookingForm } from "./GroupBookingForm";

export const metadata: Metadata = { title: "Réservation de groupe" };

export default function NewMissionPage() {
  return <GroupBookingForm />;
}
