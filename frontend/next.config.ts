import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone", // image Docker légère (CDC 7 : VPS + Docker)
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // Réseau instable (CDC 6) : navigations et requêtes RSC relancées au retour du réseau
    useOffline: true,
  },
  images: {
    // Photos servies par l'API Laravel (stockage public)
    remotePatterns: [{ protocol: "http", hostname: "localhost", port: "8000" }],
  },
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
