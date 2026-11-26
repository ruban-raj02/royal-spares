import { Suspense } from "react";
import type { Metadata } from "next";
import { Header, TrustStrip } from "@/components/home/header";
import { Footer, BottomNav } from "@/components/home/footer-and-bars";
import { AccountDashboard } from "@/components/account/account-dashboard";

export const metadata: Metadata = {
  title: "Your Account & Orders — RoyalSpares.in",
  description:
    "Manage your genuine Royal Enfield spare parts orders, update delivery addresses, and view your saved database wishlist.",
  openGraph: {
    title: "Account & Orders — RoyalSpares.in",
    description: "Manage your genuine Royal Enfield spare parts orders, wishlist, and profile.",
  },
};

export default function AccountPage() {
  return (
    <>
      <Header />
      <TrustStrip />

      <main>
        <Suspense
          fallback={
            <div className="min-h-[60vh] flex items-center justify-center bg-offset">
              <div className="size-8 rounded-full border-2 border-heritage border-t-transparent animate-spin" />
            </div>
          }
        >
          <AccountDashboard />
        </Suspense>
      </main>

      <Footer />
      <BottomNav />
    </>
  );
}
