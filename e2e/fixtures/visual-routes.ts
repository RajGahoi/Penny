// The 20 screens compared on every visual run. Keep this list validated against the file tree by
// the spec; a route that stops existing fails the run instead of silently shrinking the suite.
export const VISUAL_ROUTES = [
  "/",
  "/focus",
  "/today",
  "/budget",
  "/transactions",
  "/accounts",
  "/overview",
  "/net-worth",
  "/investments",
  "/insurance",
  "/settings",
  "/settings/privacy",
  "/settings/bank",
  "/settings/categories",
  "/settings/data",
  "/loans",
  "/groups",
  "/optimizations",
  "/learn",
  "/calculators",
] as const;

export const VISUAL_COMBINATIONS = [
  { name: "desktop-light", viewport: { width: 1440, height: 900 }, colorScheme: "light" as const },
  { name: "desktop-dark", viewport: { width: 1440, height: 900 }, colorScheme: "dark" as const },
  { name: "mobile-light", viewport: { width: 390, height: 844 }, colorScheme: "light" as const },
  { name: "mobile-dark", viewport: { width: 390, height: 844 }, colorScheme: "dark" as const },
];

export const VISUAL_NOW = new Date("2026-01-15T09:00:00+02:00");
