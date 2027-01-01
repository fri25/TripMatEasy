"use client";

import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { MinusIcon, PlusIcon } from "@/components/icons";
import { flyToCart } from "@/components/motion/flyToCart";
import { Num } from "@/components/motion/Num";
import { FORWARD } from "@/components/motion/Screen";
import { Segmented } from "@/components/motion/Segmented";
import { SlidingTabs } from "@/components/motion/SlidingTabs";
import { PhotoSlot } from "@/components/ui";
import { ApiError, apiFetch, photoUrl, session } from "@/lib/api";
import { money } from "@/lib/format";
import { useT } from "@/lib/lang";
import type { MenuCategory, Order } from "@/lib/types";
import { useOnlinePayment } from "@/lib/useOnlinePayment";
import { ensureLoggedIn } from "@/lib/useSession";

/**
 * Menu par catégorie, panier, mode de retrait et commande (écran 3). Le plat ajouté s'envole
 * vers la barre du bas, qui reste visible tout au long du menu (téléphone).
 * À emporter : paiement en ligne (MoMo, Moov, avec frais de service affichés) ou sur place.
 */
export function MenuCart({ partnerId, categories, delivers, deliveryFee, isOpen = true }: { partnerId: number; categories: MenuCategory[]; delivers: boolean; deliveryFee: number; isOpen?: boolean }) {
  const router = useRouter();
  const t = useT();
  const [tab, setTab] = useState(categories[0]?.id);
  // Sens du glissement des plats quand on change de catégorie
  const [side, setSide] = useState<"tz-rise" | "tz-from-right" | "tz-from-left">("tz-rise");
  // Téléphone : la barre mène d'abord au récapitulatif (retrait, paiement), puis elle commande
  const summary = useRef<HTMLElement>(null);
  const [atSummary, setAtSummary] = useState(false);
  useEffect(() => {
    if (!summary.current) return;
    const seen = new IntersectionObserver(([e]) => setAtSummary(e.isIntersecting), { rootMargin: "0px 0px -35% 0px" });
    seen.observe(summary.current);
    return () => seen.disconnect();
  }, []);
  const [cart, setCart] = useState<Record<number, number>>({});
  // Vodun Days : le retrait est privilégié (foule, centre-ville piéton)
  const online = useOnlinePayment();
  const [wantedMode, setMode] = useState<"delivery" | "pickup">("pickup");
  const [wantedPayment, setPayment] = useState<"online" | "on_site">("online");
  // Paiement en ligne fermé : à emporter, payé au vendeur (une livraison se paie en ligne)
  const mode = online ? wantedMode : "pickup";
  const payment = online ? wantedPayment : "on_site";
  const [serviceFee, setServiceFee] = useState(0);

  // Frais de service (réglage admin), affichés avant la commande. L'API les donne aux clients
  // connectés ; or il faut l'être pour commander, donc le total est complet à ce moment-là.
  useEffect(() => {
    if (!session.token()) return;
    apiFetch<{ service_fee: number }>("/orders/fees")
      .then((f) => setServiceFee(f.service_fee))
      .catch(() => {});
  }, []);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Page quittée puis retrouvée avec « retour » : le bouton doit resservir, et le panier déjà commandé est vidé
  const ordered = useRef(false);
  useLayoutEffect(() => () => {
    setBusy(false);
    if (ordered.current) setCart({});
    ordered.current = false;
  }, []);

  const items = useMemo(() => categories.flatMap((c) => c.items), [categories]);
  const count = Object.values(cart).reduce((a, b) => a + b, 0);
  const subtotal = items.reduce((sum, i) => sum + (cart[i.id] ?? 0) * i.price, 0);
  const onSite = mode === "pickup" && payment === "on_site";
  const fee = count && !onSite ? serviceFee : 0;
  const total = subtotal + (mode === "delivery" && count ? deliveryFee : 0) + fee;
  const visible = categories.find((c) => c.id === tab)?.items ?? [];

  const change = (id: number, delta: number) =>
    setCart((c) => {
      const next = { ...c, [id]: Math.max(0, (c[id] ?? 0) + delta) };
      if (!next[id]) delete next[id];
      return next;
    });

  async function order() {
    if (!count) return;
    if (!ensureLoggedIn(router, window.location.pathname)) return;
    setBusy(true);
    setError(null);
    try {
      // Livraison à l'hôtel : rattachée à la réservation en cours de l'agent
      const bookings = mode === "delivery" ? await apiFetch<{ id: number; status: string }[]>("/bookings") : [];
      const current = bookings.find((b) => b.status === "paid" || b.status === "confirmed");
      if (mode === "delivery" && !current) throw new Error(t("La livraison à l'hôtel nécessite une réservation payée. Choisissez « À emporter ».", "Hotel delivery needs a paid booking. Choose “Takeaway”."));

      const created = await apiFetch<Order>("/orders", {
        method: "POST",
        json: {
          partner_id: partnerId,
          fulfillment: mode,
          payment_mode: onSite ? "on_site" : "online",
          delivery_booking_id: current?.id,
          items: Object.entries(cart).map(([id, quantity]) => ({ menu_item_id: Number(id), quantity })),
        },
      });
      ordered.current = true;
      // Sur place : numéro de retrait tout de suite. En ligne : paiement d'abord.
      router.push(onSite ? `/commandes/${created.id}` : `/paiement?type=order&id=${created.id}`, { transitionTypes: FORWARD });
    } catch (e) {
      setError(e instanceof ApiError ? Object.values(e.errors)[0]?.[0] ?? e.message : (e as Error).message);
      setBusy(false);
    }
  }

  function changeTab(id: number) {
    const at = (x?: number) => categories.findIndex((c) => c.id === x);
    setSide(at(id) > at(tab) ? "tz-from-right" : "tz-from-left");
    setTab(id);
  }

  const orderLabel = busy ? t("Un instant…", "One moment…") : t("Commander", "Order");
  const closed = !isOpen && <p role="status" className="rounded-[20px] bg-blush px-4 py-3 text-base font-bold text-clay-dark">{t("Ce vendeur est fermé pour le moment.", "This seller is closed right now.")}</p>;

  return (
    <div className="flex flex-1 flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_350px] lg:items-start lg:gap-8 lg:pt-6">
      <div className="flex min-w-0 flex-col">
        <div className={`sticky top-[72px] z-20 bg-sand/95 py-3 lg:static lg:bg-transparent lg:pt-0 ${categories.length < 2 ? "h-4 p-0! lg:hidden" : ""}`}>
          {categories.length > 1 && <SlidingTabs label={t("Catégories du menu", "Menu categories")} value={tab} onChange={changeTab} options={categories.map((c) => ({ value: c.id, label: c.name }))} className="px-4 lg:px-0" />}
        </div>

        <ul key={tab} className="flex flex-col gap-3 px-4 pt-1 lg:gap-4 lg:px-0 xl:grid xl:grid-cols-2">
          {visible.length === 0 && <li className="rounded-[28px] bg-white p-5 text-center text-base text-muted">{t("Rien dans cette catégorie pour le moment.", "Nothing in this category yet.")}</li>}
          {visible.map((item, i) => {
            const qty = cart[item.id] ?? 0;
            const photo = item.photos?.[0] && photoUrl(item.photos[0].path);
            return (
              <li
                key={item.id}
                className={`flex gap-4 rounded-[30px] bg-white p-3 xl:gap-3 transition-shadow duration-300 ${qty ? "shadow-lift ring-2 ring-clay" : "shadow-card"}`}
                style={{ animation: `${side} 0.5s var(--ease-soft) ${Math.min(i, 7) * 45}ms both` }}
              >
                <PhotoSlot src={photo} alt={item.name} label={t("Plat", "Dish")} className="w-[108px] shrink-0 self-stretch rounded-t-[54px] rounded-b-[20px] xl:w-[92px] xl:rounded-t-[46px] text-sm min-h-[126px]" />
                <div className="flex min-w-0 flex-1 flex-col gap-1 pt-1.5">
                  <span className="font-display text-base leading-tight font-extrabold">{item.name}</span>
                  {item.description && <span className="line-clamp-2 text-base leading-snug text-muted">{item.description}</span>}
                  <div className="mt-auto flex items-center justify-between gap-2 pt-2">
                    <span className="font-display text-base font-black whitespace-nowrap">{money(item.price)} F</span>
                    <Stepper
                      qty={qty}
                      add={`${t("Ajouter", "Add")} ${item.name}`}
                      remove={`${t("Retirer", "Remove")} ${item.name}`}
                      onAdd={(el) => {
                        change(item.id, 1);
                        flyToCart(el, photo);
                      }}
                      onRemove={() => change(item.id, -1)}
                    />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <aside ref={summary} id="commande" className="mx-4 mt-8 flex scroll-mt-24 flex-col gap-4 rounded-[34px] bg-white p-5 shadow-card lg:sticky lg:top-28 lg:mx-0 lg:mt-0 lg:p-6 lg:shadow-lift">
        <h2 className="font-display text-xl font-extrabold">{t("Votre commande", "Your order")}</h2>
        {count > 0 ? (
          <ul className="flex flex-col gap-2 text-base">
            {items.filter((i) => cart[i.id]).map((i) => (
              <li key={i.id} className="rise flex justify-between gap-3">
                <span><strong className="text-clay">{cart[i.id]}</strong> {i.name}</span>
                <span className="shrink-0 font-bold"><Num value={cart[i.id] * i.price} /> F</span>
              </li>
            ))}
            {mode === "delivery" && deliveryFee > 0 && (
              <li className="flex justify-between text-muted"><span>{t("Livraison", "Delivery")}</span><span>{money(deliveryFee)} F</span></li>
            )}
            {fee > 0 && (
              <li className="flex justify-between text-muted"><span>{t("Frais de service (paiement en ligne)", "Service fee (online payment)")}</span><span>{money(fee)} F</span></li>
            )}
            <li className="mt-1 flex items-baseline justify-between border-t-2 border-dashed border-line pt-3">
              <span className="font-bold">Total</span>
              <span className="font-display text-xl leading-none font-black"><Num value={total} /> F</span>
            </li>
          </ul>
        ) : (
          <p className="text-base text-muted">{t("Ajoutez des plats depuis le menu.", "Add dishes from the menu.")}</p>
        )}

        {delivers && online ? (
          <Segmented
            label={t("Comment récupérer le repas", "How to get your meal")}
            value={mode}
            onChange={setMode}
            options={[
              { value: "pickup", label: t("À emporter", "Takeaway") },
              { value: "delivery", label: t("À l'hôtel", "To my hotel") },
            ]}
          />
        ) : (
          <p className="text-base text-muted">{t("À retirer chez le vendeur avec votre numéro.", "Pick up at the seller with your number.")}</p>
        )}

        {!online && (
          <p className="rounded-[24px] bg-forest p-4 text-base font-bold text-white">
            {t("Paiement sur place", "Pay at pickup")}
            <span className="block text-sm leading-snug font-normal">{t("Vous payez le vendeur au retrait, sans frais.", "You pay the seller when you collect, no fee.")}</span>
          </p>
        )}
        {online && mode === "pickup" && (
          <fieldset className="rise grid grid-cols-2 gap-2">
            <legend className="sr-only">{t("Paiement", "Payment")}</legend>
            {(["online", "on_site"] as const).map((p) => (
              <label
                key={p}
                className={`press flex cursor-pointer flex-col gap-1 rounded-[24px] p-4 text-base font-bold has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-clay ${payment === p ? "bg-forest text-white" : "bg-sand text-ink"}`}
              >
                <input type="radio" name="payment" checked={payment === p} onChange={() => setPayment(p)} className="sr-only" />
                {p === "online" ? t("Payer maintenant", "Pay now") : t("Payer sur place", "Pay at pickup")}
                <span className={`text-sm leading-snug font-normal ${payment === p ? "text-white" : "text-muted"}`}>
                  {p === "online"
                    ? `MoMo, Moov${serviceFee ? ` · ${t("frais", "fee")} ${money(serviceFee)} F` : ""}`
                    : t("Au vendeur, sans frais", "To the seller, no fee")}
                </span>
              </label>
            ))}
          </fieldset>
        )}

        {closed}
        {error && <p key={error} role="alert" className="shake text-base font-bold text-flame">{error}</p>}

        <button data-cart onClick={order} disabled={!count || busy || !isOpen} className="press hidden h-15 items-center justify-between rounded-full bg-clay pr-6 pl-3 text-base font-bold text-white hover:bg-clay-dark disabled:opacity-50 lg:flex">
          <span className="flex items-center gap-3">
            <CountBadge n={count} />
            {orderLabel}
          </span>
          <span className="font-display font-black"><Num value={total} /> F</span>
        </button>
      </aside>

      {/* Téléphone : barre du panier, présente dès le premier plat */}
      <div className={`sticky bottom-0 z-30 mt-auto px-3 pt-4 pb-[max(14px,env(safe-area-inset-bottom))] transition-[translate,opacity] duration-500 ease-spring lg:hidden ${count ? "" : "translate-y-[130%] opacity-0"}`} inert={!count}>
        <button
          data-cart
          onClick={() => (atSummary ? order() : summary.current?.scrollIntoView({ behavior: "smooth", block: "start" }))}
          disabled={busy || (atSummary && !isOpen)}
          className="press flex h-16 w-full items-center justify-between rounded-full bg-clay pr-6 pl-3 text-base font-bold text-white shadow-lift disabled:opacity-60"
        >
          <span className="flex items-center gap-3">
            <CountBadge n={count} />
            <span key={String(atSummary)} className="rise">{atSummary ? orderLabel : t("Voir ma commande", "See my order")}</span>
          </span>
          <span className="font-display font-black whitespace-nowrap"><Num value={total} /> F</span>
        </button>
      </div>
    </div>
  );
}

/** Nombre de plats : la pastille saute à chaque ajout. */
function CountBadge({ n }: { n: number }) {
  return (
    <span key={n} className="bump flex size-10 items-center justify-center rounded-full bg-white font-display text-lg font-black text-clay tabular-nums">
      {n}
    </span>
  );
}

/** Bouton « + » qui s'ouvre en « − 2 + » : le moins sort de derrière le plus. */
function Stepper({ qty, add, remove, onAdd, onRemove }: { qty: number; add: string; remove: string; onAdd: (el: Element) => void; onRemove: () => void }) {
  const on = qty > 0;
  return (
    <span className="relative h-11 w-[128px] shrink-0">
      <span aria-hidden className={`absolute inset-0 rounded-full bg-sand transition-[clip-path] duration-500 ease-soft ${on ? "[clip-path:inset(0_round_22px)]" : "[clip-path:inset(0_0_0_84px_round_22px)]"}`} />
      <button type="button" aria-label={remove} onClick={onRemove} inert={!on} className={`absolute top-0 left-0 flex size-11 items-center justify-center rounded-full text-ink transition-[translate,rotate,opacity] duration-500 ease-soft ${on ? "" : "translate-x-[84px] rotate-180 opacity-0"}`}>
        <MinusIcon size={19} />
      </button>
      <span aria-live="polite" className="absolute inset-y-0 left-11 flex w-10 items-center justify-center font-display text-lg font-black tabular-nums">
        {on && <span key={qty} style={{ animation: "tz-digit 0.35s var(--ease-soft)" }}>{qty}</span>}
      </span>
      <button type="button" aria-label={add} onClick={(e) => onAdd(e.currentTarget)} className="press absolute top-0 right-0 flex size-11 items-center justify-center rounded-full bg-clay text-white hover:bg-clay-dark">
        <PlusIcon size={20} />
      </button>
    </span>
  );
}
