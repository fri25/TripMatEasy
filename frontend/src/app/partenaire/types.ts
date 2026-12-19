export interface PartnerBooking {
  id: number;
  reference: string;
  check_in: string;
  check_out: string;
  nights: number;
  rooms: number;
  total_amount: number;
  guest_name: string | null;
  guest_phone: string | null;
  status: string;
  group_booking_id: number | null;
  checked_in_at: string | null;
  room_type: { id: number; name: string };
  created_at: string;
}

export interface PartnerOrder {
  id: number;
  reference: string;
  fulfillment: "delivery" | "pickup";
  total_amount: number;
  note: string | null;
  status: string;
  status_changed_at: string | null;
  created_at: string;
  items: { id: number; name: string; quantity: number; total: number }[];
}

export interface PartnerPayout {
  id: number;
  gross_amount: number;
  commission_amount: number;
  commission_rate: string;
  net_amount: number;
  status: string;
  release_on: string | null;
  payout_phone: string;
  sent_at: string | null;
  created_at: string;
  last_error: string | null;
}

export interface PayoutsResponse {
  totals: { gross: number; commission: number; net: number };
  payouts: import("@/lib/dashboard").Paginated<PartnerPayout>;
}

/** Étape suivante d'une commande (reçue → en préparation → prête → livrée). */
export const NEXT_ORDER_STEP: Record<string, [string, string] | undefined> = {
  received: ["preparing", "Commencer la préparation"],
  preparing: ["ready", "Marquer prête"],
  ready: ["delivered", "Marquer livrée"],
};
