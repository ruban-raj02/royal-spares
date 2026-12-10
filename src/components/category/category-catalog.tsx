"use client";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  ShoppingBag,
  RotateCcw,
  X,
} from "lucide-react";
import {
  CategoryDetail,
  CategoryProductItem,
  bikes,
  formatShortFitText,
  getCategoryProducts,
  inr,
} from "@/lib/data";
import { useCart } from "@/components/cart";
import { PartOemBadge } from "@/components/ui/part-oem-badge";
import { isProductMatchingBike } from "@/lib/api";
import { WishlistButton } from "@/components/wishlist";

/* ---------- Config ---------- */

// Adjust this route to match your app.
const REQUEST_PART_HREF = "/contact";

const PAGE_SIZE = 12;
const DISPLAY_FONT = "font-[family-name:var(--font-fraunces)]";

type SortOption = "relevance" | "price-asc" | "price-desc" | "discount";
const SORT_OPTIONS: SortOption[] = ["relevance", "price-asc", "price-desc", "discount"];

const MOUNT_LABELS: Record<string, string> = {
  front: "Front",
  rear: "Rear",
  dual: "Dual-channel setup",
};

/* ---------- Filter panel (shared by sidebar and drawer) ---------- */

type FilterPanelProps = {
  idPrefix: string;
  subCategories: CategoryDetail["subCategories"];
  subCategoryCounts: Record<string, number>;
  selectedSubCat: string;
  onSubCat: (id: string) => void;
  mountOptions: string[];
  selectedMount: string;
  onMount: (m: string) => void;
  priceFloor: number;
  priceCeil: number;
  priceStep: number;
  priceValue: number;
  onPrice: (v: number) => void;
};

