import { Suspense } from "react";
import type { Metadata } from "next";
import { Header, TrustStrip } from "@/components/home/header";
import { Footer, BottomNav } from "@/components/home/footer-and-bars";
import { LoginView } from "@/components/auth/login-view";
import { SpeedometerLoader } from "@/components/ui/loader";

export const metadata: Metadata = {
  title: "Sign In & Rider Account — RoyalSpares.in",
  description:
    "Sign in to your RoyalSpares account to view active BlueDart dispatches, exploded microfiches, saved bikes, and order history.",
  openGraph: {
    title: "Sign In — RoyalSpares.in",
    description: "Access genuine Royal Enfield spare parts, orders, and workshop manuals.",
  },
};

export default function LoginPage() {
  return (
    <>
      <Header />
      <TrustStrip />

      <main>
        <Suspense
          fallback={
            <div className="min-h-[60vh] flex items-center justify-center">
              <SpeedometerLoader size="lg" />
            </div>
          }
        >
          <LoginView />
        </Suspense>
      </main>

      <Footer />
      <BottomNav />
    </>
  );
}

