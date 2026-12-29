import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { inPlace, money } from "@/lib/format";
import { cityLink, inRegion, REGION, type Listing } from "@/lib/links";
import { aboutCity, crumbsLd, listLd, neighbours } from "@/lib/seo";
import type { Partner } from "@/lib/types";
import { JsonLd } from "./JsonLd";

const PILL = "press flex min-h-11 items-center rounded-full bg-white px-4 text-base font-bold text-forest shadow-card hover:bg-forest hover:text-white";

/** Bas d'une liste : la ville en deux phrases, comment réserver ou commander, et les villes voisines. */
export function CityAbout({ path, slug, name, list }: { path: Listing; slug: string; name: string; list: Partner[] }) {
  const hotels = path === "/hotels";
  const at = inPlace(name);
  const prices = list.flatMap((p) => p.price_from ?? []);
  const near = neighbours(slug).slice(0, 4);
  const title = hotels ? `Hôtels ${at}` : `Restaurants ${at}`;

  return (
    <section aria-labelledby="ville" className="flex flex-col gap-6 px-5 pt-12 lg:mx-auto lg:w-full lg:max-w-6xl lg:px-8 lg:pt-20">
      <JsonLd data={[crumbsLd([["Accueil", "/"], [title, cityLink(path, slug)]]), ...(list.length ? [listLd(path, list)] : [])]} />
      <div className="flex max-w-prose flex-col gap-3 text-base leading-relaxed">
        <h2 id="ville" className="font-display text-xl text-balance lg:text-2xl">{hotels ? `Réserver un hôtel ${at}` : `Où manger ${at}`}</h2>
        <p>{aboutCity(slug, name)}</p>
        {hotels ? (
          <p>
            {prices.length > 0 && <>Les chambres commencent à {money(Math.min(...prices))} FCFA la nuit. </>}
            Choisissez vos dates et votre chambre, puis payez par MTN MoMo ou Moov Money. Vous recevez un reçu PDF, utile pour les frais de mission.
          </p>
        ) : (
          <p>Choisissez vos plats dans le menu, puis payez par Mobile Money ou sur place. Vous retirez votre commande avec un numéro ; certaines adresses livrent à l&apos;hôtel.</p>
        )}
      </div>
      <nav aria-label="Voir aussi" className="flex flex-col gap-2.5">
        <span className="text-base font-bold">Voir aussi</span>
        <ul className="flex flex-wrap gap-2">
          <Item href={cityLink(hotels ? "/restaurants" : "/hotels", slug)}>{hotels ? "Restaurants" : "Hôtels"} {at}</Item>
          {near.map((c) => (
            <Item key={c.slug} href={cityLink(path, c.slug)}>{hotels ? "Hôtels" : "Restaurants"} {inPlace(c.name)}</Item>
          ))}
          {inRegion(slug) && <Item href={cityLink(path, REGION)}>Tout l&apos;Atacora</Item>}
          {slug === "ouidah" && <Item href="/vodun-days">Vodun Days</Item>}
        </ul>
      </nav>
    </section>
  );
}

function Item({ href, children }: { href: Route; children: ReactNode }) {
  return <li><Link href={href} className={PILL}>{children}</Link></li>;
}
