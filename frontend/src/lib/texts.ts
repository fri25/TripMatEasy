import type { OrderStatus } from "./types";

/*
 * Libellés bilingues (français, anglais) partagés par les pages serveur et les composants
 * du navigateur. Pas de "use client" ici : un composant serveur qui importe une valeur d'un
 * module client ne reçoit qu'une référence, pas la valeur.
 */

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
