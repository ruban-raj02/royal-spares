"use client";
import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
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
  X,
  Truck,
} from "lucide-react";
import {
  CategoryDetail,
  CategoryProductItem,
  formatShortFitText,
  getCategoryProducts,
  inr,
} from "@/lib/data";
import { useCart } from "@/components/cart";
import { PartOemBadge } from "@/components/ui/part-oem-badge";
import { isProductMatchingBike } from "@/lib/api";
import { WishlistButton } from "@/components/wishlist";


export function CategoryCatalog({
  category,
  selectedBikeFilter,
  initialProducts,
}: {
  category: CategoryDetail;
  selectedBikeFilter: string;
  initialProducts?: CategoryProductItem[];
}) {
  const { add, isInCart } = useCart();
  const [productsList, setProductsList] = useState<CategoryProductItem[]>(
    initialProducts && initialProducts.length > 0
      ? initialProducts
      : getCategoryProducts(category.slug)
  );

  useEffect(() => {
    if (initialProducts && initialProducts.length > 0) {
      setProductsList(initialProducts);
    }
  }, [initialProducts]);

  const allProducts = productsList;

  // Real sub-category counts computed dynamically from all products
  const subCategoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: allProducts.length };
    for (const p of allProducts) {
      if (p.subCategory) {
        counts[p.subCategory] = (counts[p.subCategory] || 0) + 1;
      }
    }
    return counts;
  }, [allProducts]);

  // States
  const [selectedSubCat, setSelectedSubCat] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedModels, setSelectedModels] = useState<string[]>(
    selectedBikeFilter !== "all" ? [selectedBikeFilter] : []
  );
  const [selectedMount, setSelectedMount] = useState<"all" | "front" | "rear" | "dual">("all");
  const [maxPrice, setMaxPrice] = useState(4850);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [sortOption, setSortOption] = useState<"relevance" | "price-asc" | "price-desc" | "discount">("relevance");
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);
  const [mobileVisibleCount, setMobileVisibleCount] = useState(8);
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 12;

  // Filter definitions
  const modelOptions = useMemo(() => {
    const list = [
      { name: "Classic 350", slug: "classic-350" },
      { name: "Bullet 350", slug: "bullet-350" },
      { name: "Hunter 350", slug: "hunter-350" },
      { name: "Meteor 350", slug: "meteor-350" },
      { name: "Himalayan 450", slug: "himalayan-450" },
      { name: "Interceptor 650", slug: "interceptor-650" },
      { name: "Continental GT 650", slug: "continental-gt-650" },
    ];
    return list.map((m) => ({
      ...m,
      count: allProducts.filter((p) => isProductMatchingBike(p, m.slug)).length,
    }));
  }, [allProducts]);

  // Filter logic
  const filteredProducts = useMemo(() => {
    return allProducts.filter((item) => {
      // Sub-category
      if (selectedSubCat !== "all" && item.subCategory !== selectedSubCat) return false;

      // Global bike filter from hero
      if (
        selectedBikeFilter !== "all" &&
        !isProductMatchingBike(item, selectedBikeFilter)
      ) {
        return false;
      }

      // Sidebar bike models
      if (
        selectedModels.length > 0 &&
        !selectedModels.some((m) => isProductMatchingBike(item, m))
      ) {
        return false;
      }

      // Mount position
      if (selectedMount !== "all" && item.mountPosition !== selectedMount) return false;

      // Price
      if (item.price > maxPrice) return false;

      // Search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const match =
          item.name.toLowerCase().includes(q) ||
          item.oem.toLowerCase().includes(q) ||
          item.fitsText.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q);
        if (!match) return false;
      }

      return true;
    });
  }, [
    allProducts,
    selectedSubCat,
    selectedBikeFilter,
    selectedModels,
    selectedMount,
    maxPrice,
    searchQuery,
  ]);

  // Sorting
  const sortedProducts = useMemo(() => {
    const list = [...filteredProducts];
    if (sortOption === "price-asc") {
      list.sort((a, b) => a.price - b.price);
    } else if (sortOption === "price-desc") {
      list.sort((a, b) => b.price - a.price);
    } else if (sortOption === "discount") {
      list.sort((a, b) => b.discountPct - a.discountPct);
    }
    return list;
  }, [filteredProducts, sortOption]);

  // Pagination calculation
  const totalPages = Math.ceil(sortedProducts.length / pageSize) || 1;
  const pagedProducts = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedProducts.slice(start, start + pageSize);
  }, [sortedProducts, currentPage, pageSize]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
    setMobileVisibleCount(8);
  }, [
    selectedSubCat,
    selectedBikeFilter,
    selectedModels,
    selectedMount,
    maxPrice,
    searchQuery,
    sortOption,
  ]);

  const resetFilters = () => {
    setSelectedSubCat("all");
    setSearchQuery("");
    setSelectedModels([]);
    setSelectedMount("all");
    setMaxPrice(4850);
  };

  const handleToggleModel = (model: string) => {
    setSelectedModels((prev) =>
      prev.includes(model) ? prev.filter((m) => m !== model) : [...prev, model]
    );
  };

  const activeFilterCount =
    selectedModels.length + (selectedMount !== "all" ? 1 : 0);

  const mountButtonClass = (active: boolean) =>
    `rounded-control border py-1.5 text-center text-[12.5px] transition-colors cursor-pointer ${
      active
        ? "border-heritage bg-heritage text-white"
        : "border-line bg-canvas text-mute hover:border-ink hover:text-ink"
    }`;

  const scrollToParts = () =>
    document.getElementById("category-parts-view")?.scrollIntoView({ behavior: "smooth" });

  return (
    <div className="space-y-6">
      {/* 1. Sub-category tabs */}
      <div className="no-scrollbar overflow-x-auto overflow-y-hidden">
        <div className="flex w-full min-w-max gap-1 border-b border-line">
          {category.subCategories.map((sub) => {
            const count = subCategoryCounts[sub.id] ?? sub.count;
            const isActive = selectedSubCat === sub.id;
            return (
              <button
                key={sub.id}
                onClick={() => setSelectedSubCat(sub.id)}
                aria-pressed={isActive}
                className={`-mb-px flex shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap border-b-2 px-3.5 py-2.5 text-[13.5px] transition-colors ${
                  isActive
                    ? "border-heritage font-medium text-ink"
                    : "border-transparent text-mute hover:text-ink"
                }`}
              >
                <span>{sub.name}</span>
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
            placeholder={`Search ${category.name} (e.g. pads, caliper, rotor)`}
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
              <span className="--font-fraunces text-[17px] text-ink">
                {sortedProducts.length}
              </span>{" "}
              {sortedProducts.length === 1 ? "part" : "parts"}
            </p>

            {(selectedSubCat !== "all" || activeFilterCount > 0 || searchQuery) && (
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
            {/* Sort */}
            <div className="relative">
              <select
                value={sortOption}
                onChange={(e) => setSortOption(e.target.value as any)}
                aria-label="Sort parts"
                className="field h-9 cursor-pointer appearance-none truncate rounded-control bg-canvas pl-3 pr-8 text-[13px]"
              >
                <option value="relevance">Recommended</option>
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

          {/* Sub-categories */}
          <div className="space-y-2.5">
            <h4 className="text-[13px] font-medium text-ink">Sub-categories</h4>
            <div className="space-y-1 text-[13.5px]">
              {category.subCategories
                .filter((s) => s.id !== "all")
                .map((sub) => (
                  <label
                    key={sub.id}
                    className="flex cursor-pointer select-none items-center justify-between py-1 text-mute transition-colors hover:text-ink"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={selectedSubCat === sub.id}
                        onChange={() =>
                          setSelectedSubCat(selectedSubCat === sub.id ? "all" : sub.id)
                        }
                        className="size-4 cursor-pointer rounded accent-heritage"
                      />
                      <span className="truncate">{sub.name}</span>
                    </div>
                    <span className="text-[12px] text-mute/80">{sub.count}</span>
                  </label>
                ))}
            </div>
          </div>

          {/* Model compatibility */}
          <div className="space-y-2.5 border-t border-line pt-4">
            <h4 className="text-[13px] font-medium text-ink">Model compatibility</h4>
            <div className="space-y-1 text-[13.5px]">
              {modelOptions.map((opt) => (
                <label
                  key={opt.slug}
                  className="flex cursor-pointer select-none items-center justify-between py-1 text-mute transition-colors hover:text-ink"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={selectedModels.includes(opt.slug)}
                      onChange={() => handleToggleModel(opt.slug)}
                      className="size-4 cursor-pointer rounded accent-heritage"
                    />
                    <span className="truncate">{opt.name}</span>
                  </div>
                  <span className="text-[12px] text-mute/80">{opt.count}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Mount position */}
          <div className="space-y-2.5 border-t border-line pt-4">
            <h4 className="text-[13px] font-medium text-ink">Mount position</h4>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSelectedMount(selectedMount === "front" ? "all" : "front")}
                className={mountButtonClass(selectedMount === "front")}
              >
                Front
              </button>
              <button
                type="button"
                onClick={() => setSelectedMount(selectedMount === "rear" ? "all" : "rear")}
                className={mountButtonClass(selectedMount === "rear")}
              >
                Rear
              </button>
              <button
                type="button"
                onClick={() => setSelectedMount(selectedMount === "dual" ? "all" : "dual")}
                className={`col-span-2 ${mountButtonClass(selectedMount === "dual")}`}
              >
                Dual-channel setup
              </button>
            </div>
          </div>

          {/* Price */}
          <div className="space-y-2 border-t border-line pt-4">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-medium text-ink">Price</span>
              <span className="font-sans text-[12.5px] font-bold text-ink">
                {inr(340)} – {inr(maxPrice)}
              </span>
            </div>
            <input
              type="range"
              min={500}
              max={4850}
              step={150}
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              aria-label="Maximum price"
              className="w-full cursor-pointer accent-heritage"
            />
            <div className="flex justify-between font-sans text-[11.5px] font-bold text-mute">
              <span>{inr(340)}</span>
              <span>{inr(4850)}</span>
            </div>
          </div>
        </aside>

        {/* Products */}
        <div id="category-parts-view" className="space-y-6 lg:col-span-9">
          {sortedProducts.length === 0 ? (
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
                Expand the price range or select &ldquo;All RE Models&rdquo; to browse all genuine spares.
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
                {pagedProducts.map((p) => {
                  const inCart = isInCart(p.partId);
                  return (
                    <article key={p.id} className="card card-hover group flex flex-col p-3">
                      <div className="flex items-center justify-between gap-2">
                        <Link
                          href={`/parts/${p.partId}`}
                          className="flex min-w-0 items-center gap-1.5 truncate text-[12px] font-semibold text-mute transition-colors hover:text-ink"
                        >
                          #{p.oem}
                        </Link>
                        <WishlistButton productId={p.partId} size="sm" />
                      </div>

                      <Link
                        href={`/parts/${p.partId}`}
                        className="mt-2.5 flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-control bg-gradient-to-b from-canvas to-well/70 p-2"
                      >
                        {p.img ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img src={p.img} alt={p.name} className="h-full w-full object-contain" />
                        ) : (
                          <PartOemBadge oem={p.oem} name={p.name} />
                        )}
                      </Link>

                      <Link href={`/parts/${p.partId}`} className="mt-3 block">
                        <h3 className="line-clamp-1 text-[14.5px] font-medium leading-5 text-ink">{p.name}</h3>
                      </Link>
                      <p className="mt-1 line-clamp-2 text-[12.5px] leading-5 text-mute">{p.description}</p>

                      <p className="mt-2.5 flex items-center gap-1 truncate text-[12px] text-stock">
                        <Check className="size-3.5 shrink-0" strokeWidth={1.75} />
                        <span className="truncate">{p.fitsText}</span>
                      </p>

                      <div className="mt-auto flex items-end justify-between gap-3 border-t border-line/70 pt-3">
                        <div className="min-w-0">
                          <span className="block font-sans text-[21px] font-bold leading-6 tracking-tight text-ink">
                            {inr(p.price)}
                          </span>
                          <p className="mt-0.5 flex flex-wrap items-baseline gap-x-2 text-[12px]">
                            <span className="font-sans font-bold text-mute line-through">{inr(p.mrp)}</span>
                            {p.mrp > p.price && (
                              <span className="text-stock">
                                {p.discountPct}% off, save <span className="font-sans font-bold">{inr(p.mrp - p.price)}</span>
                              </span>
                            )}
                          </p>
                        </div>
                        <button
                          onClick={() =>
                            add({
                              id: p.partId,
                              name: p.name,
                              price: p.price,
                              img: p.img,
                              oem: p.oem,
                            })
                          }
                          className={`btn-add shrink-0 cursor-pointer transition-colors ${
                            inCart ? "border-stock bg-stock text-white hover:bg-stock/90" : ""
                          }`}
                          aria-label={`Add ${p.name} to bag`}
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
                {sortedProducts.slice(0, mobileVisibleCount).map((p) => {
                  const inCart = isInCart(p.partId);
                  return (
                    <article key={p.id} className="card card-hover flex items-stretch overflow-hidden">
                      <Link
                        href={`/parts/${p.partId}`}
                        className="flex w-28 shrink-0 items-center justify-center overflow-hidden border-r border-line/60 bg-gradient-to-b from-canvas to-well/70 p-2 sm:w-32"
                      >
                        {p.img ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img src={p.img} alt={p.name} className="h-full max-h-36 w-full object-contain" />
                        ) : (
                          <PartOemBadge oem={p.oem} name={p.name} />
                        )}
                      </Link>

                      <div className="flex min-w-0 flex-1 flex-col justify-between gap-2 p-3">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <Link
                              href={`/parts/${p.partId}`}
                              className="flex min-w-0 items-center gap-1.5 truncate text-[11.5px] text-mute"
                            >
                              #{p.oem}
                            </Link>
                            <WishlistButton productId={p.partId} size="sm" />
                          </div>

                          <Link href={`/parts/${p.partId}`} className="block">
                            <h4 className="line-clamp-2 text-[14.5px] font-medium leading-5 text-ink">{p.name}</h4>
                          </Link>

                          <p className="flex items-center gap-1 truncate text-[12px] text-stock">
                            <Check className="size-3.5 shrink-0" strokeWidth={1.75} />
                            <span className="truncate">
                              {formatShortFitText(
                                p.fitsText,
                                p.name,
                                selectedModels.length === 1
                                  ? modelOptions.find((m) => m.slug === selectedModels[0])?.name
                                  : undefined
                              )}
                            </span>
                          </p>

                          <div className="flex flex-wrap items-baseline gap-x-2 pt-0.5">
                            <span className="font-sans text-[19px] font-bold leading-6 tracking-tight text-ink">
                              {inr(p.price)}
                            </span>
                            {p.mrp > p.price && (
                              <span className="font-sans text-[12px] font-bold text-mute line-through">{inr(p.mrp)}</span>
                            )}
                            {p.discountPct > 0 && (
                              <span className="text-[12px] text-stock">{p.discountPct}% off</span>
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
                                id: p.partId,
                                name: p.name,
                                price: p.price,
                                img: p.img,
                                oem: p.oem,
                                subtext: p.description || p.fitsText,
                              })
                            }
                            className={`btn-add shrink-0 cursor-pointer transition-colors ${
                              inCart ? "border-stock bg-stock text-white hover:bg-stock/90" : ""
                            }`}
                            aria-label={`Add ${p.name} to bag`}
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
                          width: `${Math.min(100, (mobileVisibleCount / sortedProducts.length) * 100)}%`,
                        }}
                      />
                    </div>
                    <span className="text-[12.5px] text-mute">
                      {Math.min(mobileVisibleCount, sortedProducts.length)} of {sortedProducts.length} parts
                    </span>
                  </div>

                  {mobileVisibleCount < sortedProducts.length && (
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
                  {Math.min((currentPage - 1) * pageSize + 1, sortedProducts.length)}–
                  {Math.min(currentPage * pageSize, sortedProducts.length)} of {sortedProducts.length} parts
                  <span className="ml-2 text-mute/70">
                    Page {currentPage} of {totalPages}
                  </span>
                </span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => {
                      setCurrentPage((p) => Math.max(1, p - 1));
                      scrollToParts();
                    }}
                    disabled={currentPage === 1}
                    aria-label="Previous page"
                    className="grid size-8 cursor-pointer place-items-center rounded-control border border-line bg-canvas text-mute transition-colors hover:border-ink hover:text-ink disabled:opacity-40 disabled:hover:border-line disabled:hover:text-mute"
                  >
                    <ChevronLeft className="size-4" strokeWidth={1.5} />
                  </button>
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    let pageNum = i + 1;
                    if (totalPages > 5 && currentPage > 3) {
                      pageNum = Math.min(currentPage - 2 + i, totalPages - 4 + i);
                    }
                    return (
                      <button
                        key={pageNum}
                        onClick={() => {
                          setCurrentPage(pageNum);
                          scrollToParts();
                        }}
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
                    onClick={() => {
                      setCurrentPage((p) => Math.min(totalPages, p + 1));
                      scrollToParts();
                    }}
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
                {/* Mount position */}
                <div>
                  <h4 className="mb-2 text-[13px] font-medium text-ink">Mount position</h4>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedMount(selectedMount === "front" ? "all" : "front")}
                      className={mountButtonClass(selectedMount === "front")}
                    >
                      Front
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedMount(selectedMount === "rear" ? "all" : "rear")}
                      className={mountButtonClass(selectedMount === "rear")}
                    >
                      Rear
                    </button>
                  </div>
                </div>

                {/* Sub-categories */}
                <div className="border-t border-line pt-4">
                  <h4 className="mb-2 text-[13px] font-medium text-ink">Sub-categories</h4>
                  <div className="space-y-2.5 text-[14px]">
                    {category.subCategories
                      .filter((s) => s.id !== "all")
                      .map((sub) => (
                        <label key={sub.id} className="flex cursor-pointer items-center justify-between text-mute">
                          <span className="flex items-center gap-2.5">
                            <input
                              type="checkbox"
                              checked={selectedSubCat === sub.id}
                              onChange={() =>
                                setSelectedSubCat(selectedSubCat === sub.id ? "all" : sub.id)
                              }
                              className="size-4 rounded accent-heritage"
                            />
                            {sub.name}
                          </span>
                          <span className="text-[12px] text-mute/80">{sub.count}</span>
                        </label>
                      ))}
                  </div>
                </div>

                {/* Model compatibility */}
                <div className="border-t border-line pt-4">
                  <h4 className="mb-2 text-[13px] font-medium text-ink">Model compatibility</h4>
                  <div className="space-y-2.5 text-[14px]">
                    {modelOptions.map((opt) => (
                      <label key={opt.slug} className="flex cursor-pointer items-center justify-between text-mute">
                        <span className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={selectedModels.includes(opt.slug)}
                            onChange={() => handleToggleModel(opt.slug)}
                            className="size-4 rounded accent-heritage"
                          />
                          {opt.name}
                        </span>
                        <span className="text-[12px] text-mute/80">{opt.count}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Price */}
                <div className="border-t border-line pt-4">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[13px] font-medium text-ink">Max price</span>
                    <span className="font-sans text-[13px] font-bold text-ink">{inr(maxPrice)}</span>
                  </div>
                  <input
                    type="range"
                    min={500}
                    max={4850}
                    step={150}
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(Number(e.target.value))}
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
                  Show {sortedProducts.length} {sortedProducts.length === 1 ? "part" : "parts"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}