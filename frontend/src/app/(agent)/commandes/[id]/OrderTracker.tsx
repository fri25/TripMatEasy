"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { BagIcon, CheckIcon, ClockIcon, PhoneIcon, PinIcon } from "@/components/icons";
import { DOTS, LoopLoader, RING, THREAD } from "@/components/motion/Thread";
import { BackLink, CTA, CTA_SOFT, LoadError } from "@/components/ui";
import { ApiError, apiFetch } from "@/lib/api";
import { mapUrl, money } from "@/lib/format";
import { LangSwitch, ORDER_STATUS_TEXT, useT } from "@/lib/lang";
import type { Order } from "@/lib/types";
import { useRequireAuth } from "@/lib/useSession";

const STEPS: { key: string; label: string; en: string }[] = [
  { key: "paid", label: "Payée", en: "Paid" },
  { key: "preparing", label: "En préparation", en: "Preparing" },
  { key: "ready", label: "Prête", en: "Ready" },
  { key: "delivered", label: "Récupérée", en: "Picked up" },
];
const STEP_INDEX: Partial<Record<Order["status"], number>> = { received: 0, pay_on_site: 0, preparing: 1, ready: 2, delivered: 3 };
/** Où le fil s'arrête à chaque étape : début de l'anneau, à mi-tour, anneau fermé, arrivée. */
const THREAD_AT = [0.24, 0.52, 0.8, 1];
const FINAL: Order["status"][] = ["delivered", "cancelled", "refunded"];
const POLL_MS = 10_000;

/**
 * Statut relu toutes les 10 s (sans websocket : plus simple et plus fiable sur un réseau saturé).
 * Hors ligne, le service worker renvoie la dernière copie : le numéro de retrait reste affichable.
 */
