import type { Metadata } from "next";
import { Suspense } from "react";
import { Screen } from "@/components/motion/Screen";
import { PaymentReturn } from "./PaymentReturn";
import { PRIVATE_PAGE } from "@/lib/seo";

export const metadata: Metadata = { title: "Paiement par carte", robots: PRIVATE_PAGE };

/** Retour de la page de paiement carte de FedaPay (callback_url = /paiement/retour/<référence>). */
export default function PaymentReturnPage() {
  return (
    <Screen>
      <Suspense>
        <PaymentReturn />
      </Suspense>
    </Screen>
  );
}
