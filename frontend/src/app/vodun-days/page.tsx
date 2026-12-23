import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { cityGuide } from "@/lib/api";
import { money } from "@/lib/format";
import { SITE_URL } from "@/lib/site";
import type { GuidePlace, Landmark } from "@/lib/types";
import { BottomNav } from "@/components/BottomNav";
import { Logo } from "@/components/Logo";
import { Band } from "./Band";
import { NearbySearch } from "./NearbySearch";

/**
 * Page publique « Vodun Days à Ouidah » (2 au 9 janvier 2027), partagée par QR code.
 *
 * Ambiance festival (palette et titres inspirés des Vodun Days) sans reprendre l'identité de
 * l'organisateur : pas de logo, de photo ni de motif officiels, et un lien vers le site officiel.
 * Toujours pensée pour un réseau 3G saturé : rendue côté serveur, sans image ni JavaScript
 * nécessaire (filtre et partage sont des liens). Données mises en cache 5 minutes.
 */
const CITY = "ouidah";
const TITLE = "Vodun Days à Ouidah : manger et dormir à pied du festival";
const DESCRIPTION = "Du 2 au 9 janvier 2027 : hôtels, auberges, restaurants et maquis de Ouidah, avec la distance à pied jusqu'à la plage et au centre historique.";
const OFFICIAL_SITE = "https://vodundays.bj/";
const START = "2027-01-02";
const END = "2027-01-09";
const POSTER = "font-poster";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { title: TITLE, description: DESCRIPTION, type: "website", locale: "fr_FR" },
};

type Filter = "tout" | "hebergement" | "restauration";
const FILTERS: [Filter, string][] = [["tout", "Tout"], ["hebergement", "Hébergement"], ["restauration", "Restauration"]];
const TYPE_LABEL: Record<GuidePlace["type"], string> = { hotel: "Hébergement", restaurant: "Restaurant", maquis: "Maquis", stand: "Stand" };

export default function VodunDaysPage({ searchParams }: PageProps<"/vodun-days">) {
  return (
    <main className="mx-auto min-h-dvh max-w-3xl bg-cream text-ink">
      {/* En-tête statique, pré-rendu : s'affiche tout de suite, même sur un réseau lent */}
      <header className="relative isolate overflow-hidden px-5 pt-5 pb-8 text-cream">
        {/* Photo du festival (Wikimedia Commons, crédits sur /credits-photos) sous un voile vert nuit */}
        {/* eslint-disable-next-line @next/next/no-img-element -- image locale compressée */}
        <img src="/images/vodun-2.jpg" alt="" fetchPriority="high" className="absolute inset-0 -z-20 size-full object-cover" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgb(15_44_34/0.7)_0%,rgb(15_44_34/0.88)_50%,rgb(15_44_34/0.98)_100%)]" />
        <Link href="/" aria-label="Tripizi, accueil" className="flex w-fit">
          <Logo tone="light" className="h-9 w-auto" />
        </Link>
        <p className="mt-8 inline-flex rounded-full bg-sun px-3 py-1 text-[14px] font-extrabold text-night">2 – 9 janvier 2027 · Ouidah</p>
        <h1 className={`mt-3 text-[2.5rem] leading-[1.02] sm:text-6xl ${POSTER}`}>
          Vodun Days&nbsp;:
          <br />
          <span className="text-clay-light">manger et dormir</span>
          <br />à pied du festival
        </h1>
        <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-cream/85">
          Cérémonies, danses et concerts envahissent Ouidah. Le centre-ville risque d&apos;être réservé aux piétons :
          trouvez les vendeurs de repas autour de vous, commandez, et récupérez votre plat avec votre numéro de retrait.
        </p>
        <Suspense fallback={null}>
          <Countdown />
        </Suspense>
      </header>
      <Band />

      {/* Repas à emporter autour du visiteur : la recherche s'ouvre directement, centrée sur Ouidah */}
      <NearbySearch city={CITY} />

      <h2 className={`px-5 pt-8 pb-1 text-2xl leading-tight tracking-[0.01em] ${POSTER}`}>Où dormir à Ouidah, et toutes les adresses</h2>

      <Suspense fallback={<p className="px-5 py-6 text-[15px] text-muted">Chargement des établissements…</p>}>
        <Guide searchParams={searchParams} />
      </Suspense>

      <footer className="mt-10 bg-night pb-10 text-cream">
        <Band flip />
        <div className="flex flex-col gap-4 px-5 pt-7">
          <p className={`text-2xl leading-tight tracking-[0.01em] ${POSTER}`}>Partagez la page aux visiteurs</p>
          <div className="flex flex-wrap gap-2.5 text-sm font-semibold">
            <a className="rounded-full bg-sun px-4 py-2.5 text-night" href={`https://wa.me/?text=${encodeURIComponent(`${TITLE} : ${SITE_URL}/vodun-days`)}`}>
              Partager sur WhatsApp
            </a>
            <Link className="rounded-full border-2 border-cream/30 px-4 py-2 text-cream" href="/vodun-days/affiche">Affiche avec QR code</Link>
          </div>
          <p className="text-sm text-cream/70">
            Programme officiel, lieux des cérémonies et billetterie :{" "}
            <a href={OFFICIAL_SITE} className="font-semibold text-sun underline underline-offset-2">vodundays.bj</a>.
            Tripizi n&apos;est pas l&apos;organisateur des Vodun Days.{" "}
            <Link href="/credits-photos" className="underline underline-offset-2">Crédits photos</Link>.
          </p>
        </div>
      </footer>
      <BottomNav />
    </main>
  );
}

