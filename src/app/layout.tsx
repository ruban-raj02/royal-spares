import type { Metadata, Viewport } from "next";
import { Fraunces, Inter, Manrope } from "next/font/google";
import { CartProvider } from "@/components/cart";
import { WishlistProvider } from "@/components/wishlist";
import { ScrollReveal } from "@/components/ui/scroll-reveal";
import { Loader } from "@/components/ui/loader";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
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

export const metadata: Metadata = {
  title: "RoyalSpares.in — Genuine Royal Enfield spare parts",
  description:
    "Factory OEM specifications, verified fitment diagrams and door-to-door delivery across India.",
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${fraunces.variable} ${manrope.variable}`}>
      <body>
        <Loader />
        <CartProvider>
          <WishlistProvider>
            <ScrollReveal />
            {children}
          </WishlistProvider>
        </CartProvider>
      </body>
    </html>
  );
}
