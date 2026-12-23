"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { money } from "@/lib/format";
import type { Payment } from "@/lib/types";
import { useRequireAuth } from "@/lib/useSession";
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

  const box = "flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center lg:mx-auto lg:my-10 lg:max-w-xl lg:flex-none lg:rounded-3xl lg:bg-white lg:p-12 lg:shadow-float";

  if (payment?.status === "approved") {
    return (
      <div className={box}>
        <span className="flex size-16 items-center justify-center rounded-full bg-mint text-3xl text-forest">✓</span>
        <h1 className="font-display text-2xl font-semibold">Paiement confirmé</h1>
        <p className="text-sm text-muted">{money(payment.amount)} FCFA payés par carte. Votre reçu PDF est disponible.</p>
        <Link href="/reservations" className="mt-2 flex h-[52px] items-center rounded-2xl bg-lagoon px-6 font-semibold text-white">Voir ma réservation</Link>
        <Link href="/recus" className="text-sm font-semibold text-forest">Mes reçus</Link>
      </div>
    );
  }

  if (payment && payment.status !== "pending") {
    return (
      <div className={box}>
        <span className="flex size-16 items-center justify-center rounded-full bg-blush text-3xl text-clay-dark">✕</span>
        <h1 className="font-display text-2xl font-semibold">Paiement non abouti</h1>
        <p className="text-sm text-muted">Rien n&apos;a été débité. Vous pouvez réessayer, par carte ou par Mobile Money.</p>
        <Link href={retry} className="mt-2 flex h-[52px] items-center rounded-2xl bg-lagoon px-6 font-semibold text-white">Réessayer</Link>
      </div>
    );
  }

  return (
    <div className={box}>
      <span className="size-12 animate-spin rounded-full border-4 border-mint border-t-forest" aria-hidden />
      <h1 className="font-display text-2xl font-semibold">Confirmation du paiement…</h1>
      <p className="text-sm text-muted">
        {gaveUp
          ? "La banque n'a pas encore répondu. Si votre carte a été débitée, la confirmation arrivera dans Mes réservations."
          : "Nous attendons la confirmation de votre banque. Cela prend en général quelques secondes."}
      </p>
      {gaveUp && <Link href="/reservations" className="text-sm font-semibold text-forest">Mes réservations</Link>}
    </div>
  );
}
