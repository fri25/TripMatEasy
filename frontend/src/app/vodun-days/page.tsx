import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { cityGuide } from "@/lib/api";
import { money } from "@/lib/format";
import { SITE_URL } from "@/lib/site";
import type { GuidePlace, Landmark } from "@/lib/types";
import { BottomNav } from "@/components/BottomNav";
import { ArrowIcon, PhoneIcon } from "@/components/icons";
import { Logo } from "@/components/Logo";
import { FORWARD, Screen } from "@/components/motion/Screen";
import { RING, THREAD } from "@/components/motion/Thread";
import { TopNav } from "@/components/TopNav";
import { CTA } from "@/components/ui";
import { LangSwitch, T } from "@/lib/lang";
import { KIND_TEXT } from "@/lib/texts";
import { Band, Raffia } from "./Band";
import { NearbySearch } from "./NearbySearch";

/**
 * Page publique « Vodun Days à Ouidah » (2 au 9 janvier 2027), partagée par QR code.
 *
 * Ambiance festival (palette et titres inspirés des Vodun Days) sans reprendre l'identité de
 * l'organisateur : pas de logo, de photo ni de motif officiels, et un lien vers le site officiel.
 * Toujours pensée pour un réseau 3G saturé : rendue côté serveur, lisible sans JavaScript
 * (filtre et partage sont des liens), animée en CSS seulement. Données en cache 5 minutes.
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
const FILTERS: [Filter, string, string][] = [["tout", "Tout", "All"], ["hebergement", "Hébergement", "Stay"], ["restauration", "Restauration", "Food"]];

export default function VodunDaysPage({ searchParams }: PageProps<"/vodun-days">) {
  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-cream text-ink">
      <TopNav />
      <Screen>
        <main>
          {/* En-tête statique, pré-rendu : s'affiche tout de suite, même sur un réseau lent */}
          <header className="relative isolate overflow-hidden bg-night text-cream lg:mx-6 lg:mt-6 lg:rounded-[56px]">
            {/* Photo du festival (Wikimedia Commons, crédits sur /credits-photos) sous un voile vert nuit */}
            <picture className="hero-photo absolute inset-x-0 top-0 -z-20 h-[74vw] max-h-[560px] lg:inset-0 lg:h-full lg:max-h-none">
              <source media="(min-width: 640px)" srcSet="/images/vodun-tete.webp" />
              <img src="/images/vodun-tete-mobile.webp" alt="" fetchPriority="high" className="size-full object-cover" />
            </picture>
            <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-[74vw] max-h-[561px] bg-[linear-gradient(180deg,rgb(15_44_34/0.35)_0%,rgb(15_44_34/0.1)_35%,var(--color-night)_100%)] lg:inset-0 lg:h-full lg:max-h-none lg:bg-[linear-gradient(90deg,rgb(15_44_34/0.97)_0%,rgb(15_44_34/0.82)_45%,rgb(15_44_34/0.15)_100%)]" />
            <Raffia className="absolute! inset-x-0 top-0 -z-10" />

            <div className="flex items-center justify-between gap-3 px-5 pt-[84px] lg:hidden">
              <Link href="/" aria-label="Tripizi, accueil" className="rise flex w-fit">
                <Logo tone="light" draw="vodun" className="h-12 w-auto drop-shadow-[0_2px_10px_rgb(0_0_0/0.5)]" />
              </Link>
              <LangSwitch tone="light" />
            </div>

            <div className="px-5 pt-[34vw] pb-9 sm:pt-[280px] lg:max-w-[46rem] lg:px-16 lg:pt-36 lg:pb-16">
              <p className="rise inline-flex rounded-full bg-sun px-4 py-1.5 text-[15px] font-extrabold text-night [--wait:250ms]"><T fr="2 – 9 janvier 2027 · Ouidah" en="2 – 9 January 2027 · Ouidah" /></p>
              <h1 className={`pt-4 ${POSTER}`}>
                <span className="sr-only">Vodun Days : </span>
                <span aria-hidden className="block text-[min(15.2vw,96px)] leading-[0.92] whitespace-nowrap lg:text-[112px]">
                  {[..."Vodun Days"].map((c, i) => (
                    <span key={i} className="pop inline-block whitespace-pre" style={{ "--i": i, "--wait": "320ms" } as React.CSSProperties}>{c}</span>
                  ))}
                </span>
                <span className="rise block pt-3 text-[26px] leading-[1.12] text-clay-light [--wait:850ms] lg:text-[42px]">
                  <T fr="Manger et dormir à pied du festival" en="Eat and sleep within walking distance" />
                </span>
              </h1>
              <p className="rise max-w-xl pt-4 text-[16px] leading-relaxed text-cream/85 [--wait:950ms] lg:text-lg">
                <T
                  fr="Cérémonies, danses et concerts envahissent Ouidah. Le centre-ville risque d'être réservé aux piétons : trouvez les vendeurs de repas autour de vous, commandez, et récupérez votre plat avec votre numéro de retrait."
                  en="Ceremonies, dances and concerts fill the streets of Ouidah, and the town centre may be closed to cars. Find food sellers around you, order, and pick up your meal with your pickup number."
                />
              </p>
              <Suspense fallback={<div className="h-[116px]" />}>
                <Countdown />
              </Suspense>
              <span className="hidden pt-8 lg:block"><LangSwitch tone="light" /></span>
            </div>
          </header>
          <Band className="mt-3 lg:mx-auto lg:max-w-6xl" />

          <div className="lg:mx-auto lg:max-w-6xl">
            {/* Repas à emporter autour du visiteur : la recherche s'ouvre directement, centrée sur Ouidah */}
            <NearbySearch city={CITY} />

            <h2 className={`reveal px-5 pt-14 pb-2 text-[30px] leading-tight text-balance lg:pt-24 lg:text-5xl ${POSTER}`}><T fr="Où dormir à Ouidah, et toutes les adresses" en="Where to stay in Ouidah, and all places" /></h2>

            <Suspense fallback={<GuideSkeleton />}>
              <Guide searchParams={searchParams} />
            </Suspense>
          </div>

          <footer className="bg-weave-night mt-16 overflow-hidden rounded-t-[40px] text-cream lg:mt-28 lg:rounded-t-[64px]">
            <Raffia />
            <div className="flex flex-col gap-6 px-6 pt-8 pb-12 lg:mx-auto lg:max-w-6xl lg:pt-14 lg:pb-20">
              <p className={`text-[32px] leading-tight text-balance lg:text-6xl ${POSTER}`}><T fr="Partagez la page aux visiteurs" en="Share this page with visitors" /></p>
              <div className="flex flex-wrap gap-3">
                <a className={CTA} href={`https://wa.me/?text=${encodeURIComponent(`${TITLE} : ${SITE_URL}/vodun-days`)}`}>
                  <T fr="Partager sur WhatsApp" en="Share on WhatsApp" />
                </a>
                <Link className="press flex h-14 items-center rounded-full bg-white/12 px-6 text-[16px] font-bold text-cream hover:bg-white/20 hover:text-cream" href="/vodun-days/affiche"><T fr="Affiche avec QR code" en="Poster with QR code" /></Link>
              </div>
              <p className="max-w-2xl text-[15px] leading-relaxed text-cream/75">
                <T fr="Programme officiel, lieux des cérémonies et billetterie :" en="Official programme, ceremony venues and tickets:" />{" "}
                <a href={OFFICIAL_SITE} className="font-bold text-sun underline underline-offset-4 hover:text-sun">vodundays.bj</a>.{" "}
                <T fr="Tripizi n'est pas l'organisateur des Vodun Days." en="Tripizi is not the organiser of Vodun Days." />{" "}
                <Link href="/credits-photos" className="underline underline-offset-4"><T fr="Crédits photos" en="Photo credits" /></Link>.
              </p>
            </div>
          </footer>
        </main>
        <div className="bg-night lg:hidden"><BottomNav /></div>
      </Screen>
    </div>
  );
}

