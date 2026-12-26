"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { CTA } from "@/components/ui";
import { apiFetch } from "@/lib/api";
import { money } from "@/lib/format";
import type { Payment } from "@/lib/types";
import { useRequireAuth } from "@/lib/useSession";
import { Outcome } from "../../Outcome";
import { RETURN_KEY } from "../../PaymentForm";

/**
 * Le client revient de la page de paiement FedaPay. On ne se fie pas aux paramètres de
 * l'adresse : l'état vient de notre API, qui le relit chez FedaPay si le webhook tarde.
 */
export function PaymentReturn() {
  const ready = useRequireAuth();
  const { reference } = useParams<{ reference: string }>();
  const [payment, setPayment] = useState<Payment | null>(null);
  const [gaveUp, setGaveUp] = useState(false);

  useEffect(() => {
    if (!ready) return;
    let timer: ReturnType<typeof setTimeout>;
    let alive = true;
    const started = Date.now();
    const check = async (delay: number) => {
      const p = await apiFetch<Payment>(`/payments/${encodeURIComponent(reference)}`).catch(() => null);
      if (!alive) return;
      if (p) setPayment(p);
      if (p && p.status !== "pending") return;
      if (Date.now() - started > 10 * 60_000) return setGaveUp(true);
      timer = setTimeout(() => check(Math.min(delay * 1.5, 10_000)), delay);
    };
    check(2_000);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [ready, reference]);

  const retry = (() => {
    if (typeof window === "undefined") return "/reservations";
    try {
      const saved = JSON.parse(sessionStorage.getItem(RETURN_KEY) ?? "null") as { type: string; id: string } | null;
      return saved ? `/paiement?type=${saved.type}&id=${saved.id}` : "/reservations";
    } catch {
      return "/reservations";
    }
  })();

  const quiet = "flex min-h-11 items-center font-bold text-forest underline underline-offset-4";

  if (payment?.status === "approved") {
    return (
      <Outcome state="done" title="Paiement confirmé">
        <p>{money(payment.amount)} FCFA payés par carte. Votre reçu PDF est disponible.</p>
        <Link href="/reservations" className={CTA}>Voir ma réservation</Link>
        <Link href="/recus" className={quiet}>Mes reçus</Link>
      </Outcome>
    );
  }

  if (payment && payment.status !== "pending") {
    return (
      <Outcome state="failed" title="Paiement non abouti">
        <p>Rien n&apos;a été débité. Vous pouvez réessayer, par carte ou par Mobile Money.</p>
        <Link href={retry} className={CTA}>Réessayer</Link>
      </Outcome>
    );
  }

  return (
    <Outcome state="waiting" title="Confirmation du paiement…">
      <p role="status">
        {gaveUp
          ? "La banque n'a pas encore répondu. Si votre carte a été débitée, la confirmation arrivera dans Mes réservations."
          : "Nous attendons la confirmation de votre banque. Cela prend en général quelques secondes."}
      </p>
      {gaveUp && <Link href="/reservations" className={quiet}>Mes réservations</Link>}
    </Outcome>
  );
}
