import type { MetadataRoute } from "next";

// Application web installable (CDC 6 : PWA)
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Mission&Séjour : hôtels et repas pour les agents en mission",
    short_name: "Mission&Séjour",
    description: "Réservez votre hôtel et vos repas en mission dans l'Atacora, payez par Mobile Money.",
    lang: "fr",
    start_url: "/",
    display: "standalone",
    background_color: "#F4EFE6",
    theme_color: "#14382B",
    icons: [
      { src: "/icons/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icons/icon-maskable.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" },
    ],
  };
}