export function OrderTracker({ id }: { id: string }) {
  const ready = useRequireAuth();
  const t = useT();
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
    if (!confirm(t("Annuler cette commande ?", "Cancel this order?"))) return;
    setBusy(true);
    try {
      setOrder(await apiFetch<Order>(`/orders/${id}/cancel`, { method: "POST" }));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t("Connexion impossible. Réessayez.", "Cannot connect. Please try again."));
    } finally {
      setBusy(false);
    }
  }

  if (error && !order) return <div className="pt-6"><LoadError message={error} onRetry={load} /></div>;
  if (!order) return <TrackerSkeleton />;

  const step = STEP_INDEX[order.status];
  const done = FINAL.includes(order.status);
  const isReady = order.status === "ready";
  const cancelled = order.status === "cancelled" || order.status === "refunded";
  const cancellable = ["pending_payment", "received", "pay_on_site"].includes(order.status);
  const secondsLeft = order.expires_at ? Math.max(0, Math.round((Date.parse(order.expires_at) - now) / 1000)) : 0;
  const map = mapUrl(order.partner.latitude, order.partner.longitude);
  const toRefund = order.payments?.some((p) => p.refund_required_at);

  return (
    <div className="flex flex-1 flex-col pb-10 lg:grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-start lg:gap-8 lg:px-page lg:py-10">
      <header className={`relative isolate overflow-hidden rounded-b-[40px] px-5 pt-5 pb-9 text-center text-white lg:sticky lg:top-28 lg:rounded-[44px] lg:pb-14 ${cancelled ? "bg-ink" : "bg-weave"}`}>
        {/* « Prête » : la terre cuite s'ouvre depuis l'anneau et prend tout l'en-tête */}
        <span aria-hidden className={`absolute inset-0 -z-10 bg-clay transition-[clip-path] duration-1000 ease-thread ${isReady ? "[clip-path:circle(140%_at_50%_45%)]" : "[clip-path:circle(0%_at_50%_45%)]"}`} />

        <div className="flex w-full items-center gap-3">
          <BackLink href="/reservations" variant="glass" />
          <span className="min-w-0 flex-1 truncate text-[16px] font-bold">{order.partner.name}</span>
          <LangSwitch tone="light" />
        </div>

        <PickupThread code={order.pickup_code} reference={order.reference} step={step} ready={isReady} cancelled={cancelled} label={t("Numéro de retrait", "Pickup number")} />

        <p key={order.status} aria-live="polite" className="rise font-display text-[30px] leading-tight font-black lg:text-5xl">{t(...ORDER_STATUS_TEXT[order.status])}</p>
        {isReady && (
          <div className="rise flex flex-col items-center gap-4 pt-2 [--i:2]">
            <p className="max-w-xs text-[16px] leading-snug font-semibold">{t("Votre commande est prête : allez la chercher et montrez ce numéro.", "Your order is ready: go and pick it up and show this number.")}</p>
            <button type="button" onClick={() => setBig(true)} className="press h-14 rounded-full bg-white px-7 text-[16px] font-bold text-clay-dark">
              {t("Afficher le numéro en grand", "Show the number full screen")}
            </button>
          </div>
        )}

        {step !== undefined && (
          <ol className="grid grid-cols-4 gap-1 pt-7 text-[13px] leading-tight lg:text-[15px]">
            {STEPS.map((s, i) => {
              const reached = i <= step;
              return (
                <li key={s.key} aria-current={i === step ? "step" : undefined} className={`flex flex-col items-center gap-2 transition-opacity duration-500 ${reached ? "font-bold" : "opacity-70"}`}>
                  <span className="relative flex size-8 items-center justify-center">
                    {/* L'étape en cours respire tant que le vendeur travaille */}
                    {i === step && !done && <span aria-hidden className="absolute inset-0 rounded-full bg-white/60 [animation:tz-ring_2.2s_var(--ease-soft)_infinite]" />}
                    <span className={`relative flex size-8 items-center justify-center rounded-full transition-colors duration-500 ${reached ? "bg-white text-forest" : "bg-white/15"}`}>
                      {i < step || (i === step && done) ? <CheckIcon size={17} className="pop" /> : <span className="text-[14px] font-extrabold">{i + 1}</span>}
                    </span>
                  </span>
                  {i === 0 && order.payment_mode === "on_site" ? t("Transmise", "Sent") : t(s.label, s.en)}
                </li>
              );
            })}
          </ol>
        )}
      </header>

      <div className="flex flex-col gap-3 px-4 pt-4 lg:px-0 lg:pt-0">
        {order.status === "pending_payment" && (
          <section className="rise flex flex-col gap-4 rounded-[30px] bg-sun p-5 text-night">
            {secondsLeft > 0 ? (
              <>
                <p className="flex items-center gap-3 text-[15px] leading-snug">
                  <ClockIcon size={26} className="shrink-0" />
                  <span>
                    {t("À payer dans", "Pay within")} <strong className="font-display text-[18px] font-black tabular-nums">{Math.floor(secondsLeft / 60)} min {String(secondsLeft % 60).padStart(2, "0")} s</strong>
                    {t(", sinon la commande est annulée.", ", or the order is cancelled.")}
                  </span>
                </p>
                <Link href={`/paiement?type=order&id=${order.id}`} className={CTA}>
                  {t("Payer", "Pay")} {money(order.total_amount)} F
                </Link>
              </>
            ) : (
              <p className="text-[15px]">{t("Délai de paiement dépassé : la commande va être annulée. Refaites-la depuis le menu.", "Payment time is up: the order will be cancelled. Order again from the menu.")}</p>
            )}
          </section>
        )}

        {order.status === "cancelled" && (
          <p className="rise rounded-[30px] bg-white p-5 text-[15px] leading-relaxed shadow-card">
            {t("Commande annulée", "Order cancelled")}
            {order.cancellation_reason ? ` : ${order.cancellation_reason.toLowerCase()}` : ""}.
            {toRefund && t(" Votre paiement sera remboursé : notre équipe vous contacte.", " Your payment will be refunded: our team will contact you.")}
          </p>
        )}

        <section className="rise flex flex-col gap-2.5 rounded-[30px] bg-white p-5 text-[15px] shadow-card [--i:1]">
          <h2 className="flex items-center gap-2.5 pb-1 font-display text-[19px] font-extrabold"><BagIcon size={20} className="text-clay" />{t("Votre repas", "Your meal")}</h2>
          {order.items.map((i) => (
            <div key={i.id} className="flex justify-between gap-3">
              <span><strong className="text-clay">{i.quantity}</strong> {i.name}</span>
              <span className="shrink-0 font-bold">{money(i.total)} F</span>
            </div>
          ))}
          {order.service_fee > 0 && (
            <div className="flex justify-between text-muted">
              <span>{t("Frais de service", "Service fee")}</span>
              <span>{money(order.service_fee)} F</span>
            </div>
          )}
          <div className="mt-1 flex items-baseline justify-between border-t-2 border-dashed border-line pt-3">
            <span className="font-bold">{order.payment_mode === "on_site" ? t("À payer au vendeur", "To pay the seller") : "Total"}</span>
            <span className="font-display text-[24px] leading-none font-black">{money(order.total_amount)} F</span>
          </div>
          <p className="text-[13px] text-muted">{t("Réf.", "Ref.")} {order.reference}</p>
        </section>

        <section className="rise flex flex-wrap gap-2 [--i:2]">
          {map && <a href={map} className={CTA_SOFT}><PinIcon size={18} className="text-clay" />{t("Itinéraire", "Directions")}</a>}
          {order.partner.phone && <a href={`tel:${order.partner.phone}`} className={CTA_SOFT}><PhoneIcon size={18} className="text-clay" />{t("Appeler le vendeur", "Call the seller")}</a>}
          {cancellable && (
            <button onClick={cancel} disabled={busy} className="press h-12 rounded-full px-4 text-[15px] font-bold text-clay-dark underline underline-offset-4 disabled:opacity-60">
              {t("Annuler la commande", "Cancel the order")}
            </button>
          )}
        </section>

        {error && <p role="alert" className="shake px-1 text-[14px] font-bold text-flame">{error}</p>}
        {!done && (
          <p className="px-1 pt-1 text-[14px] leading-relaxed text-muted">
            {t("Mise à jour automatique toutes les 10 secondes. Vous recevrez aussi un WhatsApp quand ce sera prêt.", "Updates every 10 seconds. You will also get a WhatsApp message when it is ready.")}
          </p>
        )}
      </div>

      {big && (
        <PickupScreen code={order.pickup_code ?? order.reference} vendor={order.partner.name} onClose={() => setBig(false)} />
      )}
    </div>
  );
}

