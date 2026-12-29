import type { Metadata } from "next";
import { GuideAgain } from "./GuideAgain";

export const metadata: Metadata = { title: "Comment ça marche", description: "Trouver, réserver ou commander, payer par Mobile Money : Tripizi expliqué en quelques écrans.", alternates: { canonical: "/aide/guide" } };

/** Le guide de première connexion, à revoir depuis la page Aide. */
export default function GuidePage() {
  return <GuideAgain />;
}
