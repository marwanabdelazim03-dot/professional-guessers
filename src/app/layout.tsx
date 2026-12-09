import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { ScrollRail } from "@/components/ScrollRail";
import { getSiteSettings } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL("https://pg-guessers.local"),
  title: {
    default: "Professional Guessers — We are just guessing professionally.",
    template: "%s · Professional Guessers",
  },
  description:
    "Professional Guessers is a CTF collective founded in 2021. Roster, operator credentials, code verification and the Guess Engine.",
  openGraph: {
    title: "Professional Guessers",
    description:
      "A CTF collective that treats every wrong guess as reconnaissance. Est. 2021.",
    type: "website",
  },
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const settings = await getSiteSettings();
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600;700&family=Chakra+Petch:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500;600&family=Space+Grotesk:wght@300;400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-ink text-bone antialiased">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[200] focus:bg-blood focus:px-4 focus:py-2 focus:text-ink"
        >
          Skip to content
        </a>
        <SiteHeader logoPath={settings.branding.logoPath} />
        <ScrollRail />
        <main id="main">{children}</main>
        <SiteFooter slogan={settings.branding.slogan} />
      </body>
    </html>
  );
}
