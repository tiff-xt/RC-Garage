import "@fontsource/barlow/400.css";
import "@fontsource/barlow/500.css";
import "@fontsource/barlow/600.css";
import "@fontsource/barlow-condensed/600.css";
import "@fontsource/barlow-condensed/700.css";
import "@fontsource/barlow-condensed/700-italic.css";
import "./globals.css";

import { Toaster } from "@rc-fleets/ui";
import { brand } from "@rc-fleets/core";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Analytics } from "@/components/analytics";
import { AppFrame } from "@/components/app-frame";
import { AppSidebar } from "@/components/app-sidebar";
import { FeedbackDialog } from "@/components/feedback";
import { MobileTabBar } from "@/components/mobile-tab-bar";
import { OfflineSupport } from "@/components/offline-support";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { ThemeProvider } from "@/components/theme-provider";

export const metadata: Metadata = {
  title: {
    default: brand.name,
    template: `%s · ${brand.name}`,
  },
  description: brand.description,
  applicationName: brand.name,
  // Listed in full: naming any icon here switches off the automatic link
  // to app/icon.svg, which is what left browser tabs without one.
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192.png", type: "image/png", sizes: "192x192" },
    ],
    apple: "/icons/apple-touch-icon.png",
  },
  appleWebApp: { capable: true, title: brand.name, statusBarStyle: "black" },
  // Lets link previews resolve images and links against the real address.
  metadataBase: new URL(brand.url),
  openGraph: {
    title: brand.name,
    description: brand.description,
    siteName: brand.name,
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f6f7" },
    { media: "(prefers-color-scheme: dark)", color: "#15171a" },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // next-themes sets the theme class on <html> before React hydrates.
    <html lang="en" suppressHydrationWarning>
      <body className="flex min-h-dvh flex-col antialiased">
        <ThemeProvider>
          <a
            href="#main"
            className="sr-only rounded-control bg-surface px-4 py-3 font-semibold text-fg focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50"
          >
            Skip to main content
          </a>
          <SiteHeader />
          <AppSidebar />
          <AppFrame>
            <main id="main" tabIndex={-1} className="outline-none">
              {children}
            </main>
            <SiteFooter />
          </AppFrame>
          <MobileTabBar />
          <FeedbackDialog />
          <Analytics />
          <OfflineSupport />
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
