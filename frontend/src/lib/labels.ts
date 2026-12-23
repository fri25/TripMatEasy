// Libellés français et ton visuel des statuts renvoyés par l'API

export type Tone = "good" | "warning" | "critical" | "neutral" | "info";

type StatusMap = Record<string, [label: string, tone: Tone]>;

export const BOOKING_STATUS: StatusMap = {
  pending_payment: ["À payer", "neutral"],
  paid: ["À confirmer", "warning"],
  confirmed: ["Confirmée", "good"],
  completed: ["Séjour terminé", "info"],
  cancelled: ["Annulée", "critical"],
  refunded: ["Remboursée", "neutral"],
  to_refund: ["À rembourser", "critical"],
};

export const ORDER_STATUS: StatusMap = {
  pending_payment: ["À payer", "neutral"],
  received: ["Payée", "warning"],
  pay_on_site: ["À payer sur place", "warning"],
  preparing: ["En préparation", "info"],
  ready: ["Prête", "info"],
  delivered: ["Récupérée / livrée", "good"],
  cancelled: ["Annulée", "critical"],
  refunded: ["Remboursée", "neutral"],
};

export const PAYMENT_STATUS: StatusMap = {
  pending: ["En attente", "neutral"],
  approved: ["Approuvé", "good"],
  declined: ["Refusé", "critical"],
  cancelled: ["Annulé", "neutral"],
  refunded: ["Remboursé", "neutral"],
  failed: ["Échec technique", "critical"],
};

export const PAYOUT_STATUS: StatusMap = {
  on_hold: ["Programmé", "info"],
  pending: ["En attente", "neutral"],
  processing: ["En cours", "info"],
  sent: ["Versé", "good"],
  failed: ["Échec", "critical"],
  cancelled: ["Annulé", "neutral"],
};

/** Ce qu'attend un reversement programmé (payouts.release_on). */
export const PAYOUT_RELEASE: Record<string, string> = {
  checkin: "à l'arrivée du client",
  checkout: "au départ du client",
  delivered: "à la livraison du repas",
};

export const PARTNER_STATUS: StatusMap = {
  prospect: ["Prospect (pas encore accepté)", "neutral"],
  pending: ["En attente de vérification", "warning"],
  active: ["Actif", "good"],
  suspended: ["Suspendu", "critical"],
};

export const REVIEW_STATUS: StatusMap = {
  published: ["Publié", "good"],
  hidden: ["Masqué", "neutral"],
};

export const PARTNER_TYPE: Record<string, string> = { hotel: "Hôtel", restaurant: "Restaurant", maquis: "Maquis", stand: "Stand" };

export const PAYMENT_METHOD: Record<string, string> = { mtn_momo: "MTN MoMo", moov_money: "Moov Money", bank_transfer: "Virement", card: "Carte bancaire" };

export const MEAL_PLAN: Record<string, string> = { breakfast: "Petit-déjeuner", lunch: "Déjeuner", dinner: "Dîner" };

export const PAYABLE_TYPE: Record<string, string> = { booking: "Réservation", order: "Commande", group_booking: "Mission de groupe" };
