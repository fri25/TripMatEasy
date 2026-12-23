import type { Metadata } from "next";
import { GuideAgain } from "./GuideAgain";

export const metadata: Metadata = { title: "Comment ça marche" };

/** Le guide de première connexion, à revoir depuis la page Aide. */
export default function GuidePage() {
  return <GuideAgain />;
}
