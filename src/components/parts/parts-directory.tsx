"use client";
import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import {
  Search,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ShoppingBag,
  X,
  Package,
  Check,
} from "lucide-react";
import { CatalogPartItem, formatShortFitText, inr } from "@/lib/data";
import { useCart } from "@/components/cart";
import { PartOemBadge } from "@/components/ui/part-oem-badge";
import { WishlistButton } from "@/components/wishlist";


const CATEGORY_TABS = [
  { id: "all", label: "All Systems" },
  { id: "engine-filters", label: "Engine & Filters" },
  { id: "brakes-hydraulics", label: "Brakes & Hydraulics" },
  { id: "chain-sprockets", label: "Chain & Sprockets" },
  { id: "cables-controls", label: "Cables & Controls" },
  { id: "electrical-ignition", label: "Electrical & ECU" },
  { id: "body-chassis", label: "Body & Chassis" },
];

const BIKE_TABS = [
  { id: "all", label: "All Motorcycles" },
  { id: "classic-350", label: "Classic 350" },
  { id: "bullet-350", label: "Bullet 350" },
  { id: "meteor-350", label: "Meteor 350" },
  { id: "hunter-350", label: "Hunter 350" },
  { id: "himalayan-450", label: "Himalayan 450" },
  { id: "interceptor-650", label: "Interceptor 650" },
  { id: "continental-gt-650", label: "Continental GT 650" },
];

