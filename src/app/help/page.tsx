import type { Metadata } from "next";
import { Header, TrustStrip } from "@/components/home/header";
import { Footer, CartBar, BottomNav } from "@/components/home/footer-and-bars";
import { HelpPageContent } from "@/components/home/help";

export const metadata: Metadata = {
  title: "Help Centre — RoyalSpares.in",
  description:
    "Answers about Royal Enfield spare parts, OEM fitment, orders, delivery, payments, and returns.",
};

export default function HelpPage() {
  return (
    <>
      <Header />
      <TrustStrip />

      <main>
        <HelpPageContent />
      </main>

      <Footer />
      <CartBar />
      <BottomNav />
    </>
  );
}
