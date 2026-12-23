import Link from "next/link";
import { connection } from "next/server";
import { Band } from "@/app/vodun-days/Band";

const END = "2027-01-09";

/**
 * Bandeau d'accueil vers la page Vodun Days. Disparaît de lui-même après la fin du festival
 * (date du jour à chaque requête, heure du Bénin).
 */
export async function VodunBanner() {
  await connection();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Porto-Novo" }).format(new Date());
  if (today > END) return null;

  return (
    <Link
      href="/vodun-days"
      className="group relative isolate mx-4 mt-8 flex min-h-[180px] flex-col justify-end overflow-hidden rounded-[var(--radius-card)] text-cream shadow-float lg:mx-auto lg:mt-14 lg:min-h-[240px] lg:w-full lg:max-w-6xl"
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- image locale compressée (crédits : /credits-photos) */}
      <img src="/images/vodun-3.jpg" alt="" loading="lazy" className="absolute inset-0 -z-20 size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgb(15_44_34/0.95)_0%,rgb(15_44_34/0.75)_55%,rgb(15_44_34/0.2)_100%)]" />
      <span className="flex items-end justify-between gap-3 px-5 pt-5 pb-4 lg:px-8 lg:pb-6">
        <span className="flex max-w-lg flex-col gap-1">
          <span className="w-fit rounded-full bg-sun px-3 py-0.5 text-[13px] font-extrabold text-night">Vodun Days · Ouidah · 2 – 9 janvier</span>
          <span className="font-poster text-[26px] leading-tight lg:text-4xl">Manger et dormir à pied du festival</span>
          <span className="text-sm text-cream/80">Vendeurs de repas autour de vous, commande à emporter, numéro de retrait.</span>
        </span>
        <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-full bg-clay text-xl text-white transition-transform group-hover:translate-x-1">→</span>
      </span>
      <Band />
    </Link>
  );
}