export function PartsDirectory({
  initialParts = [],
  totalCount = 683,
}: {
  initialParts: CatalogPartItem[];
  totalCount?: number;
}) {
  const { add, isInCart } = useCart();
  const [partsList, setPartsList] = useState<CatalogPartItem[]>(initialParts);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedBike, setSelectedBike] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [sortOption, setSortOption] = useState<"recommended" | "price-asc" | "price-desc" | "discount">("recommended");
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 16;

  // Filter logic
  const filteredParts = useMemo(() => {
    return partsList.filter((item) => {
      // Category filter
      if (selectedCategory !== "all") {
        if (selectedCategory === "engine-filters" && item.assembly !== "engine") return false;
        if (selectedCategory === "brakes-hydraulics" && item.assembly !== "brakes") return false;
        if (selectedCategory === "chain-sprockets" && item.assembly !== "transmission") return false;
        if (selectedCategory === "electrical-ignition" && item.assembly !== "electrical") return false;
        if (selectedCategory === "body-chassis" && item.assembly !== "suspension") return false;
      }

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const match =
          item.name.toLowerCase().includes(q) ||
          item.oem.toLowerCase().includes(q) ||
          item.specLabel.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.fitmentLabel.toLowerCase().includes(q);
        if (!match) return false;
      }

      return true;
    });
  }, [partsList, selectedCategory, searchQuery]);

  // Sort logic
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

  // Pagination
  const totalPages = Math.ceil(sortedParts.length / pageSize) || 1;
  const pagedParts = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedParts.slice(start, start + pageSize);
  }, [sortedParts, currentPage, pageSize]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedCategory, selectedBike, searchQuery, sortOption]);

  // If bike filter changes, fetch matching parts from API
  useEffect(() => {
    if (selectedBike === "all") {
      setPartsList(initialParts);
      return;
    }
    fetch(`/api/parts?bike=${selectedBike}&limit=100&format=catalog`)
      .then((res) => res.json())
      .then((json) => {
        if (json.data && json.data.length > 0) {
          setPartsList(json.data);
        }
      })
      .catch(() => {});
  }, [selectedBike, initialParts]);

  // Heavy PDP caching on click
  const handlePartClick = (item: CatalogPartItem) => {
    try {
      sessionStorage.setItem(`royal_part_${item.partId}`, JSON.stringify(item));
      if (item.oem) sessionStorage.setItem(`royal_part_${item.oem}`, JSON.stringify(item));
    } catch {}
  };

  const resetAll = () => {
    setSearchQuery("");
    setSelectedCategory("all");
    setSelectedBike("all");
  };

  const hasActiveFilters =
    selectedCategory !== "all" || selectedBike !== "all" || searchQuery.trim() !== "";

  return (
    <div className="space-y-6">
      {/* 1. Category tabs */}
      <div className="no-scrollbar overflow-x-auto overflow-y-hidden">
        <div className="flex w-full min-w-max gap-1 border-b border-line">
          {CATEGORY_TABS.map((tab) => {
            const isActive = selectedCategory === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setSelectedCategory(tab.id)}
                aria-pressed={isActive}
                className={`-mb-px flex shrink-0 cursor-pointer items-center whitespace-nowrap border-b-2 px-3.5 py-2.5 text-[13.5px] transition-colors ${
                  isActive
                    ? "border-heritage font-medium text-ink"
                    : "border-transparent text-mute hover:text-ink"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Motorcycle model filter */}
      <div className="no-scrollbar overflow-x-auto">
        <div className="flex min-w-max items-center gap-2 text-[12.5px]">
          <span className="mr-1 text-mute">Motorcycle</span>
          {BIKE_TABS.map((tab) => {
            const isActive = selectedBike === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setSelectedBike(tab.id)}
                aria-pressed={isActive}
                className={`cursor-pointer rounded-control border px-3 py-1.5 transition-colors ${
                  isActive
                    ? "border-heritage bg-heritage text-white"
                    : "border-line bg-canvas text-mute hover:border-ink hover:text-ink"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Search and controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative min-w-[240px] max-w-md flex-1">
          <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-mute" strokeWidth={1.5} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, OEM code or specification"
            className="field h-10 w-full rounded-control pl-10 pr-9 text-[13px]"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-mute hover:text-ink"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-3">
          <p className="text-[13.5px] text-mute">
            <span className="--font-fraunces text-[17px] text-ink">
              {sortedParts.length}
            </span>{" "}
            {sortedParts.length === 1 ? "part" : "parts"}
          </p>

          {hasActiveFilters && (
            <button
              onClick={resetAll}
              className="hidden cursor-pointer text-[12.5px] text-mute underline decoration-heritage decoration-1 underline-offset-4 transition-colors hover:text-ink sm:inline"
            >
              Clear filters
            </button>
          )}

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

      {/* 4. Products */}
      {sortedParts.length === 0 ? (
        <div className="rounded-panel border border-line bg-canvas p-8 py-16 text-center">
          <Package className="mx-auto mb-3 size-9 text-mute/50" strokeWidth={1.25} />
          <p className="--font-fraunces text-[20px] font-medium text-ink">
            No matching parts found
          </p>
          <p className="mx-auto mt-1.5 max-w-sm text-[13.5px] leading-6 text-mute">
            Clear the search or reset the filters to see every part.
          </p>
          <button onClick={resetAll} className="btn-secondary mt-5 h-10 cursor-pointer px-4 text-[13px]">
            Reset filters
          </button>
        </div>
      ) : (
        <>
          <div
            className={`grid ${
              viewMode === "grid"
                ? "grid-cols-2 gap-2 md:grid-cols-3 md:gap-3 lg:grid-cols-4"
                : "grid-cols-1 gap-2.5"
            }`}
          >
            {pagedParts.map((item) => {
              const selectedBikeLabel =
                selectedBike !== "all"
                  ? BIKE_TABS.find((b) => b.id === selectedBike)?.label
                  : undefined;
              const fitText = formatShortFitText(item.fitmentLabel, item.name, selectedBikeLabel);
              const inCart = isInCart(item.partId);
              return (
                <article
                  key={item.id}
                  className="card card-hover group relative flex flex-col justify-between p-2.5 md:p-3"
                >
                  <div>
                    {/* OEM + wishlist */}
                    <div className="flex items-center justify-between gap-1">
                      <Link
                        href={`/parts/${item.partId}`}
                        prefetch={true}
                        onClick={() => handlePartClick(item)}
                        className="min-w-0 truncate text-[11.5px] font-semibold text-mute transition-colors hover:text-ink"
                      >
                        #{item.oem}
                      </Link>
                      <WishlistButton productId={item.partId} size="sm" />
                    </div>

                    {/* Image */}
                    <Link
                      href={`/parts/${item.partId}`}
                      prefetch={true}
                      onClick={() => handlePartClick(item)}
                      className="mt-2 flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-control bg-gradient-to-b from-canvas to-well/70 p-1.5 md:p-2"
                    >
                      {item.img ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img src={item.img} alt={item.name} className="h-full w-full object-contain" />
                      ) : (
                        <PartOemBadge oem={item.oem} name={item.name} />
                      )}
                    </Link>

                    {/* Title */}
                    <Link
                      href={`/parts/${item.partId}`}
                      prefetch={true}
                      onClick={() => handlePartClick(item)}
                      className="mt-2.5 block"
                    >
                      <h3 className="line-clamp-2 min-h-[2.6em] text-[13.5px] font-medium leading-snug text-ink md:text-[14px]">
                        {item.name}
                      </h3>
                    </Link>

                    {/* Fits */}
                    <p className="mt-1 flex items-center gap-1 truncate text-[12px] text-stock">
                      <Check className="size-3.5 shrink-0" strokeWidth={1.75} />
                      <span className="truncate">{fitText}</span>
                    </p>
                  </div>

                  {/* Price + add */}
                  <div className="mt-2 border-t border-line/70 pt-2 md:mt-3 md:pt-2.5">
                    <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                      <span className="font-sans text-[16px] font-bold tracking-tight text-ink md:text-[18px]">
                        {inr(item.price)}
                      </span>
                      {item.mrp > item.price && (
                        <span className="font-sans text-[11.5px] font-bold text-mute line-through md:text-[12px]">
                          {inr(item.mrp)}
                        </span>
                      )}
                      {item.mrp > item.price && item.discountPct > 0 && (
                        <span className="text-[11.5px] text-stock md:text-[12px]">
                          {item.discountPct}% off
                        </span>
                      )}
                    </div>

                    <button
                      onClick={() =>
                        add({
                          id: item.partId,
                          name: item.name,
                          price: item.price,
                          img: item.img,
                          oem: item.oem,
                          subtext: item.description || fitText,
                        })
                      }
                      className={`relative z-10 mt-2 inline-flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-control text-[12px] font-medium transition-colors md:h-9 md:text-[12.5px] ${
                        inCart ? "bg-stock text-white hover:bg-stock/90" : "btn-primary"
                      }`}
                      aria-label={`Add ${item.name} to bag`}
                    >
                      {inCart ? (
                        <>
                          <Check className="size-3.5" />
                          <span>Added to bag</span>
                        </>
                      ) : (
                        <>
                          <ShoppingBag className="size-3.5" />
                          <span>Add to bag</span>
                        </>
                      )}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-line pt-5 text-[12.5px] text-mute">
              <span>
                {(currentPage - 1) * pageSize + 1}–
                {Math.min(currentPage * pageSize, sortedParts.length)} of {sortedParts.length} parts
                <span className="ml-2 hidden text-mute/70 sm:inline">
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
                    pageNum = Math.min(currentPage - 2 + i, totalPages - 4 + i);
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
          )}
        </>
      )}
    </div>
  );
}