/** Le fil du logo suit la commande : il entre, fait le tour du numéro pendant la préparation, et ressort. */
function PickupThread({ code, reference, step, ready, cancelled, label }: { code: string | null; reference: string; step?: number; ready: boolean; cancelled: boolean; label: string }) {
  const at = step === undefined ? 0 : THREAD_AT[step];
  const text = code ?? reference;
  return (
    <div className="mx-auto w-full max-w-[440px] pt-4 pb-1">
      <svg viewBox="66 26 300 196" role="img" aria-label={`${label} ${text}`} className="block w-full overflow-visible">
        <path d={THREAD} fill="none" stroke="rgb(255 255 255 / 0.14)" strokeWidth="19" strokeLinecap="round" />
        {at > 0 && (
          <path
            d={THREAD}
            pathLength="1"
            fill="none"
            stroke={ready ? "#fff" : "var(--color-clay)"}
            strokeWidth="19"
            strokeLinecap="round"
            className="transition-[stroke-dashoffset,stroke] duration-[1400ms] ease-thread starting:[stroke-dashoffset:1.02]"
            style={{ strokeDasharray: "1 2", strokeDashoffset: 1 - at }}
          />
        )}
        <circle cx={DOTS.end[0]} cy={DOTS.end[1]} r="11" fill="#fff" opacity={at === 1 ? 1 : 0.35} />
        <circle cx={RING.x} cy={RING.y} r={RING.inner} fill={ready ? "#fff" : "rgb(255 255 255 / 0.08)"} className="transition-[fill] duration-700" />
        <text x={RING.x} y={RING.y - 28} textAnchor="middle" fill={ready ? "var(--color-clay-dark)" : "#fff"} opacity="0.85" className="text-[11px] font-bold">{label}</text>
        <text
          x={RING.x}
          y={RING.y + 16}
          textAnchor="middle"
          fill={ready ? "var(--color-clay-dark)" : "#fff"}
          textLength={text.length > 6 ? 118 : undefined}
          lengthAdjust="spacingAndGlyphs"
          className={`font-display font-black ${text.length > 6 ? "text-[22px]" : "text-[41px]"} ${cancelled ? "opacity-60" : ""}`}
        >
          {text}
        </text>
      </svg>
    </div>
  );
}

function TrackerSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-busy="true">
      <div className="bg-weave flex h-[430px] items-center justify-center rounded-b-[40px] lg:mx-8 lg:mt-10 lg:rounded-[44px]">
        <LoopLoader tone="light" className="w-44" />
      </div>
      <div className="skeleton mx-4 h-44 rounded-[30px] lg:mx-8" />
    </div>
  );
}

/** Plein écran « Prête » : le numéro à montrer au comptoir, lisible à bout de bras et au soleil. */
function PickupScreen({ code, vendor, onClose }: { code: string; vendor: string; onClose: () => void }) {
  const t = useT();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div role="dialog" aria-modal="true" aria-label={t("Numéro de retrait", "Pickup number")} className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 overflow-hidden bg-clay px-6 text-center text-white [animation:tz-iris-in_0.8s_var(--ease-thread)_both]">
      {/* Trois ondes partent du numéro, puis l'écran reste calme et lisible */}
      <span aria-hidden className="pointer-events-none absolute top-1/2 left-1/2 -z-10 size-[86vw] max-h-[520px] max-w-[520px] -translate-1/2">
        {[0, 1, 2].map((i) => (
          <span key={i} className="absolute inset-0 rounded-full border-4 border-white/50 opacity-0" style={{ animation: `tz-ring 1.8s var(--ease-soft) ${500 + i * 450}ms` }} />
        ))}
      </span>
      <span className="rise rounded-full bg-white/20 px-5 py-2 text-[17px] font-bold [--wait:300ms]">{t("Prête chez", "Ready at")} {vendor}</span>
      <span className="pop font-display text-[clamp(72px,27vw,200px)] leading-none font-black whitespace-nowrap [--wait:380ms]">{code}</span>
      <p className="rise max-w-sm text-[20px] leading-snug font-bold [--wait:520ms]">{t("Montrez ce numéro au vendeur.", "Show this number to the seller.")}</p>
      <button type="button" onClick={onClose} autoFocus className="press rise mt-2 h-15 rounded-full bg-white px-9 text-[17px] font-bold text-clay-dark [--wait:600ms]">
        {t("Fermer", "Close")}
      </button>
    </div>
  );
}
