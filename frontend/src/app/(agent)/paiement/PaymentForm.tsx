"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CheckIcon, InfoIcon, LockIcon, PhoneIcon, WalletIcon } from "@/components/icons";
import { HeaderThread } from "@/components/motion/Thread";
import { BackLink, CTA } from "@/components/ui";
import { ApiError, apiFetch } from "@/lib/api";
import { day, money } from "@/lib/format";
import { LangSwitch, useT } from "@/lib/lang";
import type { Booking, Order, Payment, PaymentMethod } from "@/lib/types";
import { useRequireAuth } from "@/lib/useSession";
import { Outcome } from "./Outcome";

type PayableType = "booking" | "order" | "group_booking";

interface Summary {
  title: string;
  lines: [string, string][];
  total: number;
  back: string;
}

async function loadSummary(type: PayableType, id: string): Promise<Summary> {
  if (type === "booking") {
    const b = await apiFetch<Booking>(`/bookings/${id}`);
    return {
      title: b.partner.name,
      lines: [
        [`${b.room_type.name} × ${b.nights} nuit${b.nights > 1 ? "s" : ""}`, `${money(b.total_amount)} FCFA`],
        [`${day(b.check_in)} au ${day(b.check_out)}`, b.partner.city?.name ?? ""],
      ],
      total: b.total_amount,
      back: `/hotels/${b.partner.slug}`,
    };
  }
  if (type === "order") {
    const o = await apiFetch<Order>(`/orders/${id}`);
    return {
      title: o.partner.name,
      lines: [
        ...o.items.map((i): [string, string] => [`${i.quantity} × ${i.name}`, `${money(i.total)} FCFA`]),
        ...(o.delivery_fee ? [["Livraison", `${money(o.delivery_fee)} FCFA`] as [string, string]] : []),
        // Frais de service affichés avant de payer
        ...(o.service_fee ? [["Frais de service", `${money(o.service_fee)} FCFA`] as [string, string]] : []),
        ...(o.pickup_code ? [["Numéro de retrait", o.pickup_code] as [string, string]] : []),
      ],
      total: o.total_amount,
      back: `/restaurants/${o.partner.slug}`,
    };
  }
  const m = await apiFetch<{ title: string; reference: string; total_amount: number; agents_count: number }>(`/structure/missions/${id}`);
  return { title: m.title, lines: [[`Mission ${m.reference}`, `${m.agents_count} agents`]], total: m.total_amount, back: "/structure" };
}

/** Proposés par défaut ; la liste réelle vient de l'API (la carte n'y est que si elle est activée). */
const OPERATORS: { value: PaymentMethod; label: string }[] = [
  { value: "mtn_momo", label: "MTN Mobile Money" },
  { value: "moov_money", label: "Moov Money" },
];

/** Retour de la page de paiement carte : où revenir si le paiement n'aboutit pas. */
export const RETURN_KEY = "ms_payment_return";

