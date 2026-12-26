"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowIcon, BedIcon, ForkIcon } from "@/components/icons";
import { FORWARD } from "@/components/motion/Screen";
import { EmptyState, ListSkeleton, LoadError } from "@/components/ui";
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
  if (!bookings || !orders) return <ListSkeleton count={4} />;

  return (
    <div className="flex flex-col gap-3 px-4 pt-6 lg:mx-auto lg:w-full lg:max-w-3xl lg:px-8 lg:pt-12">
      {/* Repas d'abord : pendant les Vodun Days, on vient surtout chercher son numéro de retrait */}
      <h2 className="flex items-center gap-2.5 px-1 font-display text-[22px] lg:text-3xl"><ForkIcon className="text-clay" /> Repas</h2>
      {orders.length === 0 && <EmptyState>Aucune commande pour l&apos;instant.</EmptyState>}
      {orders.map((o, i) => {
        const over = ["delivered", "cancelled", "refunded"].includes(o.status);
        const hot = o.status === "ready";
        return (
          <Link
            key={o.id}
            href={`/commandes/${o.id}`}
            transitionTypes={FORWARD}
            className="press rise ticket group flex min-h-[104px] rounded-[28px] bg-white text-ink hover:text-ink"
            style={{ "--i": Math.min(i, 8) } as React.CSSProperties}
          >
            <span className={`flex w-[104px] shrink-0 flex-col items-center justify-center gap-1 rounded-l-[28px] px-2 text-center ${hot ? "bg-clay text-white" : over ? "bg-sand-deep text-muted" : "bg-forest text-white"}`}>
              {o.pickup_code ? (
                <>
                  <span className="text-[12px] opacity-85">Numéro</span>
                  <span className="font-display text-[25px] leading-none font-black whitespace-nowrap">{o.pickup_code}</span>
                </>
              ) : (
                <ForkIcon size={26} />
              )}
            </span>
            <span className="flex min-w-0 flex-1 flex-col justify-center gap-1.5 border-l-2 border-dashed border-sand py-4 pr-4 pl-5">
              <Status label={o.status === "delivered" && o.fulfillment === "delivery" ? "Livrée" : ORDER_LABEL[o.status]} tone={o.status === "pending_payment" ? "due" : hot ? "hot" : over ? "over" : "live"} />
              <span className="truncate font-display text-[17px] font-extrabold">{o.partner.name}</span>
              <span className="line-clamp-2 text-[14px] leading-snug text-muted">{o.items.map((x) => `${x.quantity} ${x.name}`).join(", ")} · {money(o.total_amount)} F</span>
            </span>
          </Link>
        );
      })}

      <h2 className="flex items-center gap-2.5 px-1 pt-8 font-display text-[22px] lg:text-3xl"><BedIcon className="text-clay" /> Hébergement</h2>
      {bookings.length === 0 && <EmptyState>Aucune réservation pour l&apos;instant.</EmptyState>}
      {bookings.map((b, i) => {
        const due = b.status === "pending_payment";
        const over = ["completed", "cancelled", "refunded", "to_refund"].includes(b.status);
        const content = (
          <>
            <span className={`flex w-[104px] shrink-0 flex-col items-center justify-center rounded-l-[28px] px-2 text-center ${over ? "bg-sand-deep text-muted" : "bg-forest text-white"}`}>
              <span className="font-display text-[34px] leading-none font-black">{new Date(b.check_in).getDate()}</span>
              <span className="text-[14px] font-bold">{MONTH.format(new Date(b.check_in))}</span>
            </span>
            <span className="flex min-w-0 flex-1 flex-col justify-center gap-1.5 border-l-2 border-dashed border-sand py-4 pr-4 pl-5">
              <Status label={BOOKING_LABEL[b.status]} tone={due ? "due" : over ? "over" : "live"} />
              <span className="truncate font-display text-[17px] font-extrabold">{b.partner.name}</span>
              <span className="text-[14px] leading-snug text-muted">{b.room_type.name} · {day(b.check_in)} au {day(b.check_out)} · {money(b.total_amount)} F</span>
              <span className="flex flex-wrap items-center justify-between gap-x-3 text-[13px] text-muted">
                Réf. {b.reference}
                {!due && <span className="flex items-center gap-1 text-[14px] font-bold text-clay">Afficher pour l&apos;hôtel <ArrowIcon size={14} /></span>}
              </span>
            </span>
          </>
        );
        const look = { className: "press rise ticket flex min-h-[116px] rounded-[28px] bg-white text-left text-ink hover:text-ink", style: { "--i": Math.min(i, 8) } as React.CSSProperties };
        // À payer : lien vers le paiement. Sinon : billet à montrer à l'hôtel, lisible hors ligne.
        return due
          ? <Link key={b.id} href={`/paiement?type=booking&id=${b.id}`} transitionTypes={FORWARD} {...look}>{content}</Link>
          : <button key={b.id} type="button" onClick={() => setPass(b)} {...look}>{content}</button>;
      })}
      {pass && <BookingPass booking={pass} onClose={() => setPass(null)} />}
    </div>
  );
}

const MONTH = new Intl.DateTimeFormat("fr-FR", { month: "short" });

const TONE = { due: "bg-sun text-night", hot: "bg-clay text-white", live: "bg-mint text-forest", over: "bg-sand text-muted" };

function Status({ label, tone }: { label: string; tone: keyof typeof TONE }) {
  return <span className={`self-start rounded-full px-3 py-1 text-[13px] leading-tight font-bold ${TONE[tone]}`}>{label}</span>;
}
