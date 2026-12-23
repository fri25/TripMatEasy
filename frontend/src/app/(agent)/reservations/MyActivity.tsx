"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { EmptyState, LoadError } from "@/components/ui";
import { apiFetch } from "@/lib/api";
import { day, money } from "@/lib/format";
import type { Booking, Order } from "@/lib/types";
import { warmReceipts } from "@/lib/receipts";
import { useRequireAuth } from "@/lib/useSession";
import { BookingPass } from "./BookingPass";

const BOOKING_LABEL: Record<Booking["status"], string> = {
  pending_payment: "À payer", paid: "Payée", confirmed: "Confirmée", cancelled: "Annulée", completed: "Terminée", refunded: "Remboursée", to_refund: "Remboursement en cours",
};
const ORDER_LABEL: Record<Order["status"], string> = {
  pending_payment: "À payer", received: "Payée", pay_on_site: "À payer sur place", preparing: "En préparation", ready: "Prête", delivered: "Récupérée", cancelled: "Annulée", refunded: "Remboursée",
};

/** Réservations et commandes ; consultables hors ligne grâce au service worker (CDC 6). */
export function MyActivity() {
  const ready = useRequireAuth();
  const [bookings, setBookings] = useState<Booking[] | null>(null);
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [pass, setPass] = useState<Booking | null>(null);

  useEffect(() => {
    if (!ready) return;
    Promise.all([apiFetch<Booking[]>("/bookings"), apiFetch<Order[]>("/orders")]).then(
      ([b, o]) => {
        setBookings(b);
        setOrders(o);
        setError(null);
        // Reçus des séjours à venir ou en cours : gardés pour être montrés sans réseau
        const today = new Date().toISOString().slice(0, 10);
        warmReceipts(b.filter((x) => x.check_out.slice(0, 10) >= today)
          .flatMap((x) => x.payments?.map((p) => p.receipt?.number) ?? [])
          .filter((n): n is string => Boolean(n)));
      },
      (e: Error) => setError(e.message),
    );
  }, [ready, attempt]);

  if (error && !bookings) return <div className="pt-4"><LoadError message={error} onRetry={() => setAttempt((a) => a + 1)} /></div>;
  if (!bookings || !orders) return <div className="mx-4 mt-4 h-24 animate-pulse rounded-[18px] bg-white" />;

  return (
    <div className="flex flex-col gap-2.5 px-4 pt-4 lg:mx-auto lg:w-full lg:max-w-3xl lg:px-8 lg:pt-8">
      {/* Repas d'abord : pendant les Vodun Days, on vient surtout chercher son numéro de retrait */}
      <h2 className="px-1 font-display text-base font-semibold">Repas</h2>
      {orders.length === 0 && <EmptyState>Aucune commande pour l&apos;instant.</EmptyState>}
      {orders.map((o) => (
        <Link key={o.id} href={`/commandes/${o.id}`} className="flex flex-col gap-1 rounded-[18px] bg-white p-3.5 text-ink">
          <span className="flex justify-between text-[15px] font-semibold">
            {o.pickup_code ? `${o.pickup_code} · ${o.partner.name}` : o.partner.name}
            <Status label={o.status === "delivered" && o.fulfillment === "delivery" ? "Livrée" : ORDER_LABEL[o.status]} pending={o.status === "pending_payment"} />
          </span>
          <span className="text-[13px] text-muted">{o.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")} · {money(o.total_amount)} FCFA</span>
        </Link>
      ))}

      <h2 className="px-1 pt-3 font-display text-base font-semibold">Hébergement</h2>
      {bookings.length === 0 && <EmptyState>Aucune réservation pour l&apos;instant.</EmptyState>}
      {bookings.map((b) => {
        const content = (
          <>
            <span className="flex justify-between text-[15px] font-semibold">
              {b.partner.name}
              <Status label={BOOKING_LABEL[b.status]} pending={b.status === "pending_payment"} />
            </span>
            <span className="text-[13px] text-muted">{b.room_type.name} · {day(b.check_in)} → {day(b.check_out)} · {money(b.total_amount)} FCFA</span>
            <span className="flex justify-between text-[13px] text-muted">
              Réf. {b.reference}
              {b.status !== "pending_payment" && <span className="font-semibold text-forest">Afficher pour l&apos;hôtel ›</span>}
            </span>
          </>
        );
        const cls = "flex flex-col gap-1 rounded-[18px] bg-white p-3.5 text-left text-ink";
        // À payer : lien vers le paiement. Sinon : billet à montrer à l'hôtel, lisible hors ligne.
        return b.status === "pending_payment"
          ? <Link key={b.id} href={`/paiement?type=booking&id=${b.id}`} className={cls}>{content}</Link>
          : <button key={b.id} type="button" onClick={() => setPass(b)} className={cls}>{content}</button>;
      })}
      {pass && <BookingPass booking={pass} onClose={() => setPass(null)} />}
    </div>
  );
}

function Status({ label, pending }: { label: string; pending: boolean }) {
  return <span className={`rounded-[10px] px-2 py-1 text-[13px] font-semibold ${pending ? "bg-blush text-clay-dark" : "bg-mint text-forest"}`}>{label}</span>;
}
