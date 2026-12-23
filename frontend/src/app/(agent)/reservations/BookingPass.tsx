"use client";

import { useEffect, useState } from "react";
import { day, money } from "@/lib/format";
import { downloadDocument } from "@/lib/receipts";
import type { Booking } from "@/lib/types";

const STATUS: Partial<Record<Booking["status"], [string, string]>> = {
  paid: ["PAYÉE", "bg-forest text-white"],
  confirmed: ["CONFIRMÉE PAR L'HÔTEL", "bg-forest text-white"],
  completed: ["SÉJOUR TERMINÉ", "bg-sand-deep text-ink"],
  cancelled: ["ANNULÉE", "bg-blush text-clay-dark"],
  refunded: ["REMBOURSÉE", "bg-blush text-clay-dark"],
  to_refund: ["REMBOURSEMENT EN COURS", "bg-blush text-clay-dark"],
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
    <div role="dialog" aria-modal="true" aria-label={`Réservation ${booking.reference}`} className="fixed inset-0 z-50 overflow-y-auto bg-sand">
      <div className="mx-auto flex min-h-full max-w-md flex-col gap-4 p-4">
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold text-muted">À montrer à l&apos;accueil de l&apos;hôtel</p>
          <button onClick={onClose} className="h-10 rounded-full bg-white px-4 text-sm font-semibold">Fermer</button>
        </div>

        <section className="overflow-hidden rounded-[22px] bg-white text-ink shadow-float">
          <div className={`px-5 py-3 text-center text-sm font-bold tracking-wide ${label}`}>{status}</div>
          <div className="flex flex-col gap-4 p-5">
            <div className="text-center">
              <p className="text-xs font-semibold tracking-wide text-muted uppercase">Référence</p>
              <p className="font-mono text-3xl font-bold tracking-wider">{booking.reference}</p>
            </div>

            <div>
              <p className="font-display text-xl font-semibold">{booking.partner.name}</p>
              {(booking.partner.district || booking.partner.address) && (
                <p className="text-sm text-muted">{[booking.partner.district, booking.partner.address].filter(Boolean).join(" · ")}</p>
              )}
              {booking.partner.phone && <a href={`tel:${booking.partner.phone}`} className="text-sm font-semibold text-forest">{booking.partner.phone}</a>}
            </div>

            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-[15px]">
              <Item label="Arrivée" value={day(booking.check_in)} />
              <Item label="Départ" value={day(booking.check_out)} />
              <Item label="Chambre" value={`${booking.room_type.name}${booking.rooms > 1 ? ` × ${booking.rooms}` : ""}`} />
              <Item label="Nuits" value={String(booking.nights)} />
              {booking.guest_name && <Item label="Client" value={booking.guest_name} />}
              <Item label="Montant" value={`${money(booking.total_amount)} FCFA`} />
            </dl>

            {payment ? (
              <div className="rounded-2xl bg-mint px-4 py-3 text-[14px]">
                <p className="font-semibold">Payé par {METHOD[payment.method] ?? payment.method}{payment.paid_at && ` le ${day(payment.paid_at)}`}</p>
                <p>Paiement <span className="font-mono font-semibold">{payment.reference}</span></p>
                {receipt && <p>Reçu <span className="font-mono font-semibold">{receipt}</span></p>}
              </div>
            ) : (
              <p className="rounded-2xl bg-blush px-4 py-3 text-[14px] text-clay-dark">Aucun paiement confirmé pour cette réservation.</p>
            )}
          </div>
        </section>

        {receipt && (
          <button onClick={openReceipt} className="h-12 rounded-2xl border-2 border-forest bg-white text-sm font-semibold text-forest">Ouvrir le reçu PDF</button>
        )}
        {message && <p role="alert" className="rounded-2xl bg-blush px-4 py-3 text-sm text-clay-dark">{message}</p>}
        <p className="text-center text-xs text-muted">L&apos;hôtel peut vérifier cette référence dans son espace partenaire.</p>
      </div>
    </div>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="font-semibold">{value}</dd>
    </div>
  );
}
