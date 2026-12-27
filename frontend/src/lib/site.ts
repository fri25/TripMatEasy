/** Adresse publique du site, pour les liens partagés (WhatsApp, QR code). */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://tripmateasy.eflex.app").replace(/\/$/, "");

/** Numéro WhatsApp de l'équipe (SUPPORT_WHATSAPP au déploiement), au format international, chiffres seuls. */
const SUPPORT_WHATSAPP = (process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP ?? "").replace(/\D/g, "");

/** Lien WhatsApp vers l'équipe Tripizi, avec un message déjà écrit. */
export const supportLink = (message: string) => `https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(message)}`;
