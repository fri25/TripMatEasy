"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { OrderStatus } from "./types";

/**
 * Français / anglais pour les visiteurs des Vodun Days (parcours repas uniquement).
 *
 * La langue est choisie dans le navigateur, sans cookie : les pages restent identiques pour
 * tous côté serveur, donc le service worker et le cache ne mélangent jamais deux langues.
 * Par défaut : français si le téléphone parle français, anglais sinon.
 * Les textes sont écrits côte à côte (`t("Bonjour", "Hello")`) : aucun fichier de traduction.
 */
export type Lang = "fr" | "en";

const KEY = "tz.lang";
const EVENT = "tz:lang";

const subscribe = (onChange: () => void) => {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
};

function read(): Lang {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "fr" || saved === "en") return saved;
  } catch {
    // navigation privée : on se fie à la langue du téléphone
  }
  const langs = navigator.languages?.length ? navigator.languages : [navigator.language];
  return langs.some((l) => l?.toLowerCase().startsWith("fr")) ? "fr" : "en";
}

/** Langue du visiteur ; français au prérendu et pendant l'hydratation. */
export function useLang(): Lang {
  return useSyncExternalStore(subscribe, read, () => "fr");
}

export function setLang(lang: Lang) {
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    // non retenue, mais appliquée pour cette page
  }
  document.documentElement.lang = lang;
  window.dispatchEvent(new Event(EVENT));
}

/** Traducteur de la langue courante : `t("Fermer", "Close")`. */
export function useT() {
  const lang = useLang();
  return (fr: string, en: string) => (lang === "en" ? en : fr);
}

/** Texte bilingue utilisable depuis un composant serveur : `<T fr="Menu" en="Menu" />`. */
export function T({ fr, en }: { fr: string; en: string }) {
  return useLang() === "en" ? en : fr;
}

/** Bouton FR / EN. `tone="light"` sur fond sombre. */
export function LangSwitch({ tone = "dark", className = "" }: { tone?: "light" | "dark"; className?: string }) {
  const lang = useLang();
  // Langue de la page pour les lecteurs d'écran et la traduction automatique du navigateur
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  const other: Lang = lang === "fr" ? "en" : "fr";
  const look = tone === "light" ? "border-white/40 bg-white/15 text-white" : "border-forest/20 bg-white text-forest";
  return (
    <button
      type="button"
      onClick={() => setLang(other)}
      lang={other}
      aria-label={other === "en" ? "Switch to English" : "Passer en français"}
      className={`inline-flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border-2 px-3.5 text-[14px] font-bold backdrop-blur ${look} ${className}`}
    >
      {other === "en" ? "English" : "Français"}
    </button>
  );
}

/** Statut d'une commande, dans la langue du visiteur. */
export const ORDER_STATUS_TEXT: Record<OrderStatus, [fr: string, en: string]> = {
  pending_payment: ["En attente de paiement", "Waiting for payment"],
  received: ["Payée", "Paid"],
  pay_on_site: ["À payer sur place", "Pay at pickup"],
  preparing: ["En préparation", "Being prepared"],
  ready: ["Prête", "Ready"],
  delivered: ["Récupérée", "Picked up"],
  cancelled: ["Annulée", "Cancelled"],
  refunded: ["Remboursée", "Refunded"],
};

/** Type de vendeur, dans la langue du visiteur. */
export const KIND_TEXT: Record<"maquis" | "stand" | "restaurant" | "hotel", [fr: string, en: string]> = {
  maquis: ["Maquis", "Maquis (local eatery)"],
  stand: ["Stand", "Food stall"],
  restaurant: ["Restaurant", "Restaurant"],
  hotel: ["Hébergement", "Accommodation"],
};
