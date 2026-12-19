"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { EmptyState, LoadError } from "@/components/ui";
import { apiFetch } from "@/lib/api";
import { day, money } from "@/lib/format";
import type { Booking, Order } from "@/lib/types";
import { useRequireAuth } from "@/lib/useSession";

const BOOKING_LABEL: Record<Booking["status"], string> = {
  pending_payment: "À payer", paid: "Payée", confirmed: "Confirmée", cancelled: "Annulée", completed: "Terminée", refunded: "Remboursée", to_refund: "Remboursement en cours",
};
const ORDER_LABEL: Record<Order["status"], string> = {
  pending_payment: "À payer", received: "Reçue", preparing: "En préparation", ready: "Prête", delivered: "Livrée", cancelled: "Annulée", refunded: "Remboursée",
};

/** Réservations et commandes ; consultables hors ligne grâce au service worker (CDC 6). */
export function MyActivity() {
  const ready = useRequireAuth();
  const [bookings, setBookings] = useState<Booking[] | null>(null);
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!ready) return;
    Promise.all([apiFetch<Booking[]>("/bookings"), apiFetch<Order[]>("/orders")]).then(
      ([b, o]) => {
        setBookings(b);
        setOrders(o);
        setError(null);
      },
      (e: Error) => setError(e.message),
    );
  }, [ready, attempt]);

  if (error && !bookings) return <div className="pt-4"><LoadError message={error} onRetry={() => setAttempt((a) => a + 1)} /></div>;
  if (!bookings || !orders) return <div className="mx-4 mt-4 h-24 animate-pulse rounded-[18px] bg-white" />;

  return (
    <div className="flex flex-col gap-2.5 px-4 pt-4 lg:mx-auto lg:w-full lg:max-w-3xl lg:px-8 lg:pt-8">
      <h2 className="px-1 font-display text-base font-semibold">Hébergement</h2>
      {bookings.length === 0 && <EmptyState>Aucune réservation pour l&apos;instant.</EmptyState>}
      {bookings.map((b) => (
        <Link key={b.id} href={b.status === "pending_payment" ? `/paiement?type=booking&id=${b.id}` : `/hotels/${b.partner.slug}`} className="flex flex-col gap-1 rounded-[18px] bg-white p-3.5 text-ink">
          <span className="flex justify-between text-[15px] font-semibold">
            {b.partner.name}
            <Status label={BOOKING_LABEL[b.status]} pending={b.status === "pending_payment"} />
          </span>
          <span className="text-xs text-muted">{b.room_type.name} · {day(b.check_in)} → {day(b.check_out)} · {money(b.total_amount)} FCFA</span>
          <span className="text-[11px] text-muted">Réf. {b.reference}</span>
        </Link>
      ))}

      <h2 className="px-1 pt-3 font-display text-base font-semibold">Repas</h2>
      {orders.length === 0 && <EmptyState>Aucune commande pour l&apos;instant.</EmptyState>}
      {orders.map((o) => (
        <Link key={o.id} href={o.status === "pending_payment" ? `/paiement?type=order&id=${o.id}` : `/restaurants/${o.partner.slug}`} className="flex flex-col gap-1 rounded-[18px] bg-white p-3.5 text-ink">
          <span className="flex justify-between text-[15px] font-semibold">
            {o.partner.name}
            <Status label={ORDER_LABEL[o.status]} pending={o.status === "pending_payment"} />
          </span>
          <span className="text-xs text-muted">{o.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")} · {money(o.total_amount)} FCFA</span>
        </Link>
      ))}
    </div>
  );
}

function Status({ label, pending }: { label: string; pending: boolean }) {
  return <span className={`rounded-[10px] px-2 py-1 text-[11px] font-semibold ${pending ? "bg-blush text-clay-dark" : "bg-mint text-forest"}`}>{label}</span>;
}