/** Écran 4 de la maquette : paiement Mobile Money. */
export function PaymentForm({ type, id }: { type: PayableType; id: string }) {
  const ready = useRequireAuth();
  const t = useT();
  // Libellés du récapitulatif construits hors rendu : traduits à l'affichage
  const lineLabel = (label: string) =>
    ({ Livraison: t("Livraison", "Delivery"), "Frais de service": t("Frais de service", "Service fee"), "Numéro de retrait": t("Numéro de retrait", "Pickup number") })[label] ?? label;
  const [summary, setSummary] = useState<Summary | null>(null);
  const [method, setMethod] = useState<PaymentMethod>("mtn_momo");
  const [methods, setMethods] = useState(OPERATORS);
  const closed = methods.length === 0;
  const card = method === "card";
  const [phone, setPhone] = useState("+229");
  const [payment, setPayment] = useState<Payment | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const askedAt = useRef(0);

  useEffect(() => {
    if (ready) loadSummary(type, id).then(setSummary, (e: Error) => setError(e.message));
  }, [ready, type, id]);

  useEffect(() => {
    if (ready) apiFetch<{ value: PaymentMethod; label: string }[]>("/payment-methods").then(setMethods, () => {}); // liste vide : paiement en ligne fermé par l'admin
  }, [ready]);

  // La confirmation arrive par webhook côté serveur : on interroge l'état, de plus en plus espacé
  // (3 s au 15 s) pendant 15 min ; une coupure réseau ne l'interrompt pas. Le client peut quitter
  // la page : l'attente reprend quand il revient.
  const waitingFor = payment?.status === "pending" ? payment.reference : null;
  useEffect(() => {
    if (!waitingFor) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const check = async (delay: number) => {
      const s = await apiFetch<Payment>(`/payments/${waitingFor}`).catch(() => null);
      if (stopped) return;
      if (s && s.status !== "pending") {
        setPayment(s);
        setBusy(false);
      } else if (Date.now() - askedAt.current > 15 * 60_000) {
        setBusy(false);
        setTimedOut(true);
      } else {
        timer = setTimeout(() => check(Math.min(delay * 1.5, 15_000)), delay);
      }
    };
    timer = setTimeout(() => check(4_500), Date.now() - askedAt.current > 3_000 ? 0 : 3_000);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [waitingFor]);

  async function pay(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setTimedOut(false);
    try {
      const typed = phone.replace(/\s/g, "");
      const p = await apiFetch<Payment>("/payments", {
        method: "POST",
        // Le serveur peut attendre l'opérateur jusqu'à 25 s : renoncer avant inviterait à payer deux fois
        signal: AbortSignal.timeout(35_000),
        json: { payable_type: type, payable_id: Number(id), method, phone: card && typed.length <= 4 ? null : typed },
      });
      if (p.checkout_url) {
        // Carte : paiement sur la page sécurisée de FedaPay, puis retour sur /paiement/retour/<référence>
        sessionStorage.setItem(RETURN_KEY, JSON.stringify({ type, id }));
        window.location.assign(p.checkout_url);
        return;
      }
      askedAt.current = Date.now();
      setPayment(p);
      if (p.status !== "pending") setBusy(false);
    } catch (err) {
      setError(err instanceof ApiError ? Object.values(err.errors)[0]?.[0] ?? err.message : t("Connexion impossible. Réessayez.", "Cannot connect. Please try again."));
      setBusy(false);
    }
  }

  if (payment?.status === "approved") {
    return type === "order" ? (
      <Outcome state="done" title={t("Commande payée", "Order paid")}>
        <p>{t("Le vendeur la prépare. Suivez-la et montrez votre numéro de retrait au comptoir.", "The seller is preparing it. Follow it and show your pickup number at the counter.")}</p>
        <Link href={`/commandes/${id}`} className={CTA}>{t("Suivre ma commande", "Track my order")}</Link>
      </Outcome>
    ) : (
      <Outcome state="done" title={t("Paiement confirmé", "Payment confirmed")}>
        <p>{t("Vous recevez une confirmation par message. Votre reçu PDF est disponible.", "You will get a confirmation by message. Your PDF receipt is available.")}</p>
        <Link href="/recus" className={CTA}>{t("Voir mes reçus", "See my receipts")}</Link>
        <Link href="/" className="flex min-h-11 items-center font-bold text-forest underline underline-offset-4">{t("Retour à l'accueil", "Back to home")}</Link>
      </Outcome>
    );
  }

  // Demande envoyée au téléphone : le fil tourne tant que l'opérateur n'a pas répondu
  if (busy && payment?.status === "pending") {
    return (
      <Outcome state="waiting" title={t("Validez sur votre téléphone", "Approve on your phone")}>
        <p role="status">
          {t(
            "Tapez votre code Mobile Money quand la demande s'affiche. Vous pouvez quitter cette page : la confirmation arrivera aussi par message.",
            "Enter your Mobile Money code when the request appears. You can leave this page: the confirmation will also come by message.",
          )}
        </p>
        {summary && <span className="rounded-full bg-mint px-5 py-2.5 font-display text-lg font-black text-forest">{money(summary.total)} F</span>}
      </Outcome>
    );
  }

  const message = error ?? (timedOut
    ? t("Toujours pas de réponse de l'opérateur. Si votre compte a été débité, vous recevrez la confirmation par message.", "Still no answer from the operator. If your account was charged, you will get the confirmation by message.")
    : null);

  return (
    <form onSubmit={pay} className="flex flex-1 flex-col lg:mx-auto lg:my-12 lg:w-full lg:max-w-xl lg:flex-none lg:overflow-hidden lg:rounded-[44px] lg:bg-sand lg:shadow-lift">
      <header className="bg-weave relative isolate overflow-hidden rounded-b-[36px] px-5 pt-6 pb-20 text-white lg:rounded-none">
        <HeaderThread className="-top-10 -right-28 -z-10 w-[440px] opacity-35" />
        <div className="flex items-center gap-3">
          <BackLink href={summary?.back ?? "/"} variant="glass" />
          <h1 className="flex-1 font-display text-xl font-extrabold">{t("Paiement", "Payment")}</h1>
          <LangSwitch tone="light" />
        </div>
        <div className="flex flex-col gap-1 pt-6">
          <span className="text-base text-white">{t("Total à payer", "Total to pay")}</span>
          <span key={summary ? "total" : "wait"} className="rise font-display text-display leading-none font-black">{summary ? `${money(summary.total)} F` : "…"}</span>
        </div>
      </header>

      <div className="rise relative mx-4 -mt-12 flex flex-col gap-2 rounded-[30px] bg-white p-5 text-base shadow-lift [--i:1]">
        <div className="font-display text-lg font-extrabold">{summary?.title ?? t("Chargement…", "Loading…")}</div>
        {summary?.lines.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-3 text-muted">
            <span>{lineLabel(label)}</span>
            <span className="shrink-0 font-bold text-ink">{value}</span>
          </div>
        ))}
      </div>

      {closed && (
        <p role="alert" className="mx-4 mt-6 rounded-[24px] bg-blush px-4 py-3.5 text-base font-bold text-clay-dark">
          {t("Le paiement en ligne n'est pas disponible pour le moment. Commandez « À emporter » et payez sur place, ou contactez l'hôtel.", "Online payment is not available right now. Order takeaway and pay at pickup, or contact the hotel.")}
        </p>
      )}
      <fieldset className="mt-7 px-4">
        <legend className="px-1 pb-3 font-display text-lg font-extrabold">{t("Payer avec", "Pay with")}</legend>
        <div className="grid grid-cols-2 gap-2.5">
          {methods.map((o, i) => {
            const on = method === o.value;
            return (
              <label
                key={o.value}
                className={`press rise flex cursor-pointer flex-col gap-4 rounded-[28px] p-4 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-clay ${on ? "bg-forest text-white shadow-lift" : "bg-white shadow-card"}`}
                style={{ "--i": i + 2 } as React.CSSProperties}
              >
                <span className="flex items-center justify-between">
                  <span className={`flex size-11 items-center justify-center rounded-full transition-colors duration-300 ${on ? "bg-white/15 text-clay-light" : "bg-sand text-clay"}`}>
                    {o.value === "card" ? <WalletIcon /> : <PhoneIcon />}
                  </span>
                  <span aria-hidden className={`flex size-7 items-center justify-center rounded-full border-2 ${on ? "border-clay bg-clay text-white" : "border-sand-deep"}`}>
                    <CheckIcon size={16} className={`transition-transform duration-400 ease-spring ${on ? "scale-100" : "scale-0"}`} />
                  </span>
                  <input type="radio" name="op" checked={on} onChange={() => setMethod(o.value)} className="sr-only" />
                </span>
                <span className="text-base leading-tight font-bold">{o.value === "card" ? t("Carte (Visa, Mastercard)", "Card (Visa, Mastercard)") : o.label}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="flex flex-col gap-2 px-5 pt-6">
        <label htmlFor="tel" className="text-base font-bold">{card ? t("Téléphone (facultatif, pour la confirmation par message)", "Phone (optional, for the confirmation message)") : t("Numéro Mobile Money", "Mobile Money number")}</label>
        <input
          id="tel"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          required={!card}
          pattern={card ? "\\+\\d[\\d\\s]{0,16}" : "\\+229\\s?\\d[\\d\\s]{7,14}"}
          placeholder="+229 01 __ __ __ __"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className="h-15 rounded-[22px] border-2 border-transparent bg-white px-5 text-lg font-bold tabular-nums shadow-card outline-none transition-colors focus:border-clay"
        />
        <span className="text-base leading-relaxed text-muted">
          {card
            ? t(
                "Vous allez être redirigé vers la page de paiement sécurisée FedaPay (Visa, Mastercard, validation 3-D Secure de votre banque).",
                "You will be taken to FedaPay's secure payment page (Visa, Mastercard, 3-D Secure check by your bank).",
              )
            : t("Une demande de confirmation arrivera sur votre téléphone.", "A confirmation request will arrive on your phone.")}
        </span>
      </div>

      <div className="mx-4 mt-5 flex items-start gap-3 rounded-[24px] bg-mint px-4 py-3.5 text-base leading-snug text-forest-dark">
        <InfoIcon className="shrink-0" />
        <span>{t("Un reçu PDF est généré automatiquement (utile pour un remboursement de frais de mission).", "A PDF receipt is created automatically.")}</span>
      </div>

      {payment && payment.status !== "pending" && (
        <p role="alert" className="shake mx-5 mt-4 text-base font-bold text-flame">{t("Paiement non abouti. Vous pouvez réessayer.", "Payment did not go through. You can try again.")}</p>
      )}
      {message && <p key={message} role="alert" className="shake mx-5 mt-4 text-base font-bold text-flame">{message}</p>}

      <div className="flex-1" />
      <div className="sticky bottom-0 flex flex-col items-center gap-2 bg-[linear-gradient(transparent,var(--color-sand)_22px)] px-4 pt-7 pb-[max(16px,env(safe-area-inset-bottom))]">
        <button type="submit" disabled={!summary || busy || closed} className={`${CTA} w-full h-16! text-lg!`}>
          <LockIcon size={18} />
          {busy ? t("Un instant…", "One moment…") : `${t("Payer", "Pay")} ${summary ? money(summary.total) : ""} F`}
        </button>
        <span className="text-sm text-muted">{t("Paiement sécurisé", "Secure payment")}</span>
      </div>
    </form>
  );
}
