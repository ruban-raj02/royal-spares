import type { Metadata } from "next";
import { Header, TrustStrip } from "@/components/home/header";
import { Footer, CartBar, BottomNav } from "@/components/home/footer-and-bars";
import { ContactInformationContent } from "@/components/home/contact-information";

export const metadata: Metadata = {
  title: "Contact Us — RoyalSpares.in",
  description:
    "Contact Royal Spares customer support on WhatsApp, phone, or email for part compatibility checks, orders, and returns.",
};

export default function ContactPage() {
  return (
    <>
      <Header />
      <TrustStrip />

      <main>
        <ContactInformationContent />
      </main>

      <Footer />
      <CartBar />
      <BottomNav />
    </>
  );
}
