import type { Metadata, Viewport } from "next";
import { ServiceWorkerRegister } from "@/components/service-worker-register";
import { Geist_Mono, Rubik } from "next/font/google";
import { getLocale, getMessages } from "next-intl/server";
import { cookies, headers } from "next/headers";
import { PersistentShell, SidebarRoot } from "@/components/layout/app-shell";
import { I18nProvider } from "@/i18n/client-provider";
import { ThemeProvider } from "@/components/theme-provider";
import { StudioProvider } from "@/components/studio-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import { QueryProvider } from "@/components/query-provider";
import { dirFor, isLocale, defaultLocale } from "@/i18n/routing";
import { PRIVACY_COOKIE } from "@/lib/privacy";
import "./globals.css";
import "@/components/dashboard/studio.css";
import "./a11y.css";
import { A11yProvider } from "@/components/a11y/a11y-menu";

// Rubik everywhere: one face for Latin and Hebrew, so mixed lines (a Hebrew merchant in an English screen) sit on one rhythm.
const inter = Rubik({
  variable: "--font-sans",
  subsets: ["latin", "hebrew"],
  display: "swap",
});

// Hebrew UI font; globals.css points the font variables at it under lang="he".
const heebo = Rubik({
  variable: "--font-heebo",
  subsets: ["hebrew", "latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Penny",
  description: "Personal finance tracker with AI-powered categorization",
  applicationName: "Penny",
  appleWebApp: { capable: true, title: "Penny", statusBarStyle: "default" },
  // Declaring `icons` replaces the file-based icon.svg link, so name it here too:
  // without it the tab has no icon and every load asks for /favicon.ico (404).
  icons: { icon: "/icon.svg", apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#e9eef8" },
    { media: "(prefers-color-scheme: dark)", color: "#05070d" },
  ],
  viewportFit: "cover",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const rawLocale = await getLocale();
  const locale = isLocale(rawLocale) ? rawLocale : defaultLocale;
  const messages = await getMessages();
  const dir = dirFor(locale);
  // Set by the sidebar's collapse button. Open, with its labels, until someone collapses it: icons alone
  // leave a new user guessing; a saved choice either way is kept.
  const jar = await cookies();
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const sidebarOpen = jar.get("sidebar_state")?.value !== "false";
  return (
    <html
      lang={locale}
      dir={dir}
      data-privacy={jar.get(PRIVACY_COOKIE)?.value === "on" ? "on" : "off"}
      className={`${inter.variable} ${heebo.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        {/* Applies the theme before first paint, so a cold load, a direct link or a refresh never flashes another theme:
            the saved choice if there is one, otherwise the device's (System). Mirrors StudioProvider. */}
        <script
          nonce={nonce}
          dangerouslySetInnerHTML={{
            __html: `(function(){var r=document.documentElement,p={},l=null;try{p=JSON.parse(localStorage.getItem("shekel.budget-studio.v1")||"null")||{};l=localStorage.getItem("theme")}catch(e){}var c=p.theme==="midnight"||p.theme==="pearl"||p.theme==="system"?p.theme:p.theme==="glass"?"pearl":l==="dark"?"midnight":l==="light"?"pearl":"system",t=c==="system"?(matchMedia("(prefers-color-scheme: dark)").matches?"midnight":"pearl"):c;try{localStorage.setItem("theme",c==="system"?"system":t==="midnight"?"dark":"light")}catch(e){}r.classList.add("app-studio");r.classList.toggle("dark",t==="midnight");r.style.colorScheme=t==="midnight"?"dark":"light";r.dataset.studioTheme=t;r.dataset.studioAccent="violet";r.dataset.studioDensity=p.density==="compact"?"compact":"comfortable";r.dataset.studioMotion=String(p.motion!==false);r.dataset.studioCustom="false"})()`,
          }}
        />
        {/* Accessibility menu choices, before first paint (mirrors A11yProvider). */}
        <script
          nonce={nonce}
          dangerouslySetInnerHTML={{
            __html: `try{var c=localStorage.getItem("penny.a11y.classes");if(c)document.documentElement.classList.add.apply(document.documentElement.classList,c.split(" ").filter(Boolean))}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-full flex flex-col">
        <I18nProvider locale={locale} messages={messages as Record<string, unknown>}>
          <ThemeProvider
            attribute="class"
            defaultTheme="system"
            enableSystem
            disableTransitionOnChange
          >
            <StudioProvider>
              <QueryProvider>
                <TooltipProvider>
                  <A11yProvider>
                    <SidebarRoot defaultOpen={sidebarOpen}>
                      <PersistentShell>{children}</PersistentShell>
                    </SidebarRoot>
                  </A11yProvider>
                  <Toaster />
                  <ServiceWorkerRegister />
                </TooltipProvider>
              </QueryProvider>
            </StudioProvider>
          </ThemeProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
