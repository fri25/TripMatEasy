// Types partagés avec l'API Laravel (/api/v1). Montants en FCFA, entiers.

export type PartnerType = "hotel" | "restaurant" | "maquis" | "stand";

export interface Amenity {
  id: number;
  code: "air_conditioning" | "generator" | "wifi" | "parking" | string;
  label: string;
}

export interface Photo {
  id: number;
  path: string;
  alt: string | null;
}

export interface RoomType {
  id: number;
  name: string;
  description: string | null;
  capacity: number;
  price_per_night: number;
  available_rooms?: number;
  photos?: Photo[];
}

export interface MenuItem {
  id: number;
  name: string;
  description: string | null;
  price: number;
  menu_category_id: number | null;
  photos?: Photo[];
}

export interface MenuCategory {
  id: number;
  name: string;
  items: MenuItem[];
}

export interface Review {
  id: number;
  rating: number;
  comment: string | null;
  user: { id: number; name: string | null } | null;
  created_at: string;
}

export interface Partner {
  id: number;
  slug: string;
  type: PartnerType;
  name: string;
  description: string | null;
  district: string | null;
  address?: string | null;
  latitude?: string | number | null;
  longitude?: string | number | null;
  phone: string;
  whatsapp: string | null;
  opening_hours: Record<string, [string, string][]> | null;
  /** Interrupteur Ouvert / Fermé du vendeur */
  is_open?: boolean;
  delivers_to_hotel: boolean;
  delivery_fee: number;
  rating_avg: string;
  reviews_count: number;
  verified_at: string | null;
  amenities?: Amenity[];
  photos?: Photo[];
  room_types?: RoomType[];
  menu_categories?: MenuCategory[];
  reviews?: Review[];
  price_from?: number;
  updated_at?: string;
  city?: City;
}

export interface City {
  id: number;
  name: string;
  slug: string;
}

export type BookingStatus = "pending_payment" | "paid" | "confirmed" | "cancelled" | "completed" | "refunded" | "to_refund";
export type OrderStatus = "pending_payment" | "received" | "pay_on_site" | "preparing" | "ready" | "delivered" | "cancelled" | "refunded";

export interface Booking {
  id: number;
  reference: string;
  check_in: string;
  check_out: string;
  nights: number;
  rooms: number;
  total_amount: number;
  status: BookingStatus;
  guest_name?: string | null;
  checked_in_at?: string | null;
  partner: Pick<Partner, "id" | "name" | "slug"> & Partial<Partner> & { address?: string | null; district?: string | null };
  room_type: Pick<RoomType, "id" | "name">;
  /** Paiement confirmé (preuve à présenter à l'hôtel) et son reçu. */
  payments?: { id: number; reference: string; amount: number; method: string; paid_at: string | null; receipt: { number: string } | null }[];
}

export interface Order {
  id: number;
  reference: string;
  fulfillment: "delivery" | "pickup";
  payment_mode: "online" | "on_site";
  /** Numéro de retrait court, unique par vendeur et par jour (ex. A-042) */
  pickup_code: string | null;
  subtotal: number;
  delivery_fee: number;
  service_fee: number;
  total_amount: number;
  status: OrderStatus;
  status_label: string;
  expires_at: string | null;
  ready_at: string | null;
  cancellation_reason: string | null;
  created_at: string;
  partner: Pick<Partner, "id" | "name" | "slug"> & Partial<Pick<Partner, "phone" | "whatsapp" | "district" | "address" | "latitude" | "longitude">>;
  items: { id: number; name: string; quantity: number; total: number }[];
  payments?: { reference: string; status: Payment["status"]; refund_required_at: string | null }[];
}

export type PaymentMethod = "mtn_momo" | "moov_money" | "card";

export interface Payment {
  reference: string;
  status: "pending" | "approved" | "declined" | "cancelled" | "refunded" | "failed";
  amount: number;
  paid_at: string | null;
  /** Carte : page de paiement sécurisée de l'agrégateur vers laquelle rediriger le client. */
  checkout_url?: string | null;
}

export interface User {
  id: number;
  name: string | null;
  phone: string;
  role: "agent" | "partner" | "structure_manager" | "admin";
  job_title: string | null;
  structure: { id: number; name: string } | null;
}

export interface DocumentItem {
  id: number;
  number: string;
  type: "receipt" | "quote" | "invoice";
  amount: number;
  issued_at: string;
}

/** Guide d'une ville pour un évènement (GET /cities/{slug}/guide, page /vodun-days). */
export interface Landmark {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
}

export interface GuidePlace {
  id: number;
  name: string;
  slug: string;
  type: PartnerType;
  category: "hebergement" | "restauration";
  district: string | null;
  address: string | null;
  phone: string | null;
  whatsapp: string | null;
  price_from: number | null;
  rating_avg: number;
  located: boolean;
  distances: { landmark_id: number; meters: number; walk_meters: number; walk_minutes: number }[];
  nearest_walk_minutes: number | null;
}

export interface CityGuide {
  city: { name: string; slug: string };
  landmarks: Landmark[];
  partners: GuidePlace[];
  walk: { detour_factor: number; meters_per_minute: number };
  generated_at: string;
}

/** Recherche « autour de moi » (GET /nearby) */
export type NearbyPlace = {
  id: number;
  name: string;
  slug: string;
  type: Exclude<PartnerType, "hotel">;
  type_label: string;
  district: string | null;
  is_open: boolean;
  latitude: number;
  longitude: number;
  distance_m: number;
  walk_meters: number;
  walk_minutes: number;
  price_from: number | null;
  dishes: { name: string; price: number }[];
  photo: string | null;
  rating_avg: number;
};

export type NearbyResponse = { center: { lat: number; lng: number }; radius: number; partners: NearbyPlace[] };

export type Zone = { id: number; name: string; latitude: number; longitude: number };
