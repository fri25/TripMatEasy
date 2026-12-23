import type { MetadataRoute } from "next";

// Application web installable (CDC 6 : PWA)
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Tripizi : où dormir et manger au Bénin",
    short_name: "Tripizi",
    description: "Maquis, vendeurs de repas et hôtels autour de vous. Commandez, payez par Mobile Money ou sur place.",
    lang: "fr",
    start_url: "/",
    display: "standalone",
    background_color: "#F5F0E8",
    theme_color: "#12362A",
    icons: [
      { src: "/icons/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icons/icon-maskable.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" },
    ],
  };
}
