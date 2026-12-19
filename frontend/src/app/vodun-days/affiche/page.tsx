import type { Metadata } from "next";
import qrcode from "qrcode-generator";
import { SITE_URL } from "@/lib/site";

/**
 * Affiche à imprimer (A4) avec le QR code de la page /vodun-days : à poser dans les hôtels,
 * maquis, gares routières et points d'information. QR généré côté serveur, en SVG.
 */
export const metadata: Metadata = { title: "Affiche QR · Vodun Days à Ouidah", robots: { index: false } };

const URL = `${SITE_URL}/vodun-days`;

export default function PosterPage() {
  const qr = qrcode(0, "M"); // correction M : lisible même un peu abîmé
  qr.addData(URL);
  qr.make();
  const svg = qr.createSvgTag({ cellSize: 8, margin: 2, scalable: true });

  return (
    <main className="mx-auto flex min-h-dvh max-w-[21cm] flex-col items-center justify-center gap-6 bg-white p-10 text-center text-ink print:p-0">
      <p className="text-lg font-semibold tracking-wide text-clay uppercase">Vodun Days · Ouidah · 2 – 9 janvier 2027</p>
      <h1 className="font-display text-4xl leading-tight font-semibold">Où dormir et manger<br />à pied du festival ?</h1>
      <div className="w-[11cm] max-w-full [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
      <p className="text-xl">Scannez avec l&apos;appareil photo de votre téléphone</p>
      <p className="font-mono text-lg font-semibold">{URL.replace(/^https?:\/\//, "")}</p>
      <p className="text-base text-muted">Hôtels, auberges, restaurants et maquis · Paiement MTN MoMo et Moov Money</p>
      <p className="mt-4 text-sm text-muted print:hidden">Imprimez cette page (Ctrl+P), format A4, sans marges.</p>
    </main>
  );
}
