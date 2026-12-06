import type { Metadata } from "next";
import { Header, TrustStrip } from "@/components/home/header";
import { Footer, CartBar, BottomNav } from "@/components/home/footer-and-bars";
import { PrivacyPolicyContent } from "@/components/home/privacy-policy";

export const metadata: Metadata = {
  title: "Privacy Policy — RoyalSpares.in",
  description:
    "How Royal Spares collects, uses, stores, and protects customer information across orders and support.",
};

export default function PrivacyPolicyPage() {
  return (
    <>
      <Header />
      <TrustStrip />

      <main>
        <PrivacyPolicyContent />
      </main>

      <Footer />
      <CartBar />
      <BottomNav />
    </>
  );
}
