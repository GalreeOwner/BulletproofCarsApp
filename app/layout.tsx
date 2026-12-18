import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Archivo, IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

// Self-hosted by Next.js: preloaded, no layout shift, no request to Google from the visitor.
const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo", display: "swap" });
const plexSans = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-plex-sans", display: "swap" });
const plexMono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-plex-mono", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Tuunup: the parts on your car that are known to fail", template: "%s | Tuunup" },
  description: "Pick your car and see the parts most likely to fail, ranked by how soon to deal with them, from owner complaints, recalls and service bulletins filed with NHTSA.",
};

export const viewport: Viewport = { themeColor: "#0C0D0E", colorScheme: "dark" };

// Impact.com (affiliate network) ownership check. Impact asks for a `value` attribute, not the usual
// `content`, which React's types don't allow on <meta>, so it goes in through a spread.
const impactVerification = { name: "impact-site-verification", value: "1239502f-6ae6-447c-ba1d-27ef0bedd6c9" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${archivo.variable} ${plexSans.variable} ${plexMono.variable}`}>
      <head>
        {/* Google tag (Tag Manager container GTM-W884L227) for Google Analytics, first thing in <head> as Google asks. */}
        <script async src="https://www.googletagmanager.com/gtm.js?id=GTM-W884L227" />
        <script
          dangerouslySetInnerHTML={{
            __html: "window.dataLayer = window.dataLayer || [];\nfunction gtag(){dataLayer.push(arguments);}\ngtag('js', new Date());",
          }}
        />
        <meta {...impactVerification} />
      </head>
      <body>
        <header className="mast">
          <div className="wrap">
            <Link href="/" className="logo" aria-label="Tuunup home">
              {/* eslint-disable-next-line @next/next/no-img-element -- an SVG has nothing for next/image to optimise */}
              <img src="/tuunup-logo.svg" alt="" width={147} height={30} />
            </Link>
            <nav aria-label="Main"><Link href="/#cars">All cars</Link></nav>
          </div>
        </header>
        {children}
        <footer className="foot">
          <div className="wrap">
            <p>
              Tuunup lists problems that owners have reported to NHTSA for each car, plus the recalls and service bulletins
              issued for it. It is not a mechanic and can&apos;t diagnose your car. Have a qualified mechanic inspect it, and check
              your VIN for open recalls at <a href="https://www.nhtsa.gov/recalls">nhtsa.gov/recalls</a>.
            </p>
            <p className="small">When you buy through store links on Tuunup, we may earn a commission. It never changes which parts we list.</p>
            <nav aria-label="Footer">
              <Link href="/how-it-works">How it works</Link>
              <Link href="/terms">Terms of use</Link>
              <Link href="/#cars">All cars</Link>
            </nav>
          </div>
        </footer>
        <Analytics />
      </body>
    </html>
  );
}
