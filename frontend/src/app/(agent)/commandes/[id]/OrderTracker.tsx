"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { BackLink, LoadError } from "@/components/ui";
import { ApiError, apiFetch } from "@/lib/api";
import { mapUrl, money } from "@/lib/format";
import type { Order } from "@/lib/types";
import { useRequireAuth } from "@/lib/useSession";

const STEPS: { key: string; label: string }[] = [
  { key: "paid", label: "Payée" },
  { key: "preparing", label: "En préparation" },
  { key: "ready", label: "Prête" },
  { key: "delivered", label: "Récupérée" },
];
const STEP_INDEX: Partial<Record<Order["status"], number>> = { received: 0, pay_on_site: 0, preparing: 1, ready: 2, delivered: 3 };
const FINAL: Order["status"][] = ["delivered", "cancelled", "refunded"];
const POLL_MS = 10_000;

/**
 * Statut relu toutes les 10 s (sans websocket : plus simple et plus fiable sur un réseau saturé).
 * Hors ligne, le service worker renvoie la dernière copie : le numéro de retrait reste affichable.
 */
export function OrderTracker({ id }: { id: string }) {
  const ready = useRequireAuth();
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  // Numéro en plein écran, à montrer au vendeur dans la foule
  const [big, setBig] = useState(false);
  const lastStatus = useRef<Order["status"] | null>(null);

  const load = useCallback(
    () =>
      apiFetch<Order>(`/orders/${id}`).then(
        (o) => {
          // Passage à « Prête » pendant que la page est ouverte : plein écran et vibration
          if (lastStatus.current && lastStatus.current !== "ready" && o.status === "ready") {
            setBig(true);
            try {
              navigator.vibrate?.([300, 150, 300]);
            } catch {
              // vibration refusée par le navigateur : le plein écran suffit
            }
          }
          lastStatus.current = o.status;
          setOrder(o);
          setError(null);
        },
        (e: Error) => setError(e.message),
      ),
    [id],
  );

  useEffect(() => {
    if (!ready) return;
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    const tick = async () => {
      await load();
      if (!stopped) timer = setTimeout(tick, POLL_MS);
    };
    tick();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [ready, load]);

  // Compte à rebours du paiement en ligne
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  async function cancel() {
    if (!confirm("Annuler cette commande ?")) return;
    setBusy(true);
    try {
      setOrder(await apiFetch<Order>(`/orders/${id}/cancel`, { method: "POST" }));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Connexion impossible. Réessayez.");
    } finally {
      setBusy(false);
    }
  }

  if (error && !order) return <div className="pt-6"><LoadError message={error} onRetry={load} /></div>;
  if (!order) return <div className="h-56 animate-pulse bg-forest" />;

  const step = STEP_INDEX[order.status];
  const done = FINAL.includes(order.status);
  const cancellable = ["pending_payment", "received", "pay_on_site"].includes(order.status);
  const secondsLeft = order.expires_at ? Math.max(0, Math.round((Date.parse(order.expires_at) - now) / 1000)) : 0;
  const map = mapUrl(order.partner.latitude, order.partner.longitude);
  const toRefund = order.payments?.some((p) => p.refund_required_at);

  return (
    <div className="flex flex-1 flex-col pb-8 lg:mx-auto lg:my-8 lg:w-full lg:max-w-xl lg:flex-none lg:overflow-hidden lg:rounded-3xl lg:bg-white lg:shadow-float">
      <header className={`flex flex-col items-center gap-2 px-5 pt-5 pb-8 text-center text-white ${order.status === "ready" ? "bg-lagoon" : order.status === "cancelled" ? "bg-ink" : "bg-forest"}`}>
        <div className="flex w-full items-center">
          <BackLink href="/reservations" variant="glass" />
          <span className="flex-1 pr-11 text-sm text-mint-ink">{order.partner.name}</span>
        </div>
        <span className="text-[13px] tracking-wide text-mint-ink uppercase">Numéro de retrait</span>
        <span className="font-display text-6xl font-bold tracking-wider" aria-live="polite">{order.pickup_code ?? order.reference}</span>
        <span className="rounded-full bg-white/15 px-3 py-1 text-sm font-semibold">{order.status_label}</span>
        {order.status === "ready" && (
          <>
            <p className="text-base font-semibold">Votre commande est prête : allez la chercher et montrez ce numéro.</p>
            <button type="button" onClick={() => setBig(true)} className="mt-1 h-12 rounded-full bg-white px-5 text-[15px] font-bold text-clay-dark">
              Afficher le numéro en grand
            </button>
          </>
        )}
      </header>

      {step !== undefined && (
        <ol className="mx-4 -mt-4 grid grid-cols-4 gap-1 rounded-[18px] bg-white p-3 text-center text-[13px] font-semibold shadow-sm">
          {STEPS.map((s, i) => (
            <li key={s.key} className={`flex flex-col items-center gap-1 ${i <= step ? "text-forest" : "text-muted"}`}>
              <span className={`flex size-7 items-center justify-center rounded-full ${i <= step ? "bg-forest text-white" : "bg-sand"}`}>{i < step ? "✓" : i + 1}</span>
              {i === 0 && order.payment_mode === "on_site" ? "Transmise" : s.label}
            </li>
          ))}
        </ol>
      )}

      <section className="mx-4 mt-3 flex flex-col gap-1.5 rounded-[18px] bg-white p-4 text-sm">
        {order.items.map((i) => (
          <div key={i.id} className="flex justify-between">
            <span>{i.quantity} × {i.name}</span>
            <span>{money(i.total)} F</span>
          </div>
        ))}
        {order.service_fee > 0 && (
          <div className="flex justify-between text-muted">
            <span>Frais de service</span>
            <span>{money(order.service_fee)} F</span>
          </div>
        )}
        <div className="flex justify-between border-t border-line pt-1.5 font-semibold">
          <span>{order.payment_mode === "on_site" ? "À payer au vendeur" : "Total"}</span>
          <span>{money(order.total_amount)} FCFA</span>
        </div>
        <p className="text-[13px] text-muted">Réf. {order.reference}</p>
      </section>

      {order.status === "pending_payment" && (
        <section className="mx-4 mt-3 flex flex-col gap-2 rounded-[18px] bg-blush p-4 text-sm text-clay-dark">
          {secondsLeft > 0 ? (
            <>
              <p>
                À payer dans <strong>{Math.floor(secondsLeft / 60)} min {String(secondsLeft % 60).padStart(2, "0")} s</strong>, sinon la commande est annulée.
              </p>
              <Link href={`/paiement?type=order&id=${order.id}`} className="flex h-12 items-center justify-center rounded-2xl bg-lagoon font-semibold text-white">
                Payer {money(order.total_amount)} FCFA
              </Link>
            </>
          ) : (
            <p>Délai de paiement dépassé : la commande va être annulée. Refaites-la depuis le menu.</p>
          )}
        </section>
      )}

      {order.status === "cancelled" && (
        <p className="mx-4 mt-3 rounded-[18px] bg-white p-4 text-sm">
          Commande annulée{order.cancellation_reason ? ` : ${order.cancellation_reason.toLowerCase()}` : ""}.
          {toRefund && " Votre paiement sera remboursé : notre équipe vous contacte."}
        </p>
      )}

      <section className="mx-4 mt-3 flex flex-wrap gap-2 text-sm font-semibold">
        {map && <a href={map} className="rounded-full bg-white px-4 py-2.5">Itinéraire</a>}
        {order.partner.phone && <a href={`tel:${order.partner.phone}`} className="rounded-full bg-white px-4 py-2.5">Appeler le vendeur</a>}
        {cancellable && (
          <button onClick={cancel} disabled={busy} className="rounded-full border-2 border-clay px-4 py-2 text-clay-dark disabled:opacity-60">
            Annuler la commande
          </button>
        )}
      </section>

      {big && (
        <PickupScreen code={order.pickup_code ?? order.reference} vendor={order.partner.name} onClose={() => setBig(false)} />
      )}

      {error && <p role="alert" className="mx-5 mt-3 text-sm text-clay-dark">{error}</p>}
      {!done && <p className="mx-5 mt-4 text-[13px] text-muted">Mise à jour automatique toutes les 10 secondes. Vous recevrez aussi un WhatsApp quand ce sera prêt.</p>}
    </div>
  );
}

/** Plein écran « Prête » : le numéro à montrer au comptoir, lisible à bout de bras et au soleil. */
function PickupScreen({ code, vendor, onClose }: { code: string; vendor: string; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div role="dialog" aria-modal="true" aria-label="Numéro de retrait" className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 bg-lagoon px-6 text-center text-white">
      <span className="rounded-full bg-white/20 px-4 py-1.5 text-base font-bold">Prête chez {vendor}</span>
      <span className="font-display text-[clamp(72px,26vw,160px)] leading-none font-black tracking-wide">{code}</span>
      <p className="max-w-sm text-lg font-semibold">Montrez ce numéro au vendeur.</p>
      <button type="button" onClick={onClose} autoFocus className="mt-4 h-14 rounded-full bg-white px-8 text-base font-bold text-clay-dark">
        Fermer
      </button>
    </div>
  );
}