function FilterPanel(p: FilterPanelProps) {
  const rowClass =
    "flex min-h-10 cursor-pointer select-none items-center justify-between gap-3 py-1 text-[13.5px] text-ink/75 transition-colors hover:text-ink";
  return (
    <div className="space-y-5">
      {/* Sub-categories */}
      <fieldset className="space-y-1">
        <legend className="mb-1 text-[13px] font-medium text-ink">Sub-category</legend>
        {p.subCategories.map((sub) => (
          <label key={sub.id} className={rowClass}>
            <span className="flex min-w-0 items-center gap-2.5">
              <input
                type="radio"
                name={`${p.idPrefix}-subcat`}
                checked={p.selectedSubCat === sub.id}
                onChange={() => p.onSubCat(sub.id)}
                className="size-4 cursor-pointer accent-heritage"
              />
              <span className="truncate">{sub.id === "all" ? "All parts" : sub.name}</span>
            </span>
            <span className="text-[12.5px] text-ink/60">{p.subCategoryCounts[sub.id] ?? 0}</span>
          </label>
        ))}
      </fieldset>

      {/* Mount position (only when this category has it) */}
      {p.mountOptions.length > 0 && (
        <div className="space-y-2.5 border-t border-line pt-4">
          <h4 className="text-[13px] font-medium text-ink">Mount position</h4>
          <div className="grid grid-cols-2 gap-2">
            {p.mountOptions.map((m, i) => {
              const active = p.selectedMount === m;
              const isLastOdd = p.mountOptions.length % 2 === 1 && i === p.mountOptions.length - 1;
              return (
                <button
                  key={m}
                  type="button"
                  aria-pressed={active}
                  onClick={() => p.onMount(active ? "all" : m)}
                  className={`min-h-10 cursor-pointer rounded-control border px-2 py-1.5 text-center text-[13px] transition-colors ${
                    isLastOdd ? "col-span-2" : ""
                  } ${
                    active
                      ? "border-heritage bg-heritage text-white"
                      : "border-line bg-canvas text-ink/75 hover:border-ink hover:text-ink"
                  }`}
                >
                  {MOUNT_LABELS[m] ?? m}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Price */}
      {p.priceCeil > p.priceFloor && (
        <div className="space-y-2 border-t border-line pt-4">
          <div className="flex items-center justify-between">
            <label htmlFor={`${p.idPrefix}-price`} className="text-[13px] font-medium text-ink">
              Max price
            </label>
            <span className="font-price text-[13px] font-semibold text-ink">
              {inr(p.priceFloor)} – {inr(p.priceValue)}
            </span>
          </div>
          <input
            id={`${p.idPrefix}-price`}
            type="range"
            min={p.priceFloor}
            max={p.priceCeil}
            step={p.priceStep}
            value={p.priceValue}
            onChange={(e) => p.onPrice(Number(e.target.value))}
            className="h-6 w-full cursor-pointer accent-heritage"
          />
          <div className="flex justify-between font-price text-[12px] font-semibold text-ink/60">
            <span>{inr(p.priceFloor)}</span>
            <span>{inr(p.priceCeil)}</span>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------- One responsive product card ---------- */
/* Mobile: Amazon-style row (image 42% left, details right, full-width button).
   md and up: unchanged vertical card. Colours/tokens are the same as before. */

function ProductCard({
  item,
  fitText,
  inCart,
  onAdd,
}: {
  item: CategoryProductItem;
  fitText: string;
  inCart: boolean;
  onAdd: () => void;
}) {
  return (
    <article className="card card-hover group flex min-w-0 overflow-hidden md:flex-col md:p-3">
      {/* Image column: 42% on mobile, full width on md+ */}
      <div className="relative w-[42%] shrink-0 self-stretch border-r border-line/60 bg-white md:w-full md:self-auto md:rounded-control md:border-r-0">
        <Link
          href={`/parts/${item.partId}`}
          className="flex h-full min-h-[210px] w-full items-center justify-center overflow-hidden p-2 md:aspect-[5/4] md:min-h-0 md:rounded-control md:p-0"
        >
          {item.img ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={item.img}
              alt={item.name}
              width={320}
              height={240}
              loading="lazy"
              decoding="async"
              className="h-full max-h-48 w-full object-contain md:max-h-none md:scale-[1.12]"
            />
          ) : (
            <PartOemBadge oem={item.oem} name={item.name} />
          )}
        </Link>

        {/* Mobile: wishlist floats over the image, top-right */}
        <div className="absolute right-2 top-2 md:hidden">
          <WishlistButton productId={item.partId} size="sm" />
        </div>
      </div>

      {/* Details column */}
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 p-3 md:gap-2 md:px-0.5 md:pb-0 md:pt-3">
        <div className="flex items-center justify-between gap-2">
          <Link
            href={`/parts/${item.partId}`}
            className="min-w-0 truncate text-[12px] font-semibold text-ink/70 transition-colors hover:text-ink"
          >
            #{item.oem}
          </Link>
          {/* md+: wishlist stays in the top row */}
          <span className="hidden md:block">
            <WishlistButton productId={item.partId} size="sm" />
          </span>
        </div>

        <Link href={`/parts/${item.partId}`} className="block">
          <h3 className="line-clamp-3 text-[15px] font-medium leading-5 text-ink md:line-clamp-2 md:text-[14.5px]">
            {item.name}
          </h3>
        </Link>

        <p className="flex items-center gap-1 text-[12.5px] text-stock">
          <Check className="size-3.5 shrink-0" strokeWidth={1.75} />
          <span className="truncate">{fitText}</span>
        </p>

        <div className="mt-auto flex flex-col gap-3 pt-2 md:flex-row md:items-end md:justify-between md:border-t md:border-line/70 md:pt-3">
          <div className="min-w-0">
            <span className="block font-price text-[22px] font-semibold leading-6 tracking-tight text-ink md:text-[20px]">
              {inr(item.price)}
            </span>
            {item.mrp > item.price && (
              <p className="mt-0.5 flex flex-wrap items-baseline gap-x-2 text-[12px]">
                <span className="font-price font-semibold text-ink/60 line-through">{inr(item.mrp)}</span>
                <span className="text-stock">
                  {item.discountPct}% off, save{" "}
                  <span className="font-price font-semibold">{inr(item.mrp - item.price)}</span>
                </span>
              </p>
            )}
          </div>

          <button
            onClick={onAdd}
            className={`btn-add min-h-9 w-full shrink-0 cursor-pointer justify-center transition-colors max-md:rounded-full max-md:!py-1.5 max-md:text-[13px] md:min-h-10 md:w-auto ${
              inCart ? "border-stock bg-stock text-white hover:bg-stock/90" : ""
            }`}
            aria-label={inCart ? `${item.name} is in your bag. Add another` : `Add ${item.name} to bag`}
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
      </div>
    </article>
  );
}

function ProductCardSkeleton() {
  return (
    <div className="card flex min-w-0 animate-pulse overflow-hidden md:flex-col md:p-3" aria-hidden>
      <div className="min-h-[210px] w-[42%] shrink-0 bg-well/70 md:aspect-[4/3] md:min-h-0 md:w-full md:rounded-control" />
      <div className="flex-1 space-y-2 p-3">
        <div className="h-3 w-1/3 rounded bg-well" />
        <div className="h-4 w-4/5 rounded bg-well" />
        <div className="h-3 w-2/3 rounded bg-well" />
        <div className="h-6 w-1/3 rounded bg-well" />
      </div>
    </div>
  );
}

/* ---------- Catalog ---------- */

type CategoryCatalogProps = {
  category: CategoryDetail;
  selectedBikeFilter: string;
  initialProducts?: CategoryProductItem[];
  isLoading?: boolean;
};

// useSearchParams needs a Suspense boundary; it lives here so the parent doesn't have to add one.
export function CategoryCatalog(props: CategoryCatalogProps) {
  return (
    <Suspense fallback={null}>
      <CategoryCatalogInner {...props} />
    </Suspense>
  );
}

function CategoryCatalogInner({
  category,
  selectedBikeFilter,
  initialProducts,
  isLoading = false,
}: CategoryCatalogProps) {
  const { add, isInCart } = useCart();
  const searchParams = useSearchParams();

  const allProducts = useMemo<CategoryProductItem[]>(
    () =>
      initialProducts && initialProducts.length > 0 ? initialProducts : getCategoryProducts(category.slug),
    [initialProducts, category.slug]
  );

  // Name of the bike chosen in the hero (used for the "Fits" line and empty states)
  const activeBikeName = useMemo(() => {
    if (selectedBikeFilter === "all") return undefined;
    return bikes.find((b) => b.slug === selectedBikeFilter || b.name === selectedBikeFilter)?.name;
  }, [selectedBikeFilter]);

  // State (initialised from the URL so links, refresh and back all work)
  const [selectedSubCat, setSelectedSubCat] = useState(() => searchParams.get("sub") || "all");
  const [searchQuery, setSearchQuery] = useState(() => searchParams.get("q") || "");
  const [selectedMount, setSelectedMount] = useState(() => searchParams.get("mount") || "all");
  const [priceMax, setPriceMax] = useState<number | null>(() => {
    const v = Number(searchParams.get("max"));
    return v > 0 ? v : null; // null = no price limit
  });
  const [sortOption, setSortOption] = useState<SortOption>(() => {
    const s = searchParams.get("sort") as SortOption;
    return SORT_OPTIONS.includes(s) ? s : "relevance";
  });
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  const gridTopRef = useRef<HTMLDivElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const activeTabRef = useRef<HTMLButtonElement>(null);
  const [fadeRight, setFadeRight] = useState(false);

  // Parts that match the hero's bike filter (base set for counts and price range)
  const bikeScopedProducts = useMemo(
    () =>
      selectedBikeFilter === "all"
        ? allProducts
        : allProducts.filter((p) => isProductMatchingBike(p, selectedBikeFilter)),
    [allProducts, selectedBikeFilter]
  );

  // Derived data
  const subCategoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: bikeScopedProducts.length };
    for (const p of bikeScopedProducts) {
      if (p.subCategory) counts[p.subCategory] = (counts[p.subCategory] ?? 0) + 1;
    }
    return counts;
  }, [bikeScopedProducts]);

  const mountOptions = useMemo(() => {
    const present = new Set<string>();
    for (const p of bikeScopedProducts) if (p.mountPosition) present.add(String(p.mountPosition));
    return ["front", "rear", "dual"].filter((m) => present.has(m));
  }, [bikeScopedProducts]);

  const { priceFloor, priceCeil, priceStep } = useMemo(() => {
    if (bikeScopedProducts.length === 0) return { priceFloor: 0, priceCeil: 0, priceStep: 50 };
    const prices = bikeScopedProducts.map((x) => x.price);
    const lo = Math.min(...prices);
    const hi = Math.max(...prices);
    const step = hi - lo > 3000 ? 250 : 50;
    return {
      priceFloor: Math.floor(lo / step) * step,
      priceCeil: Math.ceil(hi / step) * step,
      priceStep: step,
    };
  }, [bikeScopedProducts]);

  const priceActive = priceMax !== null && priceMax < priceCeil;
  const priceValue = priceMax === null ? priceCeil : Math.min(priceMax, priceCeil);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bikeScopedProducts.filter((item) => {
      if (selectedSubCat !== "all" && item.subCategory !== selectedSubCat) return false;
      if (selectedMount !== "all" && item.mountPosition !== selectedMount) return false;
      if (priceActive && item.price > (priceMax as number)) return false;
      if (q) {
        const match =
          item.name.toLowerCase().includes(q) ||
          item.oem.toLowerCase().includes(q) ||
          item.fitsText.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [bikeScopedProducts, selectedSubCat, selectedMount, priceActive, priceMax, searchQuery]);

  const sortedProducts = useMemo(() => {
    const list = [...filteredProducts];
    if (sortOption === "price-asc") list.sort((a, b) => a.price - b.price);
    else if (sortOption === "price-desc") list.sort((a, b) => b.price - a.price);
    else if (sortOption === "discount") list.sort((a, b) => b.discountPct - a.discountPct);
    return list;
  }, [filteredProducts, sortOption]);

  const totalPages = Math.max(1, Math.ceil(sortedProducts.length / PAGE_SIZE));
  const pagedProducts = useMemo(
    () => sortedProducts.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE),
    [sortedProducts, currentPage]
  );

  const activeFilterCount =
    (selectedSubCat !== "all" ? 1 : 0) +
    (selectedMount !== "all" ? 1 : 0) +
    (searchQuery.trim() ? 1 : 0) +
    (priceActive ? 1 : 0);

  // Reset to page 1 whenever the result set changes
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedSubCat, selectedBikeFilter, selectedMount, priceMax, searchQuery, sortOption]);

  // Drop a mount selection that doesn't exist for the current bike
  useEffect(() => {
    if (selectedMount !== "all" && !mountOptions.includes(selectedMount)) setSelectedMount("all");
  }, [mountOptions, selectedMount]);

  // Keep the URL in sync (no navigation, no history entries)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const setOrDelete = (key: string, value: string | null) =>
      value ? params.set(key, value) : params.delete(key);
    setOrDelete("sub", selectedSubCat !== "all" ? selectedSubCat : null);
    setOrDelete("q", searchQuery.trim() || null);
    setOrDelete("mount", selectedMount !== "all" ? selectedMount : null);
    setOrDelete("max", priceActive ? String(priceMax) : null);
    setOrDelete("sort", sortOption !== "relevance" ? sortOption : null);
    const qs = params.toString();
    const url = `${window.location.pathname}${qs ? `?${qs}` : ""}${window.location.hash}`;
    window.history.replaceState(window.history.state, "", url);
  }, [selectedSubCat, searchQuery, selectedMount, priceActive, priceMax, sortOption]);

  // Keep the active sub-category tab visible and show an edge fade when more tabs are off-screen
  const updateFade = useCallback(() => {
    const el = tabsRef.current;
    if (!el) return;
    setFadeRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    activeTabRef.current?.scrollIntoView({ inline: "center", block: "nearest" });
    updateFade();
  }, [selectedSubCat, updateFade]);

  useEffect(() => {
    updateFade();
    window.addEventListener("resize", updateFade);
    return () => window.removeEventListener("resize", updateFade);
  }, [updateFade, category.subCategories]);

  // Filter drawer: Escape, focus trap, scroll lock, return focus
  useEffect(() => {
    if (!isFilterDrawerOpen) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const root = drawerRef.current;
    const focusable = 'button, [href], input, select, [tabindex]:not([tabindex="-1"])';
    root?.querySelector<HTMLElement>(focusable)?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsFilterDrawerOpen(false);
        return;
      }
      if (e.key !== "Tab" || !root) return;
      const items = [...root.querySelectorAll<HTMLElement>(focusable)].filter((n) => !n.hasAttribute("disabled"));
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      previouslyFocused?.focus();
    };
  }, [isFilterDrawerOpen]);

  // Handlers
  const resetFilters = () => {
    setSelectedSubCat("all");
    setSearchQuery("");
    setSelectedMount("all");
    setPriceMax(null);
  };

  const handlePrice = (v: number) => setPriceMax(v >= priceCeil ? null : v);

  const goToPage = (page: number) => {
    setCurrentPage(Math.min(Math.max(1, page), totalPages));
    gridTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleAdd = (item: CategoryProductItem) =>
    add({
      id: item.partId,
      name: item.name,
      price: item.price,
      img: item.img,
      oem: item.oem,
      subtext: item.description || item.fitsText,
    });

  // Pagination window (never repeats a page number)
  const windowStart = Math.max(1, Math.min(currentPage - 2, totalPages - 4));
  const pageNumbers = Array.from({ length: Math.min(5, totalPages) }, (_, i) => windowStart + i);

  const panelProps: Omit<FilterPanelProps, "idPrefix"> = {
    subCategories: category.subCategories,
    subCategoryCounts,
    selectedSubCat,
    onSubCat: setSelectedSubCat,
    mountOptions,
    selectedMount,
    onMount: setSelectedMount,
    priceFloor,
    priceCeil,
    priceStep,
    priceValue,
    onPrice: handlePrice,
  };

  const catalogIsEmpty = !isLoading && bikeScopedProducts.length === 0;
  const scopeLabel = activeBikeName ?? "all models";

  return (
    <div className="space-y-6">
      {/* 1. Sub-category tabs */}
      <div className="relative">
        <div ref={tabsRef} onScroll={updateFade} className="no-scrollbar overflow-x-auto overflow-y-hidden">
          <div role="group" aria-label="Sub-category" className="flex w-full min-w-max gap-1 border-b border-line">
            {category.subCategories.map((sub) => {
              const count = subCategoryCounts[sub.id] ?? 0;
              const isActive = selectedSubCat === sub.id;
              return (
                <button
                  key={sub.id}
                  ref={isActive ? activeTabRef : undefined}
                  onClick={() => setSelectedSubCat(sub.id)}
                  aria-pressed={isActive}
                  className={`-mb-px flex min-h-11 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap border-b-2 px-3.5 py-2.5 text-[13.5px] transition-colors ${
                    isActive
                      ? "border-heritage font-medium text-ink"
                      : "border-transparent text-ink/70 hover:text-ink"
                  }`}
                >
                  <span>{sub.name}</span>
                  <span className="text-[12.5px] text-ink/60">{count}</span>
                </button>
              );
            })}
          </div>
        </div>
        {fadeRight && (
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-canvas to-transparent"
          />
        )}
      </div>

      {/* 2. Search and controls (all screen sizes) */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-mute" strokeWidth={1.5} />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`Search ${category.name} (e.g. pads, caliper, rotor)`}
            aria-label={`Search ${category.name}`}
            className="field h-11 w-full rounded-control pl-10 pr-10 text-[13.5px]"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              aria-label="Clear search"
              className="absolute right-1 top-1/2 grid size-10 -translate-y-1/2 cursor-pointer place-items-center text-mute hover:text-ink"
            >
              <X className="size-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => setIsFilterDrawerOpen(true)}
              aria-haspopup="dialog"
              className="flex h-11 cursor-pointer items-center gap-1.5 rounded-control border border-line bg-canvas px-3.5 text-[13.5px] text-ink transition-colors hover:border-ink md:h-10 lg:hidden"
            >
              <SlidersHorizontal className="size-3.5 text-heritage" strokeWidth={1.5} />
              <span>Filters</span>
              {activeFilterCount > 0 && (
                <span className="grid size-4 place-items-center rounded-full bg-heritage text-[10px] text-white">
                  {activeFilterCount}
                </span>
              )}
            </button>

            <p className="text-[13.5px] text-ink/70" aria-live="polite">
              <span className={`${DISPLAY_FONT} text-[17px] font-semibold text-ink`}>{sortedProducts.length}</span>{" "}
              {sortedProducts.length === 1 ? "part" : "parts"} for {scopeLabel}
            </p>

            {activeFilterCount > 0 && (
              <button
                onClick={resetFilters}
                className="min-h-10 cursor-pointer text-[13px] text-ink/70 underline decoration-heritage decoration-1 underline-offset-4 transition-colors hover:text-ink"
              >
                Clear filters
              </button>
            )}
          </div>

          <div className="relative">
            {/* <select
              value={sortOption}
              onChange={(e) => setSortOption(e.target.value as SortOption)}
              aria-label="Sort parts"
              className="field h-11 cursor-pointer appearance-none truncate rounded-control bg-canvas pl-3 pr-8 text-[13.5px] md:h-10"
            >
              <option value="relevance">Recommended</option>
              <option value="price-asc">Price: low to high</option>
              <option value="price-desc">Price: high to low</option>
              <option value="discount">Biggest discount</option>
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-mute"
              strokeWidth={1.5}
            /> */}
          </div>
        </div>
      </div>

      {/* 3. Sidebar + products */}
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12 lg:gap-6">
        <aside
          className="hidden rounded-card border border-line bg-canvas p-4 lg:sticky lg:top-24 lg:col-span-3 lg:block lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto"
          aria-label="Filters"
        >
          <div className="mb-4 flex items-center justify-between border-b border-line pb-3">
            <span className={`${DISPLAY_FONT} text-[18px] font-medium tracking-[-0.01em] text-ink`}>Filters</span>
            <button
              onClick={resetFilters}
              className="flex min-h-9 cursor-pointer items-center gap-1 text-[12.5px] text-ink/70 transition-colors hover:text-ink"
            >
              <RotateCcw className="size-3" strokeWidth={1.5} /> Reset
            </button>
          </div>
          <FilterPanel idPrefix="side" {...panelProps} />
        </aside>

        <div ref={gridTopRef} className="scroll-mt-24 space-y-6 lg:col-span-9">
          {isLoading ? (
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3 lg:gap-3">
              {Array.from({ length: 6 }, (_, i) => (
                <ProductCardSkeleton key={i} />
              ))}
            </div>
          ) : catalogIsEmpty ? (
            <div className="rounded-panel border border-line bg-canvas p-8 py-16 text-center">
              <Image
                src="/images/logo.webp"
                alt="RoyalSpares.in – Genuine Royal Enfield spare parts"
                width={453}
                height={229}
                className="mx-auto mb-4 h-12 w-auto object-contain opacity-80 dark:invert"
              />
              <p className={`${DISPLAY_FONT} text-[20px] font-medium text-ink`}>
                {activeBikeName
                  ? `No ${category.name} listed for ${activeBikeName} yet`
                  : `We’re still adding ${category.name}`}
              </p>
              <p className="mx-auto mt-1.5 max-w-sm text-[13.5px] leading-6 text-ink/70">
                {activeBikeName
                  ? "Switch to All RE Models above, or tell us which part you need and we’ll source it."
                  : "Tell us which part you need and we’ll source it for you."}
              </p>
              <Link href={REQUEST_PART_HREF} className="btn-secondary mt-5 inline-flex h-11 items-center px-4 text-[13.5px]">
                Request a part
              </Link>
            </div>
          ) : sortedProducts.length === 0 ? (
            <div className="rounded-panel border border-line bg-canvas p-8 py-16 text-center">
              <Image
                src="/images/logo.webp"
                alt="RoyalSpares.in – Genuine Royal Enfield spare parts"
                width={453}
                height={229}
                className="mx-auto mb-4 h-12 w-auto object-contain opacity-80 dark:invert"
              />
              <p className={`${DISPLAY_FONT} text-[20px] font-medium text-ink`}>No parts match these filters</p>
              <p className="mx-auto mt-1.5 max-w-sm text-[13.5px] leading-6 text-ink/70">
                Clear the search or reset the filters to see every part for {scopeLabel}.
              </p>
              <button onClick={resetFilters} className="btn-secondary mt-5 h-11 cursor-pointer px-4 text-[13.5px]">
                Reset filters
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3 lg:gap-2">
                {pagedProducts.map((item) => (
                  <ProductCard
                    key={item.id}
                    item={item}
                    fitText={formatShortFitText(item.fitsText, item.name, activeBikeName)}
                    inCart={isInCart(item.partId)}
                    onAdd={() => handleAdd(item)}
                  />
                ))}
              </div>

              {/* Pagination (all screen sizes) */}
              <nav
                aria-label="Pagination"
                className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5 text-[12.5px] text-ink/70"
              >
                <span>
                  {(currentPage - 1) * PAGE_SIZE + 1}–{Math.min(currentPage * PAGE_SIZE, sortedProducts.length)} of{" "}
                  {sortedProducts.length} parts
                  <span className="ml-2 text-ink/60">
                    Page {currentPage} of {totalPages}
                  </span>
                </span>
                {totalPages > 1 && (
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => goToPage(currentPage - 1)}
                      disabled={currentPage === 1}
                      aria-label="Previous page"
                      className="grid size-11 cursor-pointer place-items-center rounded-control border border-line bg-canvas text-ink/70 transition-colors hover:border-ink hover:text-ink disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-line disabled:hover:text-ink/70 md:size-10"
                    >
                      <ChevronLeft className="size-4" strokeWidth={1.5} />
                    </button>
                    {pageNumbers.map((n) => (
                      <button
                        key={n}
                        onClick={() => goToPage(n)}
                        aria-label={`Page ${n}`}
                        aria-current={currentPage === n ? "page" : undefined}
                        className={`hidden size-11 cursor-pointer place-items-center rounded-control text-[13px] transition-colors sm:grid md:size-10 ${
                          currentPage === n
                            ? "bg-ink text-white"
                            : "border border-line bg-canvas text-ink/70 hover:border-ink hover:text-ink"
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                    <button
                      onClick={() => goToPage(currentPage + 1)}
                      disabled={currentPage === totalPages}
                      aria-label="Next page"
                      className="grid size-11 cursor-pointer place-items-center rounded-control border border-line bg-canvas text-ink/70 transition-colors hover:border-ink hover:text-ink disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-line disabled:hover:text-ink/70 md:size-10"
                    >
                      <ChevronRight className="size-4" strokeWidth={1.5} />
                    </button>
                  </div>
                )}
              </nav>
            </>
          )}
        </div>
      </div>

      {/* 4. Mobile and tablet filter drawer */}
      {isFilterDrawerOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden lg:hidden">
          <div className="fixed inset-0 bg-ink/40" onClick={() => setIsFilterDrawerOpen(false)} aria-hidden />

          <div className="fixed inset-y-0 right-0 flex max-w-full pl-10">
            <div
              ref={drawerRef}
              role="dialog"
              aria-modal="true"
              aria-label="Filters"
              className="flex w-screen max-w-sm flex-col border-l border-line bg-canvas"
            >
              <div className="flex items-center justify-between border-b border-line px-5 py-3">
                <h3 className={`${DISPLAY_FONT} text-[20px] font-medium tracking-[-0.01em] text-ink`}>Filters</h3>
                <button
                  onClick={() => setIsFilterDrawerOpen(false)}
                  aria-label="Close filters"
                  className="grid size-11 cursor-pointer place-items-center rounded-control text-mute transition-colors hover:bg-well hover:text-ink"
                >
                  <X className="size-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5">
                <FilterPanel idPrefix="drawer" {...panelProps} />
              </div>

              <div className="flex gap-2 border-t border-line bg-offset p-4">
                <button onClick={resetFilters} className="btn-secondary h-11 flex-1 cursor-pointer text-[13.5px]">
                  Reset
                </button>
                <button
                  onClick={() => setIsFilterDrawerOpen(false)}
                  className="btn-primary h-11 flex-1 cursor-pointer text-[13.5px]"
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