import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Penny",
    short_name: "Penny",
    description: "Personal finance tracker with AI-powered categorization",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    display_override: ["window-controls-overlay", "standalone"],
    orientation: "any",
    background_color: "#f4f3fb",
    theme_color: "#15141a",
    lang: "he",
    dir: "rtl",
    categories: ["finance", "productivity"],
    prefer_related_applications: false,
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Transactions",
        url: "/transactions",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
      { name: "Budget", url: "/budget", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Home", url: "/", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
    screenshots: [
      {
        src: "/screenshots/dashboard-light.png",
        sizes: "1440x900",
        type: "image/png",
        form_factor: "wide",
      },
    ],
  };
}
