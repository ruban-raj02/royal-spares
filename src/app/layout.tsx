import type { Metadata, Viewport } from "next";
import { Geist, Manrope, Bricolage_Grotesque } from "next/font/google";
import { CartProvider } from "@/components/cart";
import { WishlistProvider } from "@/components/wishlist";
import "./globals.css";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist" });
const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope" });
// const bricolage_grotesque = Bricolage_Grotesque({
//   subsets: ["latin"],
//   variable: "--font-bricolage-grotesque",
//   weight: ["400", "500", "600", "700"],
// });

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
    <html lang="en" className={`${geist.variable} ${manrope.variable} `}>
      <body>
        <CartProvider>
          <WishlistProvider>{children}</WishlistProvider>
        </CartProvider>
      </body>
    </html>
  );
}
