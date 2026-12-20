import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { cityGuide } from "@/lib/api";
import { money } from "@/lib/format";
import { SITE_URL } from "@/lib/site";
import type { GuidePlace, Landmark } from "@/lib/types";

/**
 * Page publique « Vodun Days à Ouidah » (2 au 9 janvier 2027), partagée par QR code.
 *
 * Pensée pour un réseau 3G saturé : rendue côté serveur, sans image ni JavaScript nécessaire
 * (le filtre est un lien, le partage un lien WhatsApp). Données mises en cache 5 minutes.
 */
const CITY = "ouidah";
const TITLE = "Vodun Days à Ouidah : où dormir et manger";
const DESCRIPTION = "Du 2 au 9 janvier 2027 : hôtels, auberges, restaurants et maquis de Ouidah, avec la distance à pied jusqu'à la plage et au centre historique.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { title: TITLE, description: DESCRIPTION, type: "website", locale: "fr_FR" },
};

type Filter = "tout" | "hebergement" | "restauration";
const FILTERS: [Filter, string][] = [["tout", "Tout"], ["hebergement", "Hébergement"], ["restauration", "Restauration"]];
const TYPE_LABEL: Record<GuidePlace["type"], string> = { hotel: "Hébergement", restaurant: "Restaurant", maquis: "Maquis" };

export default function VodunDaysPage({ searchParams }: PageProps<"/vodun-days">) {
  return (
    <main className="mx-auto min-h-dvh max-w-3xl bg-sand pb-12">
      {/* En-tête statique, pré-rendu : s'affiche tout de suite, même sur un réseau lent */}
      <header className="bg-forest px-5 pt-8 pb-6 text-white">
        <p className="text-sm font-semibold tracking-wide text-[#F0C9A8] uppercase">2 – 9 janvier 2027 · Ouidah</p>
        <h1 className="mt-1 font-display text-2xl leading-tight font-semibold sm:text-3xl">Vodun Days : où dormir et manger à pied du festival</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-white/85">
          Pendant les Vodun Days, Ouidah accueille cérémonies, danses et concerts. Le centre-ville risque d&apos;être réservé aux piétons :
          choisissez un hébergement et des repas à distance de marche. Réservation et paiement Mobile Money en ligne.
        </p>
      </header>
      <Suspense fallback={<p className="px-5 py-6 text-[15px] text-muted">Chargement des établissements…</p>}>
        <Guide searchParams={searchParams} />
      </Suspense>
      <footer className="mt-6 px-5">
        <a
          className="inline-block rounded-full bg-white px-4 py-2 text-sm font-semibold text-forest"
          href={`https://wa.me/?text=${encodeURIComponent(`${TITLE} : ${SITE_URL}/vodun-days`)}`}
        >
          Partager sur WhatsApp
        </a>
      </footer>
    </main>
  );
}

async function Guide({ searchParams }: Pick<PageProps<"/vodun-days">, "searchParams">) {
  const q = await searchParams;
  const filter: Filter = q.type === "hebergement" || q.type === "restauration" ? q.type : "tout";
  const guide = await cityGuide(CITY);
  // Réponse inattendue de l'API : liste vide plutôt qu'une page en erreur
  const places = (Array.isArray(guide?.partners) ? guide.partners : []).filter((p) => filter === "tout" || p.category === filter);
  const landmarks = Array.isArray(guide?.landmarks) ? guide.landmarks : [];

  return (
    <>
      <nav aria-label="Filtrer" className="sticky top-0 z-10 flex gap-2 overflow-x-auto bg-sand/95 px-4 py-3 backdrop-blur">
        {FILTERS.map(([value, label]) => (
          <Link
            key={value}
            href={value === "tout" ? "/vodun-days" : `/vodun-days?type=${value}`}
            aria-current={filter === value ? "page" : undefined}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${filter === value ? "bg-forest text-white" : "bg-white text-ink"}`}
            scroll={false}
          >
            {label}
          </Link>
        ))}
      </nav>

      {landmarks.length > 0 && (
        <p className="px-5 pb-3 text-sm text-muted">Distances à pied jusqu&apos;à : <strong className="text-ink">{landmarks.map((l) => l.name).join(" · ")}</strong></p>
      )}

      {!guide ? (
        <p className="mx-4 rounded-[18px] bg-white p-5 text-[15px]">Les établissements de Ouidah arrivent bientôt. Revenez dans quelques heures.</p>
      ) : places.length === 0 ? (
        <p className="mx-4 rounded-[18px] bg-white p-5 text-[15px]">Aucun établissement dans cette catégorie pour l&apos;instant.</p>
      ) : (
        <ul className="flex flex-col gap-3 px-4">
          {places.map((p) => <Place key={p.id} place={p} landmarks={landmarks} />)}
        </ul>
      )}

      {guide && landmarks.length > 0 && (
        <p className="mt-6 px-5 text-sm text-muted">
          Temps à pied estimés : distance à vol d&apos;oiseau majorée de {Math.round((guide.walk.detour_factor - 1) * 100)} % pour les rues,
          à {(guide.walk.meters_per_minute * 60) / 1000} km/h. Comptez plus en cas de foule.
        </p>
      )}
    </>
  );
}

function Place({ place, landmarks }: { place: GuidePlace; landmarks: Landmark[] }) {
  const href = place.category === "hebergement" ? `/hotels/${place.slug}` : `/restaurants/${place.slug}`;
  const whatsapp = place.whatsapp?.replace(/\D/g, "");

  return (
    <li className="rounded-[18px] bg-white p-4 text-ink">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[17px] leading-snug font-semibold">{place.name}</h2>
          <p className="text-[13px] text-muted">
            {TYPE_LABEL[place.type]}
            {place.district && ` · ${place.district}`}
          </p>
        </div>
        {place.price_from != null && (
          <p className="shrink-0 text-right text-[13px] text-muted">dès <span className="block text-[15px] font-semibold text-ink">{money(place.price_from)} F</span></p>
        )}
      </div>

      {place.distances.length > 0 ? (
        <ul className="mt-3 flex flex-col gap-1">
          {place.distances.map((d) => (
            <li key={d.landmark_id} className="flex items-baseline gap-2 text-[14px]">
              <span aria-hidden>🚶</span>
              <span>
                <strong>{d.walk_minutes} min</strong> à pied ({d.walk_meters >= 1000 ? `${(d.walk_meters / 1000).toLocaleString("fr-FR")} km` : `${d.walk_meters} m`})
                {" "}de {landmarks.find((l) => l.id === d.landmark_id)?.name}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-[13px] text-muted">{place.address ?? "Distance pas encore renseignée."}</p>
      )}

      <div className="mt-3 flex flex-wrap gap-2 text-sm font-semibold">
        <Link href={href} className="rounded-full bg-forest px-4 py-2 text-white">{place.category === "hebergement" ? "Voir et réserver" : "Voir le menu"}</Link>
        {place.phone && <a href={`tel:${place.phone}`} className="rounded-full bg-sand px-4 py-2">Appeler</a>}
        {whatsapp && <a href={`https://wa.me/${whatsapp}`} className="rounded-full bg-sand px-4 py-2">WhatsApp</a>}
      </div>
    </li>
  );
}
