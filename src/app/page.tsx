import { Suspense } from "react";
import { Header, TrustStrip } from "@/components/home/header";
import { Hero } from "@/components/home/hero";
import { ShopByBike, Categories, PopularParts, KnowHow } from "@/components/home/sections";
import { Footer, CartBar, BottomNav } from "@/components/home/footer-and-bars";
import { getPopularParts } from "@/lib/api";

export const revalidate = 86400;

async function PopularPartsLoader() {
  const popularParts = await getPopularParts(8);
  return <PopularParts initialParts={popularParts} />;
}

export default function HomePage() {
  return (
    <>
      <Header />
      <TrustStrip />
      <main>
        <Hero />
        {/* <Bero /> */}
        <ShopByBike />
        <Categories />
        <Suspense fallback={<PopularParts />}>
          <PopularPartsLoader />
        </Suspense>
        {/* <KnowHow /> */}
      </main>
      <Footer />
      <CartBar />
      <BottomNav />
    </>
  );
}
