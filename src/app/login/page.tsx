import { Suspense } from "react";
import type { Metadata } from "next";
import { Header, TrustStrip } from "@/components/home/header";
import { Footer, BottomNav } from "@/components/home/footer-and-bars";
import { LoginView } from "@/components/auth/login-view";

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
              <div className="size-8 rounded-full border-2 border-heritage border-t-transparent animate-spin" />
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

