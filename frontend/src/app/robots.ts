import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/**
 * Tout est lisible. Les pages privées portent « noindex » : les bloquer ici empêcherait Google de le lire.
 */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/" }, sitemap: `${SITE_URL}/sitemap.xml` };
}
