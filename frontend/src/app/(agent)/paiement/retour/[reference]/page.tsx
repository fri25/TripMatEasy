import type { Metadata } from "next";
import { Suspense } from "react";
import { PaymentReturn } from "./PaymentReturn";

export const metadata: Metadata = { title: "Paiement par carte" };

/** Retour de la page de paiement carte de FedaPay (callback_url = /paiement/retour/<référence>). */
export default function PaymentReturnPage() {
  return (
    <Suspense fallback={<div className="h-40 bg-forest" />}>
      <PaymentReturn />
    </Suspense>
  );
}
