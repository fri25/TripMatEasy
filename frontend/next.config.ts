import type { NextConfig } from "next";

/** Protections envoyées avec chaque page. La localisation reste permise : « Manger autour de moi » en dépend. */
const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "geolocation=(self), camera=(), microphone=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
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
      { source: "/:path*", headers: securityHeaders },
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
