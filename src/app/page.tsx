import { Header, TrustStrip } from "@/components/home/header";
import { Hero } from "@/components/home/hero";
import { Finder } from "@/components/home/finder";
import { ShopByBike, Categories, PopularParts, KnowHow } from "@/components/home/sections";
import { Footer, CartBar, BottomNav } from "@/components/home/footer-and-bars";
import { getPopularParts } from "@/lib/api";

export default async function HomePage() {
  const popularParts = await getPopularParts(8);

  return (
    <>
      <Header />
      <TrustStrip />
      <main>
        <Hero />
        {/* <Finder /> */}
        <ShopByBike />
        <Categories />
        <PopularParts initialParts={popularParts} />
        <KnowHow />
      </main>
      <Footer />
      <CartBar />
      <BottomNav />
    </>
  );
}
