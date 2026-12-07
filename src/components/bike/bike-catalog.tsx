"use client";
import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import {
  Search,
  SlidersHorizontal,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Check,
  Plus,
  ShoppingBag,
  RotateCcw,
  ShieldCheck,
  X,
  Truck,
} from "lucide-react";
import { BikeDetail, CatalogPartItem, getBikeCatalogParts, inr } from "@/lib/data";
import { useCart } from "@/components/cart";
import { PartOemBadge } from "@/components/ui/part-oem-badge";
import { WishlistButton } from "@/components/wishlist";

export function BikeCatalog({
  bike,
  initialParts,
}: {
  bike: BikeDetail;
  initialParts?: CatalogPartItem[];
}) {
  const { add, isInCart } = useCart();
  const searchParams = useSearchParams();
  const initialAssembly = searchParams.get("assembly") || "all";

  const [allParts, setAllParts] = useState<CatalogPartItem[]>(
    initialParts && initialParts.length > 0
      ? initialParts
      : getBikeCatalogParts(bike.slug)
  );

  useEffect(() => {
    if (initialParts && initialParts.length > 0) {
      setAllParts(initialParts);
    }
  }, [initialParts]);

  // States
  const [selectedAssembly, setSelectedAssembly] = useState(initialAssembly);
  const [searchQuery, setSearchQuery] = useState("");
  const [isReadyDispatchOnly, setIsReadyDispatchOnly] = useState(false);
  const [selectedTrims, setSelectedTrims] = useState<string[]>(["All Editions (2021-2025)"]);
  const [selectedBrands, setSelectedBrands] = useState<string[]>([]);
  const [priceMax, setPriceMax] = useState(12500);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [sortOption, setSortOption] = useState<"recommended" | "price-asc" | "price-desc" | "discount">("recommended");
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);
  const [mobileVisibleCount, setMobileVisibleCount] = useState(6);
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 12;

  // Real assembly counts computed dynamically from all parts for this bike
  const assemblyCounts = useMemo(() => {
    const counts: Record<string, number> = {
      all: allParts.length,
      transmission: 0,
      engine: 0,
      brakes: 0,
      electrical: 0,
      suspension: 0,
    };
    for (const item of allParts) {
      if (item.assembly && counts[item.assembly] !== undefined) {
        counts[item.assembly]++;
      }
    }
    return counts;
  }, [allParts]);

  // Filter options definitions
  const trimOptions = [
    { name: "All Editions (2021-2025)", count: 48 },
    { name: "Dark Stealth / Gunmetal", count: 12 },
    { name: "Halcyon Series", count: 11 },
    { name: "Signals (Dual ABS)", count: 10 },
    { name: "Chrome Bronze / Red", count: 10 },
    { name: "Redditch Series", count: 5 },
  ];

  const brandOptions = [
    "Royal Enfield Genuine",
    "Rolon Chain Co.",
    "ByBre (Brembo India)",
    "Endurance Engineering",
    "Bosch Automotive",
  ];

  // Filtering logic
  const filteredParts = useMemo(() => {
    return allParts.filter((item) => {
      // Assembly
      if (selectedAssembly !== "all" && item.assembly !== selectedAssembly) return false;

      // Search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const match =
          item.name.toLowerCase().includes(q) ||
          item.oem.toLowerCase().includes(q) ||
          item.specLabel.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q);
        if (!match) return false;
      }

      // Ready dispatch
      if (isReadyDispatchOnly && !item.isQuickShip) return false;

      // Brand
      if (selectedBrands.length > 0 && !selectedBrands.includes(item.brand)) return false;

      // Price
      if (item.price > priceMax) return false;

      return true;
    });
  }, [allParts, selectedAssembly, searchQuery, isReadyDispatchOnly, selectedBrands, priceMax]);

  // Sorting logic
  const sortedParts = useMemo(() => {
    const list = [...filteredParts];
    if (sortOption === "price-asc") {
      list.sort((a, b) => a.price - b.price);
    } else if (sortOption === "price-desc") {
      list.sort((a, b) => b.price - a.price);
    } else if (sortOption === "discount") {
      list.sort((a, b) => b.discountPct - a.discountPct);
    }
    return list;
  }, [filteredParts, sortOption]);

  // Pagination calculation
  const totalPages = Math.ceil(sortedParts.length / pageSize) || 1;
  const pagedParts = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedParts.slice(start, start + pageSize);
  }, [sortedParts, currentPage, pageSize]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
    setMobileVisibleCount(6);
  }, [selectedAssembly, searchQuery, isReadyDispatchOnly, selectedBrands, priceMax, sortOption]);

  const resetFilters = () => {
    setSelectedAssembly("all");
    setSearchQuery("");
    setIsReadyDispatchOnly(false);
    setSelectedTrims(["All Editions (2021-2025)"]);
    setSelectedBrands([]);
    setPriceMax(12500);
    setCurrentPage(1);
  };

  const handleToggleTrim = (trim: string) => {
    if (trim === "All Editions (2021-2025)") {
      setSelectedTrims(["All Editions (2021-2025)"]);
    } else {
      setSelectedTrims((prev) => {
        const cleaned = prev.filter((t) => t !== "All Editions (2021-2025)");
        return cleaned.includes(trim)
          ? cleaned.filter((t) => t !== trim)
          : [...cleaned, trim];
      });
    }
    setCurrentPage(1);
  };

  const handleToggleBrand = (brand: string) => {
    setSelectedBrands((prev) =>
      prev.includes(brand) ? prev.filter((b) => b !== brand) : [...prev, brand]
    );
    setCurrentPage(1);
  };

  const activeFilterCount =
    selectedBrands.length + (isReadyDispatchOnly ? 1 : 0) + (priceMax < 12500 ? 1 : 0);

  return (
    <div className="space-y-6">
      {/* 1. Assembly tabs */}
      {/* 1. Assembly tabs */}
<div className="no-scrollbar overflow-x-auto overflow-y-hidden">
  <div className="flex w-full min-w-max gap-1 border-b border-line">
    {bike.assemblies.map((asm) => {
      const count = assemblyCounts[asm.id] ?? asm.count;
      const isActive = selectedAssembly === asm.id;
      return (
        <button
          key={asm.id}
          onClick={() => {
            setSelectedAssembly(asm.id);
            setCurrentPage(1);
          }}
          aria-pressed={isActive}
          className={`-mb-px flex shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap border-b-2 px-3.5 py-2.5 text-[13.5px] transition-colors ${
            isActive
              ? "border-heritage font-medium text-ink"
              : "border-transparent text-mute hover:text-ink"
          }`}
        >
          <span>{asm.name}</span>
          <span className="text-[12px] text-mute">{count}</span>
        </button>
      );
    })}
  </div>
</div>
      {/* 2. Search and controls */}
      <div className="space-y-3">
        {/* Mobile search */}
        <div className="relative md:hidden">
          <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-mute" strokeWidth={1.5} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`Search ${bike.name} parts (e.g. sprocket, gasket)`}
            className="field h-11 rounded-control pl-10 pr-10 text-[13px]"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              aria-label="Clear search"
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-mute hover:text-ink"
            >
              <X className="size-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {/* Mobile / tablet filter button */}
            <button
              onClick={() => setIsFilterDrawerOpen(true)}
              className="flex h-9 cursor-pointer items-center gap-1.5 rounded-control border border-line bg-canvas px-3 text-[13px] text-ink transition-colors hover:border-ink lg:hidden"
            >
              <SlidersHorizontal className="size-3.5 text-heritage" strokeWidth={1.5} />
              <span>Filters</span>
              {activeFilterCount > 0 && (
                <span className="grid size-4 place-items-center rounded-full bg-heritage text-[10px] text-white">
                  {activeFilterCount}
                </span>
              )}
            </button>

            <p className="text-[13.5px] text-mute">
              <span className="--font-fraunces text-[17px] text-ink font-semibold">
                {sortedParts.length}
              </span>{" "}
              {sortedParts.length === 1 ? "part" : "parts"}
            </p>

            {selectedAssembly !== "all" && (
              <div className="hidden items-center gap-2 lg:flex">
                <button
                  onClick={resetFilters}
                  className="cursor-pointer text-[12.5px] text-mute underline decoration-heritage decoration-1 underline-offset-4 transition-colors hover:text-ink"
                >
                  Clear filters
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden items-center gap-1.5 text-[12.5px] text-mute sm:inline-flex lg:hidden">
              <ShieldCheck className="size-3.5 text-heritage" strokeWidth={1.5} />
              100% OEM validated
            </span>

            {/* Sort */}
            <div className="relative">
              <select
                value={sortOption}
                onChange={(e) => setSortOption(e.target.value as any)}
                aria-label="Sort parts"
                className="field h-9 cursor-pointer appearance-none truncate rounded-control bg-canvas pl-3 pr-8 text-[13px]"
              >
                <option value="recommended">Recommended</option>
                <option value="price-asc">Price: low to high</option>
                <option value="price-desc">Price: high to low</option>
                <option value="discount">Biggest discount</option>
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-mute"
                strokeWidth={1.5}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 3. Sidebar + products */}
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12 lg:gap-6">
        {/* Sidebar filters (desktop) */}
        <aside className="hidden space-y-5 rounded-card border border-line bg-canvas p-4 lg:col-span-3 lg:block">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <span className="--font-fraunces text-[18px] font-medium tracking-[-0.01em] text-ink">
              Filters
            </span>
            <button
              onClick={resetFilters}
              className="flex cursor-pointer items-center gap-1 text-[12.5px] text-mute transition-colors hover:text-ink"
            >
              <RotateCcw className="size-3" strokeWidth={1.5} /> Reset
            </button>
          </div>

          {/* Assembly */}
          <div className="space-y-2.5">
            <h4 className="text-[13px] font-medium text-ink">Assembly</h4>
            <div className="space-y-1 text-[13.5px]">
              {bike.assemblies
                .filter((a) => a.id !== "all")
                .map((asm) => (
                  <label
                    key={asm.id}
                    className="flex cursor-pointer select-none items-center justify-between py-1 text-mute transition-colors hover:text-ink"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={selectedAssembly === asm.id}
                        onChange={() => setSelectedAssembly(asm.id)}
                        className="size-4 cursor-pointer rounded accent-heritage"
                      />
                      <span className="truncate">{asm.name}</span>
                    </div>
                    <span className="text-[12px] text-mute/80">{asm.count}</span>
                  </label>
                ))}
            </div>
          </div>

          {/* Price */}
          <div className="space-y-2 border-t border-line pt-4">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-medium text-ink">Price</span>
              <span className="font-sans text-[12.5px] font-bold text-ink">
                {inr(185)} – {inr(priceMax)}
              </span>
            </div>
            <input
              type="range"
              min={500}
              max={12500}
              step={250}
              value={priceMax}
              onChange={(e) => setPriceMax(Number(e.target.value))}
              aria-label="Maximum price"
              className="w-full cursor-pointer accent-heritage"
            />
            <div className="flex justify-between font-sans text-[11.5px] font-bold text-mute">
              <span>{inr(185)}</span>
              <span>{inr(12500)}</span>
            </div>
          </div>
        </aside>

        {/* Products */}
        <div className="space-y-6 lg:col-span-9">
          {sortedParts.length === 0 ? (
            <div className="rounded-panel border border-line bg-canvas p-8 py-16 text-center">
              <Image
                src="/images/logo.webp"
                alt="RoyalSpares.in – Genuine Royal Enfield spare parts"
                width={453}
                height={229}
                className="mx-auto mb-4 h-12 w-auto object-contain opacity-80 dark:invert"
              />
              <p className="--font-fraunces text-[20px] font-medium text-ink">
                No parts match these filters
              </p>
              <p className="mx-auto mt-1.5 max-w-sm text-[13.5px] leading-6 text-mute">
                Clear the search or reset the filters to see every part for this motorcycle.
              </p>
              <button onClick={resetFilters} className="btn-secondary mt-5 h-10 cursor-pointer px-4 text-[13px]">
                Reset filters
              </button>
            </div>
          ) : (
            <>
              {/* Tablet and desktop grid */}
              <div
                className={`hidden gap-2.5 md:grid lg:gap-3 ${
                  viewMode === "grid" ? "grid-cols-2 lg:grid-cols-3" : "grid-cols-1"
                }`}
              >
                {pagedParts.map((item) => {
                  const inCart = isInCart(item.partId);
                  return (
                    <article key={item.id} className="card card-hover group flex flex-col p-3">
                      <div className="flex items-center justify-between gap-2">
                        <Link
                          href={`/parts/${item.partId}`}
                          className="flex min-w-0 items-center gap-1.5 truncate text-[12px] text-mute transition-colors hover:text-ink font-semibold"
                        >
                          {/* <span className="size-1 shrink-0 bg-heritage" aria-hidden /> */}
                          #{item.oem}
                        </Link>
                        <WishlistButton productId={item.partId} size="sm" />
                      </div>

                      <Link
                        href={`/parts/${item.partId}`}
                        className="mt-2.5 flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-control bg-gradient-to-b from-canvas to-well/70 p-2"
                      >
                        {item.img ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img src={item.img} alt={item.name} className="h-full w-full object-contain" />
                        ) : (
                          <PartOemBadge oem={item.oem} name={item.name} />
                        )}
                      </Link>

                      <Link href={`/parts/${item.partId}`} className="mt-3 block">
                        <h3 className="line-clamp-1 text-[14.5px] font-medium leading-5 text-ink">{item.name}</h3>
                      </Link>
                      <p className="mt-1 line-clamp-2 text-[12.5px] leading-5 text-mute">{item.description}</p>

                      <p className="mt-2.5 flex items-center gap-1 truncate text-[12px] text-stock">
                        <Check className="size-3.5 shrink-0" strokeWidth={1.75} />
                        <span className="truncate">Fits {bike.name}</span>
                      </p>

                      <div className="mt-auto flex items-end justify-between gap-3 border-t border-line/70 pt-3">
                        <div className="min-w-0">
                          <span className="block font-sans text-[21px] font-bold leading-6 tracking-tight text-ink">
                            {inr(item.price)}
                          </span>
                          <p className="mt-0.5 flex flex-wrap items-baseline gap-x-2 text-[12px]">
                            <span className="font-sans font-bold text-mute line-through">{inr(item.mrp)}</span>
                            {item.mrp > item.price && (
                              <span className="text-stock">
                                {item.discountPct}% off, save <span className="font-sans font-bold">{inr(item.mrp - item.price)}</span>
                              </span>
                            )}
                          </p>
                        </div>
                        <button
                          onClick={() =>
                            add({
                              id: item.partId,
                              name: item.name,
                              price: item.price,
                              img: item.img,
                              oem: item.oem,
                            })
                          }
                          className={`btn-add shrink-0 cursor-pointer transition-colors ${
                            inCart ? "border-stock bg-stock text-white hover:bg-stock/90" : ""
                          }`}
                          aria-label={`Add ${item.name} to bag`}
                        >
                          {inCart ? (
                            <>
                              <Check className="size-3.5" />
                              <span>Added</span>
                            </>
                          ) : (
                            <>
                              <ShoppingBag className="size-3.5" />
                              <span>Add</span>
                            </>
                          )}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Mobile list */}
              <div className="space-y-2.5 md:hidden">
                {sortedParts.slice(0, mobileVisibleCount).map((item) => {
                  const inCart = isInCart(item.partId);
                  return (
                    <article key={item.id} className="card card-hover flex items-stretch overflow-hidden">
                      <Link
                        href={`/parts/${item.partId}`}
                        className="flex w-28 shrink-0 items-center justify-center overflow-hidden border-r border-line/60 bg-gradient-to-b from-canvas to-well/70 p-2 sm:w-32"
                      >
                        {item.img ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img src={item.img} alt={item.name} className="h-full max-h-36 w-full object-contain" />
                        ) : (
                          <PartOemBadge oem={item.oem} name={item.name} />
                        )}
                      </Link>

                      <div className="flex min-w-0 flex-1 flex-col justify-between gap-2 p-3">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <Link
                              href={`/parts/${item.partId}`}
                              className="flex min-w-0 items-center gap-1.5 truncate text-[11.5px] text-mute"
                            >
                              {/* <span className="size-1 shrink-0 bg-heritage" aria-hidden /> */}
                              #{item.oem}
                            </Link>
                            <WishlistButton productId={item.partId} size="sm" />
                          </div>

                          <Link href={`/parts/${item.partId}`} className="block">
                            <h4 className="line-clamp-2 text-[14.5px] font-medium leading-5 text-ink">{item.name}</h4>
                          </Link>

                          <p className="flex items-center gap-1 truncate text-[12px] text-stock">
                            <Check className="size-3.5 shrink-0" strokeWidth={1.75} />
                            <span className="truncate">Fits {bike.name}</span>
                          </p>

                          <div className="flex flex-wrap items-baseline gap-x-2 pt-0.5">
                            <span className="font-sans text-[19px] font-bold leading-6 tracking-tight text-ink">
                              {inr(item.price)}
                            </span>
                            {item.mrp > item.price && (
                              <span className="font-sans text-[12px] font-bold text-mute line-through">{inr(item.mrp)}</span>
                            )}
                            {item.discountPct > 0 && (
                              <span className="text-[12px] text-stock">{item.discountPct}% off</span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 border-t border-line/60 pt-2.5">
                          <p className="flex min-w-0 items-center gap-1.5 truncate text-[12px] text-stock">
                            <Truck className="size-3.5 shrink-0" strokeWidth={1.5} />
                            <span className="truncate">Ready to dispatch</span>
                          </p>

                          <button
                            onClick={() =>
                              add({
                                id: item.partId,
                                name: item.name,
                                price: item.price,
                                img: item.img,
                                oem: item.oem,
                                subtext: item.description || item.fitmentLabel,
                              })
                            }
                            className={`btn-add shrink-0 cursor-pointer transition-colors ${
                              inCart ? "border-stock bg-stock text-white hover:bg-stock/90" : ""
                            }`}
                            aria-label={`Add ${item.name} to bag`}
                          >
                            {inCart ? (
                              <>
                                <Check className="size-3.5" />
                                <span>Added</span>
                              </>
                            ) : (
                              <>
                                <Plus className="size-3.5" />
                                <span>Add</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}

                {/* Progress and load more */}
                <div className="space-y-3 pt-4 text-center">
                  <div className="flex items-center justify-center gap-3">
                    <div className="h-px w-24 overflow-hidden bg-line">
                      <div
                        className="h-full bg-heritage"
                        style={{
                          width: `${Math.min(100, (mobileVisibleCount / sortedParts.length) * 100)}%`,
                        }}
                      />
                    </div>
                    <span className="text-[12.5px] text-mute">
                      {Math.min(mobileVisibleCount, sortedParts.length)} of {sortedParts.length} parts
                    </span>
                  </div>

                  {mobileVisibleCount < sortedParts.length && (
                    <button
                      onClick={() => setMobileVisibleCount((prev) => prev + 10)}
                      className="btn-secondary flex h-11 w-full cursor-pointer items-center justify-center gap-1.5 text-[13px]"
                    >
                      <span>Show 10 more</span>
                      <ChevronDown className="size-4" strokeWidth={1.5} />
                    </button>
                  )}
                </div>
              </div>

              {/* Tablet and desktop pagination */}
              <div className="hidden items-center justify-between border-t border-line pt-5 text-[12.5px] text-mute md:flex">
                <span>
                  {(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, sortedParts.length)} of{" "}
                  {sortedParts.length} parts
                  <span className="ml-2 text-mute/70">
                    Page {currentPage} of {totalPages}
                  </span>
                </span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    aria-label="Previous page"
                    className="grid size-8 cursor-pointer place-items-center rounded-control border border-line bg-canvas text-mute transition-colors hover:border-ink hover:text-ink disabled:opacity-40 disabled:hover:border-line disabled:hover:text-mute"
                  >
                    <ChevronLeft className="size-4" strokeWidth={1.5} />
                  </button>
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    let pageNum = i + 1;
                    if (totalPages > 5 && currentPage > 3) {
                      pageNum = Math.min(currentPage - 2 + i, totalPages);
                    }
                    return (
                      <button
                        key={pageNum}
                        onClick={() => setCurrentPage(pageNum)}
                        aria-current={currentPage === pageNum ? "page" : undefined}
                        className={`grid size-8 cursor-pointer place-items-center rounded-control text-[13px] transition-colors ${
                          currentPage === pageNum
                            ? "bg-ink text-white"
                            : "border border-line bg-canvas text-mute hover:border-ink hover:text-ink"
                        }`}
                      >
                        {pageNum}
                      </button>
                    );
                  })}
                  <button
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                    aria-label="Next page"
                    className="grid size-8 cursor-pointer place-items-center rounded-control border border-line bg-canvas text-mute transition-colors hover:border-ink hover:text-ink disabled:opacity-40 disabled:hover:border-line disabled:hover:text-mute"
                  >
                    <ChevronRight className="size-4" strokeWidth={1.5} />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* 4. Mobile and tablet filter drawer */}
      {isFilterDrawerOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden lg:hidden" role="dialog" aria-modal="true" aria-label="Filters">
          <div className="fixed inset-0 bg-ink/40" onClick={() => setIsFilterDrawerOpen(false)} />

          <div className="fixed inset-y-0 right-0 flex max-w-full pl-10">
            <div className="flex w-screen max-w-sm flex-col border-l border-line bg-canvas">
              <div className="flex items-center justify-between border-b border-line px-5 py-4">
                <h3 className="--font-fraunces text-[20px] font-medium tracking-[-0.01em] text-ink">
                  Filters
                </h3>
                <button
                  onClick={() => setIsFilterDrawerOpen(false)}
                  aria-label="Close filters"
                  className="grid size-8 cursor-pointer place-items-center rounded-control text-mute transition-colors hover:bg-well hover:text-ink"
                >
                  <X className="size-4" />
                </button>
              </div>

              <div className="flex-1 space-y-5 overflow-y-auto p-5">
                {/* Assembly */}
                <div>
                  <h4 className="mb-2 text-[13px] font-medium text-ink">Assembly</h4>
                  <div className="space-y-2.5 text-[14px]">
                    {bike.assemblies
                      .filter((a) => a.id !== "all")
                      .map((asm) => {
                        const count = assemblyCounts[asm.id] ?? asm.count;
                        return (
                          <label key={asm.id} className="flex cursor-pointer items-center justify-between text-mute">
                            <span className="flex items-center gap-2.5">
                              <input
                                type="checkbox"
                                checked={selectedAssembly === asm.id}
                                onChange={() => {
                                  setSelectedAssembly(selectedAssembly === asm.id ? "all" : asm.id);
                                  setCurrentPage(1);
                                }}
                                className="size-4 rounded accent-heritage"
                              />
                              {asm.name}
                            </span>
                            <span className="text-[12px] text-mute/80">{count}</span>
                          </label>
                        );
                      })}
                  </div>
                </div>

                <div className="border-t border-line pt-4">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[13px] font-medium text-ink">Max price</span>
                    <span className="font-sans text-[13px] font-bold text-ink">{inr(priceMax)}</span>
                  </div>
                  <input
                    type="range"
                    min={500}
                    max={12500}
                    step={250}
                    value={priceMax}
                    onChange={(e) => setPriceMax(Number(e.target.value))}
                    aria-label="Maximum price"
                    className="w-full accent-heritage"
                  />
                </div>
              </div>

              <div className="flex gap-2 border-t border-line bg-offset p-4">
                <button onClick={resetFilters} className="btn-secondary h-11 flex-1 cursor-pointer text-[13px]">
                  Reset
                </button>
                <button
                  onClick={() => setIsFilterDrawerOpen(false)}
                  className="btn-primary h-11 flex-1 cursor-pointer text-[13px]"
                >
                  Show {sortedParts.length} {sortedParts.length === 1 ? "part" : "parts"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}