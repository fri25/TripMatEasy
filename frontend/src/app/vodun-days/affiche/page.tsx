import type { Metadata } from "next";
import qrcode from "qrcode-generator";
import { SITE_URL } from "@/lib/site";
import { Band } from "../Band";

/**
 * Affiche à imprimer (A4) avec le QR code de la page /vodun-days : à poser dans les hôtels,
 * maquis, gares routières et points d'information. QR généré côté serveur, en SVG.
 * Fond blanc (économie d'encre, QR bien contrasté), frise et titres « affiche ».
 */
export const metadata: Metadata = { title: "Affiche QR · Vodun Days à Ouidah", robots: { index: false } };

const URL = `${SITE_URL}/vodun-days`;
const POSTER = "font-poster";

export default function PosterPage() {
  const qr = qrcode(0, "M"); // correction M : lisible même un peu abîmé
  qr.addData(URL);
  qr.make();
  const svg = qr.createSvgTag({ cellSize: 8, margin: 4, scalable: true });

  return (
    <main className="mx-auto flex min-h-dvh max-w-[21cm] flex-col bg-white text-night print:min-h-0">
      <Band className="h-4" />
      <div className="flex flex-1 flex-col items-center justify-center gap-6 px-5 py-10 sm:px-10 text-center">
        <p className={`rounded-full bg-night px-5 py-1.5 text-lg tracking-wide text-sun ${POSTER}`}>Vodun Days · Ouidah · 2&nbsp;–&nbsp;9&nbsp;janvier&nbsp;2027</p>
        <h1 className={`text-display text-balance leading-[0.95] tracking-[0.01em] ${POSTER}`}>
          Où manger <span className="text-flame">à quelques pas du&nbsp;festival&nbsp;?</span>
        </h1>
        <div className="w-[10.5cm] max-w-full rounded-3xl border-[6px] border-lagoon p-2 [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
        <p className="text-lg font-semibold">Scannez avec l&apos;appareil photo de votre téléphone</p>
        <p className={`text-lg tracking-wide sm:text-2xl ${POSTER}`}>{URL.replace(/^https?:\/\//, "")}</p>
        <p className="text-base text-muted">Restaurants, maquis et stands · Hôtels à réserver aussi · MTN MoMo et Moov Money</p>
        <p className="text-sm text-muted">Programme officiel : vodundays.bj · Tripizi n&apos;est pas l&apos;organisateur des Vodun Days.</p>
        <p className="mt-2 text-sm text-muted print:hidden">Imprimez cette page (Ctrl+P), format A4, sans marges, avec les couleurs d&apos;arrière-plan.</p>
      </div>
      <Band flip className="h-4" />
    </main>
  );
}
