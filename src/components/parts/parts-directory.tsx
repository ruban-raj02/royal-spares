"use client";
import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import {
  Search,
  SlidersHorizontal,
  LayoutGrid,
  List,
  ChevronDown,
  ShoppingBag,
  Plus,
  Zap,
  X,
  ShieldCheck,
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

  return (
    <div className="space-y-6">
      {/* 1. Category Switcher Pills */}
      <div className="no-scrollbar overflow-x-auto pb-1">
        <div className="flex gap-2 min-w-max">
          {CATEGORY_TABS.map((tab) => {
            const isActive = selectedCategory === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setSelectedCategory(tab.id)}
                className={`flex items-center gap-1.5 rounded-control px-3.5 py-2 text-[13px] font-medium transition-all cursor-pointer ${
                  isActive
                    ? "bg-ink text-white shadow-sm"
                    : "bg-canvas border border-line text-mute hover:border-ink hover:text-ink"
                }`}
              >
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Motorcycle Model Secondary Pills */}
      <div className="no-scrollbar overflow-x-auto pb-1">
        <div className="flex items-center gap-2 min-w-max text-[12px]">
          <span className="text-mute font-medium mr-1">Filter by Bike:</span>
          {BIKE_TABS.map((tab) => {
            const isActive = selectedBike === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setSelectedBike(tab.id)}
                className={`rounded-full px-3 py-1 font-medium transition-colors cursor-pointer border ${
                  isActive
                    ? "bg-heritage text-white border-heritage"
                    : "bg-well text-mute border-line hover:border-ink hover:text-ink"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Search Bar & Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-line bg-canvas p-3 md:px-5">
        <div className="flex-1 min-w-[240px] max-w-md relative">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-mute" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search all parts by name, OEM code or specification..."
            className="field h-10 pl-9 pr-8 text-[13px] rounded-control w-full"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-mute hover:text-ink"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-3">
          <span className="text-[13px] font-semibold text-ink">
            {sortedParts.length} Verified Components
          </span>

          {/* Desktop Grid / List Toggle */}
          <div className="hidden md:flex items-center rounded-control border border-line bg-well p-0.5">
            <button
              onClick={() => setViewMode("grid")}
              className={`grid size-7 place-items-center rounded-md transition-colors cursor-pointer ${
                viewMode === "grid" ? "bg-canvas shadow-sm text-ink" : "text-mute hover:text-ink"
              }`}
              aria-label="Grid view"
            >
              <LayoutGrid className="size-4" />
            </button>
            <button
              onClick={() => setViewMode("list")}
              className={`grid size-7 place-items-center rounded-md transition-colors cursor-pointer ${
                viewMode === "list" ? "bg-canvas shadow-sm text-ink" : "text-mute hover:text-ink"
              }`}
              aria-label="List view"
            >
              <List className="size-4" />
            </button>
          </div>

          {/* Sort Dropdown */}
          <div className="relative">
            <select
              value={sortOption}
              onChange={(e) => setSortOption(e.target.value as any)}
              className="field h-9 appearance-none truncate pr-8 pl-3 text-[12px] rounded-control font-medium bg-canvas cursor-pointer"
            >
              <option value="recommended">Recommended</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="discount">Biggest Savings</option>
            </select>
            <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-mute" />
          </div>
        </div>
      </div>

      {/* 4. Products Grid / List */}
      {sortedParts.length === 0 ? (
        <div className="py-20 text-center rounded-panel border border-line bg-canvas p-8">
          <Package className="size-10 text-mute/50 mx-auto mb-2" />
          <p className="text-[16px] font-semibold text-ink">No matching spare parts found</p>
          <p className="text-[13px] text-mute mt-1 max-w-sm mx-auto">
            Try resetting your search query or motorcycle filter to view all parts.
          </p>
          <button
            onClick={() => {
              setSearchQuery("");
              setSelectedCategory("all");
              setSelectedBike("all");
            }}
            className="btn-secondary h-10 px-4 mt-4 text-[13px] cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <>
          <div
            className={`grid ${
              viewMode === "grid"
                ? "grid-cols-2 gap-2 md:grid-cols-3 md:gap-4 lg:grid-cols-4"
                : "grid-cols-1 gap-3"
            }`}
          >
            {pagedParts.map((item) => {
              const selectedBikeLabel =
                selectedBike !== "all"
                  ? BIKE_TABS.find((b) => b.id === selectedBike)?.label
                  : undefined;
              const fitText = formatShortFitText(item.fitmentLabel, item.name, selectedBikeLabel);
              return (
              <article
                key={item.id}
                className="card card-hover flex flex-col justify-between p-2.5 md:p-4 bg-canvas group transition-all relative"
              >
                <div>
                  {/* 1. Image */}
                  <Link
                    href={`/parts/${item.partId}`}
                    prefetch={true}
                    onClick={() => handlePartClick(item)}
                    className="relative aspect-[4/3] w-full rounded-lg md:rounded-xl bg-well/40 p-1.5 md:p-2 overflow-hidden flex items-center justify-center border border-line/60 group-hover:border-ink/30 transition-colors"
                  >
                    {item.img ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={item.img}
                        alt={item.name}
                        className="h-full w-full object-contain filter drop-shadow-sm transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <PartOemBadge oem={item.oem} name={item.name} />
                    )}
                  </Link>

                  {/* 2. OEM */}
                  <div className="mt-2 text-[10px] md:text-[11px] flex items-center justify-between gap-1">
                    <Link
                      href={`/parts/${item.partId}`}
                      prefetch={true}
                      onClick={() => handlePartClick(item)}
                      className="part-ref truncate hover:underline"
                    >
                      OEM #{item.oem}
                    </Link>
                    <WishlistButton productId={item.partId} size="sm" />
                  </div>

                  {/* 3. Title (line-clamp-2) */}
                  <Link
                    href={`/parts/${item.partId}`}
                    prefetch={true}
                    onClick={() => handlePartClick(item)}
                    className="block mt-1"
                  >
                    <h3 className="text-[12.5px] md:text-[14px] font-semibold text-ink line-clamp-2 min-h-[2.6em] leading-snug group-hover:text-heritage transition-colors">
                      {item.name}
                    </h3>
                  </Link>

                  {/* 4. Fits */}
                  <p className="mt-1 text-[11px] md:text-[12px] text-stock font-medium flex items-center gap-1 truncate">
                    <Check className="size-3 shrink-0" />
                    <span className="truncate">{fitText}</span>
                  </p>
                </div>

                {/* 5. Price & 6. Add to Bag */}
                <div className="mt-2 pt-2 md:mt-3 md:pt-2.5 border-t border-line/70">
                  <div className="flex items-baseline flex-wrap gap-x-1.5 gap-y-0.5">
                    <span className="text-[15px] md:text-[17px] font-bold text-ink">{inr(item.price)}</span>
                    {item.mrp > item.price && (
                      <span className="text-[11px] md:text-[12px] text-mute line-through">{inr(item.mrp)}</span>
                    )}
                    {item.mrp > item.price && item.discountPct > 0 && (
                      <span className="text-[10px] md:text-[11px] font-semibold text-stock">
                        {item.discountPct}% OFF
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
                    className={`w-full h-8 md:h-9 mt-2 text-[11.5px] md:text-[12px] font-semibold gap-1.5 cursor-pointer relative z-10 inline-flex items-center justify-center rounded-control transition-colors ${
                      isInCart(item.partId)
                        ? "bg-stock text-white hover:bg-stock/90"
                        : "btn-primary"
                    }`}
                  >
                    {isInCart(item.partId) ? (
                      <>
                        <Check className="size-3.5" />
                        <span>Added to Bag</span>
                      </>
                    ) : (
                      <>
                        <ShoppingBag className="size-3.5" />
                        <span>Add to Bag</span>
                      </>
                    )}
                  </button>
                </div>
              </article>
              );
            })}
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-line pt-5 text-[12px] text-mute">
              <span>
                Showing {(currentPage - 1) * pageSize + 1} to{" "}
                {Math.min(currentPage * pageSize, sortedParts.length)} of {sortedParts.length} Parts
                (Page {currentPage} of {totalPages})
              </span>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="grid size-8 place-items-center rounded-control border border-line bg-canvas text-mute hover:border-ink disabled:opacity-40 cursor-pointer"
                >
                  &lt;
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
                      className={`grid size-8 place-items-center rounded-control font-semibold cursor-pointer ${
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
                  className="grid size-8 place-items-center rounded-control border border-line bg-canvas text-mute hover:border-ink disabled:opacity-40 cursor-pointer"
                >
                  &gt;
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

