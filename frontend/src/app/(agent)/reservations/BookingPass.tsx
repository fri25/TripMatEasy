"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ForkIcon } from "@/components/icons";
import { FORWARD } from "@/components/motion/Screen";
import { HeaderThread } from "@/components/motion/Thread";
import { CTA_SOFT } from "@/components/ui";
import { day, money } from "@/lib/format";
import { downloadDocument } from "@/lib/receipts";
import type { Booking } from "@/lib/types";

const STATUS: Partial<Record<Booking["status"], [string, string]>> = {
  paid: ["Payée", "bg-clay text-white"],
  confirmed: ["Confirmée par l'hôtel", "bg-clay text-white"],
  completed: ["Séjour terminé", "bg-sand-deep text-ink"],
  cancelled: ["Annulée", "bg-blush text-clay-dark"],
  refunded: ["Remboursée", "bg-blush text-clay-dark"],
  to_refund: ["Remboursement en cours", "bg-blush text-clay-dark"],
};

const METHOD: Record<string, string> = { mtn_momo: "MTN MoMo", moov_money: "Moov Money" };

/**
 * Billet de réservation à montrer à l'accueil de l'hôtel, même sans réseau : construit
 * uniquement à partir de la liste des réservations, gardée par le service worker.
 */
export function BookingPass({ booking, onClose }: { booking: Booking; onClose: () => void }) {
  const payment = booking.payments?.[0];
  const receipt = payment?.receipt?.number;
  const [status, label] = STATUS[booking.status] ?? [booking.status, "bg-sand-deep text-ink"];
  const [message, setMessage] = useState<string | null>(null);

  // Fermeture par la touche Échap ; l'écran reste allumé tant que possible
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    let lock: { release: () => Promise<void> } | null = null;
    (navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<typeof lock> } }).wakeLock
      ?.request("screen").then((l) => (lock = l)).catch(() => {});
    return () => {
      window.removeEventListener("keydown", onKey);
      lock?.release().catch(() => {});
    };
  }, [onClose]);

  async function openReceipt() {
    if (!receipt) return;
    setMessage(null);
    if (!(await downloadDocument(`/documents/${encodeURIComponent(receipt)}`, `${receipt}.pdf`))) {
      setMessage("Reçu indisponible sans réseau sur ce téléphone. Montrez cet écran : il contient la référence du paiement.");
    }
  }

  return (
    <div role="dialog" aria-modal="true" aria-label={`Réservation ${booking.reference}`} className="bg-weave fixed inset-0 z-50 overflow-y-auto [animation:tz-iris-in_0.7s_var(--ease-thread)_both]">
      <div className="mx-auto flex min-h-full max-w-md flex-col gap-4 p-4 pb-8">
        <div className="flex items-center justify-between gap-3 pt-1">
          <p className="text-[16px] font-bold text-white">À montrer à l&apos;accueil de l&apos;hôtel</p>
          <button onClick={onClose} autoFocus className={CTA_SOFT}>Fermer</button>
        </div>

        <section className="rise overflow-hidden rounded-[34px] bg-white text-ink shadow-lift [--wait:250ms]">
          <div className={`relative isolate overflow-hidden px-5 py-7 text-center ${label}`}>
            <HeaderThread className="-top-16 left-1/2 -z-10 w-[460px] -translate-x-1/2 opacity-15" stroke="currentColor" />
            <p className="text-[14px] font-bold opacity-90">{status}</p>
            <p className="pt-1 text-[13px] opacity-85">Référence</p>
            <p className="font-mono text-[30px] leading-tight font-bold tracking-wider break-all">{booking.reference}</p>
          </div>
          {/* Bord perforé du billet */}
          <div aria-hidden className="mx-5 -mt-px border-t-[3px] border-dotted border-sand-deep" />
          <div className="flex flex-col gap-5 p-5">
            <div>
              <p className="font-display text-[24px] leading-tight font-extrabold">{booking.partner.name}</p>
              {(booking.partner.district || booking.partner.address) && (
                <p className="text-[15px] text-muted">{[booking.partner.district, booking.partner.address].filter(Boolean).join(" · ")}</p>
              )}
              {booking.partner.phone && <a href={`tel:${booking.partner.phone}`} className="flex min-h-11 items-center text-[16px] font-bold text-clay">{booking.partner.phone}</a>}
            </div>

            <dl className="grid grid-cols-2 gap-x-4 gap-y-4 text-[17px]">
              <Item label="Arrivée" value={day(booking.check_in)} />
              <Item label="Départ" value={day(booking.check_out)} />
              <Item label="Chambre" value={`${booking.room_type.name}${booking.rooms > 1 ? ` × ${booking.rooms}` : ""}`} />
              <Item label="Nuits" value={String(booking.nights)} />
              {booking.guest_name && <Item label="Client" value={booking.guest_name} />}
              <Item label="Montant" value={`${money(booking.total_amount)} FCFA`} />
            </dl>

            {payment ? (
              <div className="rounded-[24px] bg-mint px-4 py-3.5 text-[15px] leading-relaxed">
                <p className="font-bold">Payé par {METHOD[payment.method] ?? payment.method}{payment.paid_at && ` le ${day(payment.paid_at)}`}</p>
                <p>Paiement <span className="font-mono font-semibold">{payment.reference}</span></p>
                {receipt && <p>Reçu <span className="font-mono font-semibold">{receipt}</span></p>}
              </div>
            ) : (
              <p className="rounded-[24px] bg-blush px-4 py-3.5 text-[15px] text-clay-dark">Aucun paiement confirmé pour cette réservation.</p>
            )}
          </div>
        </section>

        {receipt && <button onClick={openReceipt} className={`${CTA_SOFT} h-14!`}>Ouvrir le reçu PDF</button>}
        {["paid", "confirmed"].includes(booking.status) && (
          <Link href={`/hotels/${booking.partner.slug}#a-cote`} transitionTypes={FORWARD} className="press flex h-14 items-center justify-center gap-2 rounded-full bg-sun px-5 text-[16px] font-extrabold text-night hover:text-night">
            <ForkIcon /> Où manger près de l&apos;hôtel
          </Link>
        )}
        {message && <p role="alert" className="rise rounded-[24px] bg-blush px-4 py-3.5 text-[15px] text-clay-dark">{message}</p>}
        <p className="text-center text-[13px] text-mint-ink">L&apos;hôtel peut vérifier cette référence dans son espace partenaire.</p>
      </div>
    </div>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd className="font-bold">{value}</dd>
    </div>
  );
}
