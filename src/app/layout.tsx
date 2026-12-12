import type { Metadata, Viewport } from "next";
import { Fraunces, Geist, Inter, Manrope } from "next/font/google";
import { CartProvider } from "@/components/cart";
import { WishlistProvider } from "@/components/wishlist";
import { ScrollReveal } from "@/components/ui/scroll-reveal";
import { Loader } from "@/components/ui/loader";
import { ToastProvider } from "@/components/ui/toast";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", weight: ["400", "500", "600", "700", "800", "900"] });

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  weight: ["400", "500", "600", "700"],
});
const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  weight: ["400", "500", "600", "700"],
});
const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://royal-spares-eight.vercel.app"),
  title: "RoyalSpares.in — Genuine Royal Enfield spare parts",
  description:
    "Factory OEM specifications, verified fitment diagrams and door-to-door delivery across India.",
  icons: {
    icon: [
      {
        url: "/icon-light-32.png",
        sizes: "32x32",
        type: "image/png",
        media: "(prefers-color-scheme: light)",
      },
      {
        url: "/icon-dark-32.png",
        sizes: "32x32",
        type: "image/png",
        media: "(prefers-color-scheme: dark)",
      },
    ],
    apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    title: "RoyalSpares.in — Genuine Royal Enfield spare parts",
    description:
      "Factory OEM specifications, verified fitment diagrams and door-to-door delivery across India.",
    url: "/",
    siteName: "RoyalSpares.in",
    images: [
      {
        url: "/images/og-image.png",
        width: 1200,
        height: 630,
        alt: "RoyalSpares.in – Genuine Royal Enfield spare parts",
      },
    ],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "RoyalSpares.in — Genuine Royal Enfield spare parts",
    description:
      "Factory OEM specifications, verified fitment diagrams and door-to-door delivery across India.",
    images: ["/images/og-image.png"],
  },
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${fraunces.variable} ${manrope.variable} ${geist.variable}`}>
      <body>
        <Loader />
        <ToastProvider>
          <CartProvider>
            <WishlistProvider>
              {children}
              <ScrollReveal />
            </WishlistProvider>
          </CartProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
