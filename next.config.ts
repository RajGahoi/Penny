import type { NextConfig } from "next";
import path from "node:path";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

// HSTS only makes sense behind a TLS-terminating remote tunnel. On loopback it would pin
// http://127.0.0.1 for a year in browsers that never serve Penny over TLS.
const REMOTE_TLS =
  process.env.PENNY_REMOTE_ACCESS === "named" || process.env.PENNY_REMOTE_ACCESS === "quick";

const SECURITY_HEADERS = [
  // Block embedding in iframes from other origins.
  { key: "X-Frame-Options", value: "DENY" },
  // Stop the browser from MIME-sniffing responses.
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Never tell a clicked-through site which local page (and its query) you came from.
  { key: "Referrer-Policy", value: "no-referrer" },
  // Lock down browser capabilities this app never needs.
  {
    key: "Permissions-Policy",
    value:
      "camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), hid=(), bluetooth=(), midi=(), display-capture=(), browsing-topics=(), interest-cohort=()",
  },
  // Isolate the window from cross-origin popups and refuse to serve our responses into other sites.
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
  { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
  ...(REMOTE_TLS
    ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }]
    : []),
];

const nextConfig: NextConfig = {
  // The desktop build (npm run desktop:build) ships a self-contained server.
  output: process.env.PENNY_STANDALONE ? "standalone" : undefined,
  // Do not advertise the framework in every response (ZAP 10037).
  poweredByHeader: false,
  // Never trace user data or repo-only folders into the standalone build (it is shipped inside the installer).
  outputFileTracingExcludes: {
    "*": ["data/**", "reports/**", "research_notes/**", "docs/**", "tests/**", "e2e/**", "scripts/**", "desktop/**", "dist-desktop/**", ".claude/**", "*.md", "Dockerfile", "docker-compose.yml", "*.bat", "*.ps1", "*.tsbuildinfo"],
  },
  serverExternalPackages: ["better-sqlite3", "israeli-bank-scrapers", "@sergienko4/israeli-bank-scrapers", "israeli-pension-scrapers", "puppeteer", "puppeteer-extra", "puppeteer-extra-plugin-stealth"],
  devIndicators: false,
  // Include shared worktree dependencies on the host and use /app inside Docker.
  turbopack: { root: path.resolve(require.resolve("next/package.json"), "../../..") },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: SECURITY_HEADERS,
      },
      {
        // API answers carry household data and must never land in a shared or disk cache.
        source: "/api/:path*",
        headers: [{ key: "Cache-Control", value: "no-store" }],
      },
      {
        // Browsers must always re-check the worker so updates ship immediately.
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        ],
      },
    ];
  },
};

export default withNextIntl(nextConfig);
