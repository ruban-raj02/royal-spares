import type { Metadata } from "next";
import { Header, TrustStrip } from "@/components/home/header";
import { Footer, CartBar, BottomNav } from "@/components/home/footer-and-bars";
import { fetchAllWorkerProducts, adaptWorkerProductToCatalogPartItem } from "@/lib/api";
import { PartsDirectory } from "@/components/parts/parts-directory";


export const metadata: Metadata = {
  title: "All Royal Enfield Spare Parts (683 Components) — RoyalSpares.in",
  description:
    "Official directory of all 683 genuine Royal Enfield motorcycle spare parts, engine components, brake systems, drive chains, and electrical ECU units.",
};

// Heavy server cache for the parts directory (24 hours ISR)
export const revalidate = 86400;

export default async function AllPartsPage() {
  const allProducts = await fetchAllWorkerProducts();
  const allCatalogParts = allProducts.map((p) => adaptWorkerProductToCatalogPartItem(p));

  return (
    <>
      <Header />
      <TrustStrip />

      <main className="shell pt-3 pb-14 md:pt-4 md:pb-16">
        {/* Page intro */}
        <section className="mb-6 md:mb-8">
          <div className="border-b border-line pb-6 md:pb-7">
            <span className="mb-4 block h-px w-12 bg-heritage" aria-hidden />
            <h1
              className="--font-fraunces max-w-[24ch] text-balance text-[28px] font-medium leading-[1.1] tracking-[-0.02em] text-ink md:max-w-3xl md:text-[38px]"
            >
              Genuine Spare Parts &amp; Assemblies
            </h1>
            <p className="mt-3 max-w-[62ch] text-[14.5px] leading-[1.7] text-ink/70 md:text-[15px]">
              Browse verified components from all {allCatalogParts.length || 683} factory parts.
              Engine gaskets, Rolon X-Ring chains, sensors, and chassis hardware
              with zero-tolerance OEM fitment guarantee.
            </p>
          </div>
        </section>

        {/* Interactive Directory Catalog */}
        <PartsDirectory initialParts={allCatalogParts} totalCount={allCatalogParts.length} />
      </main>

      <Footer />
      <CartBar />
      <BottomNav />
    </>
  );
}