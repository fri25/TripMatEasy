import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { cityLink, inRegion, REGION, type Listing } from "@/lib/links";
import { stock } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import type { Partner } from "@/lib/types";

/**
 * Plan du site : pages fixes, villes qui ont au moins un établissement, et chaque fiche. Une ville ou une fiche
 * ajoutée dans l'admin y entre toute seule, en une heure au plus. API en panne : erreur, et Google garde l'ancien plan.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection(); // l'API n'existe pas pendant la construction du site
  const cities = await stock();
  const latest = (list: Partner[]) => list.map((p) => p.updated_at).filter(Boolean).sort().at(-1);
  const pages = (path: Listing, pick: (c: (typeof cities)[number]) => Partner[]): MetadataRoute.Sitemap => {
    const filled = cities.map((c) => ({ slug: c.slug, list: pick(c) })).filter((c) => c.list.length);
    const region = filled.filter((c) => inRegion(c.slug)).flatMap((c) => c.list);
    return [
      ...(region.length ? [{ slug: REGION, list: region }] : []),
      ...filled,
    ].map((c) => ({ url: `${SITE_URL}${cityLink(path, c.slug)}`, lastModified: latest(c.list) }))
      .concat(filled.flatMap((c) => c.list).map((p) => ({ url: `${SITE_URL}${path}/${p.slug}`, lastModified: p.updated_at })));
  };

  return [
    ...["", "/vodun-days", "/autour", "/aide", "/aide/guide"].map((path) => ({ url: `${SITE_URL}${path}` })),
    ...pages("/hotels", (c) => c.hotels),
    ...pages("/restaurants", (c) => c.eateries),
  ];
}
