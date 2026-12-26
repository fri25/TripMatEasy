import type { Metadata, Viewport } from "next";
import { Nunito, Nunito_Sans } from "next/font/google";
import { OfflineBanner } from "@/components/OfflineBanner";
import { ServiceWorker } from "@/components/ServiceWorker";
import "./globals.css";

// Identité Tripizi : Nunito (terminaisons rondes, comme le logo) pour les titres, Nunito Sans pour le texte
const nunito = Nunito({ variable: "--font-nunito", subsets: ["latin"], weight: ["700", "800", "900"], display: "swap" });
const nunitoSans = Nunito_Sans({ variable: "--font-body", subsets: ["latin"], weight: ["400", "500", "600", "700"], display: "swap" });

export const metadata: Metadata = {
  title: { default: "Tripizi : où dormir et manger au Bénin", template: "%s · Tripizi" },
  description: "Maquis, vendeurs de repas, restaurants et hôtels vérifiés au Bénin. Commandez, payez par Mobile Money ou sur place, récupérez votre plat.",
  applicationName: "Tripizi",
  appleWebApp: { capable: true, title: "Tripizi", statusBarStyle: "black-translucent" },
  icons: { icon: "/icons/tripizi.svg", apple: "/icons/tripizi-apple-180.png" },
  openGraph: { siteName: "Tripizi", locale: "fr_FR", type: "website" },
};

export const viewport: Viewport = {
  themeColor: "#12362A",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${nunito.variable} ${nunitoSans.variable} antialiased`}>
      <body className="min-h-dvh">
        <OfflineBanner />
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
