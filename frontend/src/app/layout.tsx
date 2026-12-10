import type { Metadata, Viewport } from "next";
import { Inter, Sora } from "next/font/google";
import { OfflineBanner } from "@/components/OfflineBanner";
import { ServiceWorker } from "@/components/ServiceWorker";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], weight: ["400", "500", "600"] });
const sora = Sora({ variable: "--font-sora", subsets: ["latin"], weight: ["500", "600", "700"] });

export const metadata: Metadata = {
  title: { default: "Mission&Séjour", template: "%s · Mission&Séjour" },
  description: "Hôtels, restaurants et maquis vérifiés pour les agents en mission dans l'Atacora. Paiement Mobile Money et reçus pour vos frais de mission.",
  applicationName: "Mission&Séjour",
  appleWebApp: { capable: true, title: "Mission&Séjour", statusBarStyle: "black-translucent" },
  icons: { icon: "/icons/icon.svg", apple: "/icons/icon.svg" },
};

export const viewport: Viewport = {
  themeColor: "#14382B",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${inter.variable} ${sora.variable} antialiased`}>
      <body className="min-h-dvh">
        <OfflineBanner />
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