const FESTIVAL_DAYS = Array.from({ length: 8 }, (_, i) => i + 2);

/**
 * Compte à rebours dans la boucle du logo, puis les huit jours du festival enfilés sur le fil :
 * les jours passés se remplissent. Calculé à chaque requête, heure du Bénin.
 */
async function Countdown() {
  await connection(); // date du jour : jamais figée au pré-rendu
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Porto-Novo" }).format(new Date());
  const days = Math.round((Date.parse(START) - Date.parse(today)) / 86_400_000);
  const ended = today > END;
  const current = !ended && days <= 0 ? Number(today.slice(-2)) : 0;
  const [fr, en] = ended
    ? ["Édition 2027 terminée", "2027 edition is over"]
    : days > 0
      ? [`jour${days > 1 ? "s" : ""} avant l'ouverture`, `day${days > 1 ? "s" : ""} to go`]
      : ["Le festival a commencé", "The festival is on"];

  return (
    <div className="rise flex flex-col gap-5 pt-7 [--wait:1050ms]">
      <p className={`flex items-center gap-4 ${POSTER}`}>
        {!ended && days > 0 && (
          <svg viewBox="16 26 368 200" role="img" aria-label={String(days)} className="h-[92px] shrink-0 overflow-visible lg:h-[124px]">
            <path d={THREAD} pathLength="1" fill="none" stroke="var(--color-clay)" strokeWidth="20" strokeLinecap="round" className="draw [--draw:1.5s] [--wait:1100ms]" />
            <text x={RING.x} y={RING.y + 33} textAnchor="middle" fill="var(--color-sun)" className="pop [transform-box:fill-box] [transform-origin:center] text-[92px] font-black [--wait:1800ms]">{days}</text>
          </svg>
        )}
        <span className="max-w-[9em] text-[22px] leading-tight text-cream lg:text-[30px]"><T fr={fr} en={en} /></span>
      </p>
      {!ended && (
        <ol aria-label="2 – 9 janvier" className="relative flex max-w-md justify-between">
          <span aria-hidden className="absolute inset-x-3 top-1/2 h-1 -translate-y-1/2 rounded-full bg-cream/15" />
          {FESTIVAL_DAYS.map((d, i) => (
            <li
              key={d}
              aria-current={d === current ? "date" : undefined}
              className={`pop relative flex size-9 items-center justify-center rounded-full text-[15px] font-extrabold lg:size-11 lg:text-[17px] ${d === current ? "scale-115 bg-sun text-night" : current && d < current ? "bg-clay text-white" : "bg-[#27493d] text-cream"}`}
              style={{ "--i": i, "--wait": "1300ms" } as React.CSSProperties}
            >
              {d}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function GuideSkeleton() {
  return (
    <div className="flex flex-col gap-3 px-4 pt-20 lg:grid lg:grid-cols-2 lg:gap-5" aria-busy="true">
      {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-44 rounded-[30px]" />)}
    </div>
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
      <nav aria-label="Filtrer" className="nav-hidden-scrollbar sticky top-0 z-10 flex gap-2 overflow-x-auto bg-cream/95 px-4 py-3 lg:top-[76px]">
        {FILTERS.map(([value, label, labelEn]) => (
          <Link
            key={value}
            href={value === "tout" ? "/vodun-days" : `/vodun-days?type=${value}`}
            aria-current={filter === value ? "page" : undefined}
            className={`press flex h-12 shrink-0 items-center rounded-full px-5 text-[16px] font-extrabold ${filter === value ? "bg-night text-sun hover:text-sun" : "bg-white text-night shadow-card hover:text-night"}`}
            scroll={false}
          >
            <T fr={label} en={labelEn} />
          </Link>
        ))}
      </nav>

      {landmarks.length > 0 && (
        <p className="px-5 pt-1 pb-4 text-[15px] leading-relaxed text-muted">
          <T fr="Temps à pied jusqu'à :" en="Walking time to:" />{" "}
          {landmarks.map((l, i) => (
            <span key={l.id}>
              {i > 0 && " · "}
              <strong className="text-night">{l.name}</strong>
            </span>
          ))}
        </p>
      )}

      {!guide ? (
        <p className="mx-4 rounded-[28px] bg-white p-6 text-[15px] shadow-card"><T fr="Les établissements de Ouidah arrivent bientôt. Revenez dans quelques heures." en="Places in Ouidah are coming soon. Check back in a few hours." /></p>
      ) : places.length === 0 ? (
        <p className="mx-4 rounded-[28px] bg-white p-6 text-[15px] shadow-card"><T fr="Aucun établissement dans cette catégorie pour l'instant." en="Nothing in this category yet." /></p>
      ) : (
        <ul key={filter} className="flex flex-col gap-3 px-4 lg:grid lg:grid-cols-2 lg:gap-5">
          {places.map((p) => <Place key={p.id} place={p} landmarks={landmarks} />)}
        </ul>
      )}

      {guide && landmarks.length > 0 && (
        <p className="px-5 pt-6 text-[14px] leading-relaxed text-muted">
          <T
            fr={`Temps à pied estimés : distance à vol d'oiseau majorée de ${Math.round((guide.walk.detour_factor - 1) * 100)} % pour les rues, à ${(guide.walk.meters_per_minute * 60) / 1000} km/h. Comptez plus en cas de foule.`}
            en={`Estimated walking times: straight-line distance plus ${Math.round((guide.walk.detour_factor - 1) * 100)}% for streets, at ${(guide.walk.meters_per_minute * 60) / 1000} km/h. Allow more in crowds.`}
          />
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
    <li className="reveal">
      <div className={`flex h-full items-stretch rounded-[30px] bg-white text-ink ${landmarks.length > 0 ? "ticket [--cut:92px]" : "shadow-card"}`}>
        {/* Temps de marche vers le lieu le plus proche : l'information clé, en grand.
            Masqué tant qu'aucun lieu de référence n'est saisi dans l'admin. */}
        {landmarks.length > 0 && (
          <div className={`flex w-[92px] shrink-0 flex-col items-center justify-center gap-1 rounded-l-[30px] px-2 py-4 text-center ${nearest ? "bg-clay text-cream" : "bg-sand text-muted"}`}>
            {nearest ? (
              <>
                <span className="font-poster text-[40px] leading-none">{nearest.walk_minutes}</span>
                <span className="text-[13px] leading-tight font-bold"><T fr="min à pied" en="min walk" /></span>
              </>
            ) : (
              <span className="text-[13px] font-bold">{place.located ? "–" : <T fr="GPS à venir" en="GPS soon" />}</span>
            )}
          </div>
        )}

        <div className="flex min-w-0 flex-1 flex-col gap-2.5 p-4 pl-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-col gap-0.5">
              <h3 className={`text-[20px] leading-tight text-balance ${POSTER}`}>{place.name}</h3>
              <p className="text-[14px] text-muted">
                <T fr={KIND_TEXT[place.type][0]} en={KIND_TEXT[place.type][1]} />
                {place.district && ` · ${place.district}`}
              </p>
            </div>
            {place.price_from != null && (
              <p className="shrink-0 text-right text-[13px] text-muted">
                <T fr="dès" en="from" /> <span className="block font-poster text-[20px] leading-none text-clay">{money(place.price_from)} F</span>
              </p>
            )}
          </div>

          {place.distances.length > 0 ? (
            <ul className="flex flex-col gap-0.5 text-[14px]">
              {place.distances.map((d) => (
                <li key={d.landmark_id}>
                  <strong>{d.walk_minutes} min</strong> ({d.walk_meters >= 1000 ? `${(d.walk_meters / 1000).toLocaleString("fr-FR")} km` : `${d.walk_meters} m`}) <T fr="de" en="from" />{" "}
                  {landmarks.find((l) => l.id === d.landmark_id)?.name}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[14px] text-muted">{place.address ?? <T fr="Distance pas encore renseignée." en="Distance not known yet." />}</p>
          )}

          <div className="mt-auto flex flex-wrap gap-2 pt-1 text-[15px] font-bold">
            <Link href={href} transitionTypes={FORWARD} className="press group flex h-11 items-center gap-1.5 rounded-full bg-forest px-4 text-white hover:text-white">
              {place.category === "hebergement" ? <T fr="Voir et réserver" en="View and book" /> : <T fr="Voir le menu" en="See the menu" />}
              <ArrowIcon size={16} className="transition-transform duration-300 ease-soft group-hover:translate-x-0.5" />
            </Link>
            {place.phone && <a href={`tel:${place.phone}`} className="press flex h-11 items-center gap-1.5 rounded-full bg-sand px-4"><PhoneIcon size={16} className="text-clay" /><T fr="Appeler" en="Call" /></a>}
            {whatsapp && <a href={`https://wa.me/${whatsapp}`} className="press flex h-11 items-center rounded-full bg-sand px-4">WhatsApp</a>}
          </div>
        </div>
      </div>
    </li>
  );
}
