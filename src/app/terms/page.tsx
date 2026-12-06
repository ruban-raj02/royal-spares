import type { Metadata } from "next";
import { Header, TrustStrip } from "@/components/home/header";
import { Footer, CartBar, BottomNav } from "@/components/home/footer-and-bars";
import { TermsConditionsContent } from "@/components/home/terms-conditions";

export const metadata: Metadata = {
  title: "Terms & Conditions — RoyalSpares.in",
  description:
    "Terms and conditions governing website usage, spare part orders, pricing, delivery, and customer support on Royal Spares.",
};

export default function TermsPage() {
  return (
    <>
      <Header />
      <TrustStrip />

      <main>
        <TermsConditionsContent />
      </main>

      <Footer />
      <CartBar />
      <BottomNav />
    </>
  );
}
