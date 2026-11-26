import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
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

      <main className="shell section !pt-4 pb-20 md:pb-28">
        {/* Breadcrumb Navigation */}
        <nav aria-label="Breadcrumb" className="mb-4">
          <ol className="flex items-center gap-1.5 text-[12px] md:text-[13px] text-mute">
            <li>
              <Link href="/" className="hover:text-ink transition-colors">
                Home
              </Link>
            </li>
            <ChevronRight className="size-3 text-mute/60" />
            <li>
              <span className="font-mono font-medium text-ink bg-well px-1.5 py-0.5 rounded border border-line">
                All Spare Parts ({allCatalogParts.length || 683})
              </span>
            </li>
          </ol>
        </nav>

        {/* Directory Header Hero */}
        <div className="mb-6 rounded-card border border-line bg-canvas p-5 md:p-7">
          <span className="text-[11px] font-mono uppercase tracking-widest text-heritage font-semibold">
            ROYAL ENFIELD FACTORY MASTER CATALOG
          </span>
          <h1 className="mt-1 text-2xl md:text-3xl font-extrabold tracking-tight text-ink">
            Genuine Spare Parts &amp; Assemblies
          </h1>
          <p className="mt-2 text-sm text-mute max-w-2xl leading-relaxed">
            Browse verified components from all {allCatalogParts.length || 683} factory parts.
            Engine gaskets, ByBre calipers, Rolon X-Ring chains, sensors, and chassis hardware
            with zero-tolerance OEM fitment guarantee.
          </p>
        </div>

        {/* Interactive Directory Catalog */}
        <PartsDirectory initialParts={allCatalogParts} totalCount={allCatalogParts.length} />
      </main>

      <Footer />
      <CartBar />
      <BottomNav />
    </>
  );
}

