import type { Metadata, Viewport } from "next";
import {
  Archivo,
  Caveat,
  DM_Serif_Display,
  Geist,
  Geist_Mono,
  Inter,
} from "next/font/google";
import { Providers } from "./providers";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const archivo = Archivo({
  subsets: ["latin"],
  weight: ["600", "700", "800", "900"],
  variable: "--font-archivo",
  display: "swap",
});

const dmSerif = DM_Serif_Display({
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["latin"],
  variable: "--font-dm-serif",
  display: "swap",
});

// Body sans, after pysavant.cv (Geist + Geist Mono), as on gafaraleshe.com.
const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
  display: "swap",
});

// Handwriting for the margin notes ("booking now").
const caveat = Caveat({
  subsets: ["latin"],
  weight: ["500"],
  variable: "--font-caveat",
  display: "swap",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "SHOTBYGAFAR — Instagram Reels, Photography & Film · Portsmouth & UK",
  description:
    "Book SHOTBYGAFAR for Instagram reels and content days, portraits, brand content, events and weddings. Portsmouth-based, shooting across the UK. Reels from £180 — book online in a minute.",
  keywords: [
    "Instagram reels videographer",
    "content creator Portsmouth",
    "photographer Portsmouth",
    "event photographer UK",
    "brand content videographer",
    "wedding videographer",
    "SHOTBYGAFAR",
  ],
  icons: { icon: "/favicon.svg" },
  openGraph: {
    title: "SHOTBYGAFAR — Photography · Videography · Cinematography",
    description:
      "Instagram reels, portraits, brand content, events and weddings across the UK. Book online in a minute.",
    type: "website",
    url: "https://www.shotbygafar.com",
    siteName: "SHOTBYGAFAR",
    locale: "en_GB",
  },
  metadataBase: new URL("https://www.shotbygafar.com"),
  alternates: { canonical: "/" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

// Tells Google who you are, what you shoot, where, and where you're on social.
const businessJsonLd = {
  "@context": "https://schema.org",
  "@type": "ProfessionalService",
  name: "SHOTBYGAFAR",
  description:
    "Instagram reels, photography and film — portraits, brand content, events and weddings.",
  url: "https://www.shotbygafar.com",
  image: "https://www.shotbygafar.com/assets/gafar-profile.jpg",
  telephone: "+447882655541",
  email: "contact@shotbygafar.com",
  priceRange: "££",
  address: {
    "@type": "PostalAddress",
    addressLocality: "Portsmouth",
    addressCountry: "GB",
  },
  areaServed: { "@type": "Country", name: "United Kingdom" },
  founder: { "@type": "Person", name: "Gafar Aleshe" },
  parentOrganization: { "@type": "Organization", name: "Gaffy Studios Ltd", url: "https://gaffystudios.com" },
  sameAs: [
    "https://www.instagram.com/shot.by.gafar/",
    "https://tiktok.com/@gafaraleshe",
    "https://www.youtube.com/@gafaraleshe",
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    // next-themes sets the theme class on <html> before hydration.
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${inter.variable} ${archivo.variable} ${dmSerif.variable} ${geist.variable} ${caveat.variable} ${geistMono.variable}`}
      >
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(businessJsonLd) }}
        />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