/** « J-13 », « Le festival a commencé » ou « Édition terminée », à la demande (heure du Bénin). */
async function Countdown() {
  await connection(); // date du jour : calculée à chaque requête, jamais figée au pré-rendu
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Porto-Novo" }).format(new Date());
  const days = Math.round((Date.parse(START) - Date.parse(today)) / 86_400_000);
  const ended = today > END;
  const label = ended ? "Édition 2027 terminée" : days > 0 ? `J-${days}` : "Le festival a commencé";

  return (
    <p className={`relative mt-6 flex items-baseline gap-2 ${POSTER}`}>
      <span className="text-5xl leading-none text-sun">{label}</span>
      {!ended && days > 0 && <span className="text-lg tracking-wide text-cream/80">avant l&apos;ouverture</span>}
    </p>
  );
}

async function Guide({ searchParams }: Pick<PageProps<"/vodun-days">, "searchParams">) {
  const q = await searchParams;
  const filter: Filter = q.type === "hebergement" || q.type === "restauration" ? q.type : "tout";
  const guide = await cityGuide(CITY);
  // Réponse inattendue de l'API : liste vide plutôt qu'une page en erreur
  const places = (Array.isArray(guide?.partners) ? guide.partners : [])
    .filter((p) => filter === "tout" || p.category === filter)
    // Les repas sont déjà listés au-dessus (« Manger autour de moi ») : l'hébergement passe en tête
    .sort((a, b) => Number(b.category === "hebergement") - Number(a.category === "hebergement"));
  const landmarks = Array.isArray(guide?.landmarks) ? guide.landmarks : [];

  return (
    <>
      <nav aria-label="Filtrer" className="sticky top-0 z-10 flex gap-2 overflow-x-auto bg-cream/95 px-4 py-3 backdrop-blur">
        {FILTERS.map(([value, label]) => (
          <Link
            key={value}
            href={value === "tout" ? "/vodun-days" : `/vodun-days?type=${value}`}
            aria-current={filter === value ? "page" : undefined}
            className={`shrink-0 rounded-full px-4 py-2 text-[17px] tracking-wide ${POSTER} ${
              filter === value ? "bg-night text-sun" : "border-2 border-night/15 bg-white text-night"
            }`}
            scroll={false}
          >
            {label}
          </Link>
        ))}
      </nav>

      {landmarks.length > 0 && (
        <p className="px-5 pb-3 text-sm text-muted">
          Temps à pied jusqu&apos;à :{" "}
          {landmarks.map((l, i) => (
            <span key={l.id}>
              {i > 0 && " · "}
              <strong className="text-night">{l.name}</strong>
            </span>
          ))}
        </p>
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
        <p className="mt-5 px-5 text-[13px] text-muted">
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
  const nearest = place.distances.length ? place.distances.reduce((a, b) => (b.walk_minutes < a.walk_minutes ? b : a)) : null;

  return (
    <li className="overflow-hidden rounded-[18px] border-2 border-night/8 bg-white text-ink">
      <div className="flex items-stretch">
        {/* Temps de marche vers le lieu le plus proche : l'information clé, en grand.
            Masqué tant qu'aucun lieu de référence n'est saisi dans l'admin. */}
        {landmarks.length > 0 && (
        <div className={`flex w-20 shrink-0 flex-col items-center justify-center px-2 py-3 text-center ${nearest ? "bg-lagoon text-cream" : "bg-sand text-muted"}`}>
          {nearest ? (
            <>
              <span className="font-poster text-[2rem] leading-none">{nearest.walk_minutes}</span>
              <span className="text-[13px] font-semibold tracking-wide uppercase">min à pied</span>
            </>
          ) : (
            <span className="text-[13px] font-semibold">{place.located ? "—" : "GPS à venir"}</span>
          )}
        </div>
        )}

        <div className="min-w-0 flex-1 p-3.5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className={`text-[1.35rem] leading-tight tracking-[0.01em] ${POSTER}`}>{place.name}</h2>
              <p className="text-[13px] text-muted">
                {TYPE_LABEL[place.type]}
                {place.district && ` · ${place.district}`}
              </p>
            </div>
            {place.price_from != null && (
              <p className="shrink-0 text-right text-[13px] text-muted">
                dès <span className="block font-poster text-xl leading-none text-flame">{money(place.price_from)} F</span>
              </p>
            )}
          </div>

          {place.distances.length > 0 ? (
            <ul className="mt-2 flex flex-col gap-0.5 text-[13px]">
              {place.distances.map((d) => (
                <li key={d.landmark_id}>
                  <strong>{d.walk_minutes} min</strong> ({d.walk_meters >= 1000 ? `${(d.walk_meters / 1000).toLocaleString("fr-FR")} km` : `${d.walk_meters} m`}) de{" "}
                  {landmarks.find((l) => l.id === d.landmark_id)?.name}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-[13px] text-muted">{place.address ?? "Distance pas encore renseignée."}</p>
          )}

          <div className="mt-3 flex flex-wrap gap-2 text-sm font-semibold">
            <Link href={href} className="rounded-full bg-lagoon px-4 py-2 text-white">{place.category === "hebergement" ? "Voir et réserver" : "Voir le menu"}</Link>
            {place.phone && <a href={`tel:${place.phone}`} className="rounded-full bg-sand px-4 py-2">Appeler</a>}
            {whatsapp && <a href={`https://wa.me/${whatsapp}`} className="rounded-full bg-sand px-4 py-2">WhatsApp</a>}
          </div>
        </div>
      </div>
    </li>
  );
}
