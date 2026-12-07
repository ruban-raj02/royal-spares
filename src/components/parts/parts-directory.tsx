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
  ShoppingBag,
  RotateCcw,
  X,
  Package,
  Check,
} from "lucide-react";
import { CatalogPartItem, formatShortFitText, inr } from "@/lib/data";
import { useCart } from "@/components/cart";
import { PartOemBadge } from "@/components/ui/part-oem-badge";
import { WishlistButton } from "@/components/wishlist";

/* ------------------------------------------------------------------ */
/* Systems                                                             */
/* A part belongs to a system when its `assembly` value hints at it,   */
/* OR its name / spec text contains one of the system's keywords.      */
/* A part can belong to more than one system (e.g. a clutch cable).    */
/* ------------------------------------------------------------------ */

type SystemDef = {
  id: string;
  label: string;
  assemblyHints: string[];
  keywords: string[];
};

const SYSTEMS: SystemDef[] = [
  {
    id: "engine",
    label: "Engine & Filters",
    assemblyHints: ["engine"],
    keywords: [
      "engine", "piston", "cylinder head", "cylinder barrel", "cylinder kit", "gasket", "valve", "tappet",
      "rocker", "camshaft", "crankshaft", "crankcase", "con rod", "connecting rod", "oil filter",
      "air filter", "fuel filter", "filter", "spark plug", "clutch plate", "clutch kit", "clutch cover",
      "clutch housing", "clutch assembly", "crank", "kick start", "kickstart", "injector", "fuel",
      "carburetor", "carburettor", "throttle body", "fuel pump", "oil pump", "timing", "tensioner",
      "exhaust", "silencer", "muffler", "o-ring", "oil seal", "breather", "head bolt", "stud",
    ],
  },
  {
    id: "brakes",
    label: "Brakes & Hydraulics",
    assemblyHints: ["brake"],
    keywords: [
      "brake", "caliper", "disc", "rotor", "pad", "shoe", "master cylinder", "hydraulic", "abs",
      "brake fluid", "brake hose", "brake lever", "brake pedal",
    ],
  },
  {
    id: "transmission",
    label: "Chain & Sprockets",
    assemblyHints: ["transmission", "chain", "sprocket", "gearbox"],
    keywords: [
      "chain", "sprocket", "gear", "gearbox", "shifter", "shift", "kick", "primary drive", "drive belt",
      "rolon", "x-ring", "o-ring chain", "chain guard", "chain adjuster", "counter shaft", "countershaft",
    ],
  },
  {
    id: "electrical",
    label: "Electrical & ECU",
    assemblyHints: ["electric", "ecu", "ignition", "wiring"],
    keywords: [
      "ecu", "sensor", "ignition", "coil", "battery", "wiring", "harness", "relay", "fuse", "switch",
      "bulb", "headlamp", "head lamp", "headlight", "tail lamp", "taillight", "lamp", "light",
      "indicator", "horn", "regulator",
      "rectifier", "stator", "alternator", "starter", "cdi", "led", "flasher", "speedometer", "console",
    ],
  },
  {
    id: "suspension",
    label: "Body & Chassis",
    assemblyHints: ["suspension", "chassis", "body", "frame"],
    keywords: [
      "suspension", "fork", "shock", "damper", "swing arm", "swingarm", "frame", "mudguard", "fender",
      "fairing", "tank", "seat", "footrest", "foot peg", "footpeg", "stand", "handlebar", "mirror",
      "bearing", "wheel", "rim", "spoke", "tyre", "tire", "axle", "bush", "panel", "crash guard",
      "engine guard", "leg guard", "sump guard", "pipe guard", "bracket", "side box", "grab rail",
      "carrier", "casing", "housing",
    ],
  },
  {
    id: "controls",
    label: "Cables & Controls",
    assemblyHints: ["cable", "controls"],
    keywords: [
      "clutch cable", "throttle cable", "speedo cable", "speedometer cable", "brake cable",
      "cable assembly", "control cable", "accelerator", "lever", "grip", "choke", "handlebar switch",
    ],
  },
];

const norm = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v)).toLowerCase();

const hasWord = (text: string, kw: string) => {
  // whole-word-ish match so "pad" doesn't hit "padlock" and "led" doesn't hit "controlled"
  const esc = kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-z0-9])${esc}s?([^a-z0-9]|$)`, "i").test(text);
};

function classifySystems(p: CatalogPartItem): string[] {
  const assembly = norm((p as any).assembly);
  const text = `${norm(p.name)} ${norm(p.specLabel)}`;
  const out: string[] = [];
  for (const s of SYSTEMS) {
    const byAssembly = s.assemblyHints.some((h) => assembly.includes(h));
    const byKeyword = s.keywords.some((k) => hasWord(text, k));
    if (byAssembly || byKeyword) out.push(s.id);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Motorcycle models                                                   */
/* Matched on the part's fitment text (and name / spec as a fallback). */
/* "J-series", "all 350" and "650 twins" style labels fan out to every */
/* model in that family.                                               */
/* ------------------------------------------------------------------ */

type ModelDef = { name: string; slug: string; word: string; num: string; family: "350" | "450" | "650" };

const MODEL_OPTIONS: ModelDef[] = [
  { name: "Classic 350", slug: "classic-350", word: "classic", num: "350", family: "350" },
  { name: "Bullet 350", slug: "bullet-350", word: "bullet", num: "350", family: "350" },
  { name: "Hunter 350", slug: "hunter-350", word: "hunter", num: "350", family: "350" },
  { name: "Meteor 350", slug: "meteor-350", word: "meteor", num: "350", family: "350" },
  { name: "Himalayan 450", slug: "himalayan-450", word: "himalayan", num: "450", family: "450" },
  { name: "Interceptor 650", slug: "interceptor-650", word: "interceptor", num: "650", family: "650" },
  { name: "Continental GT 650", slug: "continental-gt-650", word: "continental", num: "650", family: "650" },
];

function matchesModel(p: CatalogPartItem, m: ModelDef): boolean {
  const text = `${norm(p.fitmentLabel)} ${norm(p.name)} ${norm(p.specLabel)} ${norm(p.description)}`;
  const namesAnyModel = MODEL_OPTIONS.some((o) => text.includes(o.word));

  // 1. Named model: "classic", "classic 350", but not "classic 500"
  const re = new RegExp(`${m.word}(?:\\s*(?:gt\\s*)?(\\d{3}))?`, "g");
  let hit: RegExpExecArray | null;
  while ((hit = re.exec(text))) {
    if (!hit[1] || hit[1] === m.num) return true;
  }

  // 2. Family-wide fitment
  const fam = m.family;
  if (fam === "350" && /(j[\s-]?series|all\s*350|350\s*cc|350cc|\b350\b(?!\s*(classic|bullet|hunter|meteor)))/.test(text)) {
    // only treat a bare "350" as family-wide when no specific 350 model is named
    const namesAny350 = /(classic|bullet|hunter|meteor)/.test(text);
    if (!namesAny350) return true;
  }
  if (fam === "650" && /(650\s*twins?|all\s*650|650\s*cc|650cc|twins?[\s-]?engine|twins)/.test(text)) {
    const namesAny650 = /(interceptor|continental)/.test(text);
    if (!namesAny650) return true;
  }
  if (fam === "450" && /(all\s*450|450\s*cc|450cc|450\s*(platform|series))/.test(text)) return true;

  // UCE = the older unit-construction engine used on Classic / Bullet 350 & 500.
  // Only used when the part names no specific model.
  if ((m.slug === "classic-350" || m.slug === "bullet-350") && /\buce\b/.test(text) && !namesAnyModel) return true;

  // 3. Explicitly universal parts (also a bare "Fits Royal Enfield")
  if (/^\s*(fits\s+)?(genuine\s+)?royal enfield\s*$/.test(norm(p.fitmentLabel))) return true;
  if (/(universal|all\s*(royal\s*enfield\s*)?(models|motorcycles|bikes))/.test(text)) return true;

  return false;
}

const DISCOUNT_STEPS = [10, 20, 30, 40];

type SortOption = "recommended" | "price-asc" | "price-desc" | "discount";

type Meta = { p: CatalogPartItem; systems: string[]; models: string[] };

export function PartsDirectory({
  initialParts = [],
  totalCount = 683,
}: {
  initialParts: CatalogPartItem[];
  totalCount?: number;
}) {
  const { add, isInCart } = useCart();
  const partsList = initialParts;

  /* Classify every part once */
  const metas = useMemo<Meta[]>(
    () =>
      partsList.map((p) => ({
        p,
        systems: classifySystems(p),
        models: MODEL_OPTIONS.filter((m) => matchesModel(p, m)).map((m) => m.slug),
      })),
    [partsList]
  );

  const priceBounds = useMemo(() => {
    if (partsList.length === 0) return { min: 0, max: 1000 };
    const prices = partsList.map((p) => p.price);
    return {
      min: Math.floor(Math.min(...prices)),
      max: Math.ceil(Math.max(...prices) / 50) * 50,
    };
  }, [partsList]);

  /* State */
  const [selectedSystems, setSelectedSystems] = useState<string[]>([]);
  const [selectedModels, setSelectedModels] = useState<string[]>([]);
  const [minDiscount, setMinDiscount] = useState(0);
  const [maxPrice, setMaxPrice] = useState(priceBounds.max);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortOption, setSortOption] = useState<SortOption>("recommended");
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 12;

  useEffect(() => setMaxPrice(priceBounds.max), [priceBounds.max]);

  /* One predicate for everything. Groups combine with AND; selections
     inside a group combine with OR. `skip` leaves one group out so its
     own option counts reflect the other active filters. */
  const passes = (m: Meta, skip?: "systems" | "models") => {
    const { p } = m;
    if (skip !== "systems" && selectedSystems.length > 0 && !selectedSystems.some((s) => m.systems.includes(s)))
      return false;
    if (skip !== "models" && selectedModels.length > 0 && !selectedModels.some((s) => m.models.includes(s)))
      return false;
    if (minDiscount > 0 && p.discountPct < minDiscount) return false;
    if (p.price > maxPrice) return false;
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      const hay = `${p.name} ${p.oem} ${p.specLabel} ${p.description} ${p.fitmentLabel}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  };

  const filteredParts = useMemo(
    () => metas.filter((m) => passes(m)).map((m) => m.p),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [metas, selectedSystems, selectedModels, minDiscount, maxPrice, searchQuery]
  );

  /* Option counts, cross-filtered */
  const systemCounts = useMemo(() => {
    const base = metas.filter((m) => passes(m, "systems"));
    return SYSTEMS.map((s) => ({
      ...s,
      count: base.filter((m) => m.systems.includes(s.id)).length,
      total: metas.filter((m) => m.systems.includes(s.id)).length,
    })).filter((s) => s.total > 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [metas, selectedModels, minDiscount, maxPrice, searchQuery]);

  const allSystemsCount = useMemo(
    () => metas.filter((m) => passes(m, "systems")).length,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [metas, selectedModels, minDiscount, maxPrice, searchQuery]
  );

  const modelCounts = useMemo(() => {
    const base = metas.filter((m) => passes(m, "models"));
    return MODEL_OPTIONS.map((mo) => ({
      ...mo,
      count: base.filter((m) => m.models.includes(mo.slug)).length,
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [metas, selectedSystems, minDiscount, maxPrice, searchQuery]);

  /* Sort + paginate */
  const sortedParts = useMemo(() => {
    const list = [...filteredParts];
    if (sortOption === "price-asc") list.sort((a, b) => a.price - b.price);
    else if (sortOption === "price-desc") list.sort((a, b) => b.price - a.price);
    else if (sortOption === "discount") list.sort((a, b) => b.discountPct - a.discountPct);
    return list;
  }, [filteredParts, sortOption]);

  const totalPages = Math.ceil(sortedParts.length / pageSize) || 1;
  const pagedParts = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedParts.slice(start, start + pageSize);
  }, [sortedParts, currentPage]);

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedSystems, selectedModels, minDiscount, maxPrice, searchQuery, sortOption]);

  const toggleSystem = (id: string) =>
    setSelectedSystems((prev) => (prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]));

  const toggleModel = (slug: string) =>
    setSelectedModels((prev) => (prev.includes(slug) ? prev.filter((m) => m !== slug) : [...prev, slug]));

  const resetAll = () => {
    setSearchQuery("");
    setSelectedSystems([]);
    setSelectedModels([]);
    setMinDiscount(0);
    setMaxPrice(priceBounds.max);
  };

  const priceActive = maxPrice < priceBounds.max;
  const activeFilterCount =
    selectedSystems.length + selectedModels.length + (minDiscount > 0 ? 1 : 0) + (priceActive ? 1 : 0);
  const hasActiveFilters = activeFilterCount > 0 || searchQuery.trim() !== "";

  // Heavy PDP caching on click
  const handlePartClick = (item: CatalogPartItem) => {
    try {
      sessionStorage.setItem(`royal_part_${item.partId}`, JSON.stringify(item));
      if (item.oem) sessionStorage.setItem(`royal_part_${item.oem}`, JSON.stringify(item));
    } catch {}
  };

  const scrollToParts = () =>
    document.getElementById("parts-directory-view")?.scrollIntoView({ behavior: "smooth" });

  const chipClass = (active: boolean) =>
    `rounded-control border py-1.5 text-center text-[12.5px] transition-colors cursor-pointer ${
      active
        ? "border-heritage bg-heritage text-white"
        : "border-line bg-canvas text-mute hover:border-ink hover:text-ink"
    }`;

  /* Filter body shared by the desktop sidebar and the mobile drawer */
  const renderFilters = (compact: boolean) => (
    <>
      {/* Systems */}
      <div className="space-y-2.5">
        <h4 className="text-[13px] font-medium text-ink">Systems</h4>
        <div className={`text-[13.5px] ${compact ? "space-y-2.5 text-[14px]" : "space-y-1"}`}>
          {systemCounts.map((s) => {
            const checked = selectedSystems.includes(s.id);
            return (
              <label
                key={s.id}
                className={`flex cursor-pointer select-none items-center justify-between py-1 text-mute transition-colors hover:text-ink ${
                  s.count === 0 && !checked ? "opacity-45" : ""
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleSystem(s.id)}
                    className="size-4 cursor-pointer rounded accent-heritage"
                  />
                  <span className="truncate">{s.label}</span>
                </div>
                <span className="text-[12px] text-mute/80">{s.count}</span>
              </label>
            );
          })}
        </div>
      </div>

      {/* Model compatibility */}
      <div className="space-y-2.5 border-t border-line pt-4">
        <h4 className="text-[13px] font-medium text-ink">Model compatibility</h4>
        <div className={`text-[13.5px] ${compact ? "space-y-2.5 text-[14px]" : "space-y-1"}`}>
          {modelCounts.map((opt) => {
            const checked = selectedModels.includes(opt.slug);
            return (
              <label
                key={opt.slug}
                className={`flex cursor-pointer select-none items-center justify-between py-1 text-mute transition-colors hover:text-ink ${
                  opt.count === 0 && !checked ? "opacity-45" : ""
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleModel(opt.slug)}
                    className="size-4 cursor-pointer rounded accent-heritage"
                  />
                  <span className="truncate">{opt.name}</span>
                </div>
                <span className="text-[12px] text-mute/80">{opt.count}</span>
              </label>
            );
          })}
        </div>
      </div>

      {/* Discount */}
      <div className="space-y-2.5 border-t border-line pt-4">
        <h4 className="text-[13px] font-medium text-ink">Discount</h4>
        <div className="grid grid-cols-2 gap-2">
          {DISCOUNT_STEPS.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setMinDiscount(minDiscount === d ? 0 : d)}
              className={chipClass(minDiscount === d)}
            >
              {d}% or more
            </button>
          ))}
        </div>
      </div>

      {/* Price */}
      <div className="space-y-2 border-t border-line pt-4">
        <div className="flex items-center justify-between">
          <span className="text-[13px] font-medium text-ink">{compact ? "Max price" : "Price"}</span>
          <span className="font-sans text-[12.5px] font-bold text-ink">
            {compact ? inr(maxPrice) : `${inr(priceBounds.min)} – ${inr(maxPrice)}`}
          </span>
        </div>
        <input
          type="range"
          min={priceBounds.min}
          max={priceBounds.max}
          step={50}
          value={maxPrice}
          onChange={(e) => setMaxPrice(Number(e.target.value))}
          aria-label="Maximum price"
          className="w-full cursor-pointer accent-heritage"
        />
        {!compact && (
          <div className="flex justify-between font-sans text-[11.5px] font-bold text-mute">
            <span>{inr(priceBounds.min)}</span>
            <span>{inr(priceBounds.max)}</span>
          </div>
        )}
      </div>
    </>
  );

  return (
    <div className="space-y-6">
      {/* 1. System tabs */}
      <div className="no-scrollbar overflow-x-auto overflow-y-hidden">
        <div className="flex w-full min-w-max gap-1 border-b border-line">
          {[
            { id: "all", label: "All Systems", count: allSystemsCount },
            ...systemCounts.map((s) => ({ id: s.id, label: s.label, count: s.count })),
          ].map((tab) => {
            const isActive =
              tab.id === "all"
                ? selectedSystems.length === 0
                : selectedSystems.length === 1 && selectedSystems[0] === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setSelectedSystems(tab.id === "all" ? [] : [tab.id])}
                aria-pressed={isActive}
                className={`-mb-px flex shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap border-b-2 px-3.5 py-2.5 text-[13.5px] transition-colors ${
                  isActive
                    ? "border-heritage font-medium text-ink"
                    : "border-transparent text-mute hover:text-ink"
                }`}
              >
                <span>{tab.label}</span>
                <span className="text-[12px] text-mute">{tab.count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Search and controls */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-mute" strokeWidth={1.5} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, OEM code or specification"
            className="field h-11 w-full rounded-control pl-10 pr-10 text-[13px]"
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
              <span className="--font-fraunces text-[17px] font-semibold text-ink">{sortedParts.length}</span>{" "}
              {sortedParts.length === 1 ? "part" : "parts"}
              <span className="sr-only"> of {totalCount}</span>
            </p>

            {hasActiveFilters && (
              <button
                onClick={resetAll}
                className="hidden cursor-pointer text-[12.5px] text-mute underline decoration-heritage decoration-1 underline-offset-4 transition-colors hover:text-ink lg:inline"
              >
                Clear filters
              </button>
            )}
          </div>

          <div className="relative">
            <select
              value={sortOption}
              onChange={(e) => setSortOption(e.target.value as SortOption)}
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

      {/* 3. Sidebar + products */}
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12 lg:gap-6">
        <aside className="hidden space-y-5 rounded-card border border-line bg-canvas p-4 lg:col-span-3 lg:block">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <span className="--font-fraunces text-[18px] font-medium tracking-[-0.01em] text-ink">Filters</span>
            <button
              onClick={resetAll}
              className="flex cursor-pointer items-center gap-1 text-[12.5px] text-mute transition-colors hover:text-ink"
            >
              <RotateCcw className="size-3" strokeWidth={1.5} /> Reset
            </button>
          </div>
          {renderFilters(false)}
        </aside>

        <div id="parts-directory-view" className="space-y-6 lg:col-span-9">
          {sortedParts.length === 0 ? (
            <div className="rounded-panel border border-line bg-canvas p-8 py-16 text-center">
              <Image
                src="/images/logo.webp"
                alt="RoyalSpares.in – Genuine Royal Enfield spare parts"
                width={453}
                height={229}
                className="mx-auto mb-4 h-12 w-auto object-contain opacity-80 dark:invert"
              />
              <p className="--font-fraunces text-[20px] font-medium text-ink">No matching parts found</p>
              <p className="mx-auto mt-1.5 max-w-sm text-[13.5px] leading-6 text-mute">
                Clear the search or reset the filters to see every part.
              </p>
              <button onClick={resetAll} className="btn-secondary mt-5 h-10 cursor-pointer px-4 text-[13px]">
                Reset filters
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2 md:grid-cols-3 md:gap-3">
                {pagedParts.map((item) => {
                  const fitText = formatShortFitText(
                    item.fitmentLabel,
                    item.name,
                    selectedModels.length === 1
                      ? MODEL_OPTIONS.find((m) => m.slug === selectedModels[0])?.name
                      : undefined
                  );
                  // "Fits Classic 350 +3" -> "Ideal Fit - Classic 350 +3"
                  const idealFit = /^fits\s+/i.test(fitText)
                    ? fitText.replace(/^fits\s+/i, "Ideal Fit - ")
                    : `Ideal Fit - ${fitText}`;
                  const inCart = isInCart(item.partId);
                  return (
                    <article
                      key={item.id}
                      className="card card-hover group relative flex flex-col justify-between p-2.5 md:p-3"
                    >
                      <div>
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

                        <p className="mt-1 flex items-center gap-1 truncate text-[12px] text-stock">
                          <Check className="size-3.5 shrink-0" strokeWidth={1.75} />
                          <span className="truncate">{idealFit}</span>
                        </p>
                      </div>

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
                            <span className="text-[11.5px] text-stock md:text-[12px]">{item.discountPct}% off</span>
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
              )}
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
                <h3 className="--font-fraunces text-[20px] font-medium tracking-[-0.01em] text-ink">Filters</h3>
                <button
                  onClick={() => setIsFilterDrawerOpen(false)}
                  aria-label="Close filters"
                  className="grid size-8 cursor-pointer place-items-center rounded-control text-mute transition-colors hover:bg-well hover:text-ink"
                >
                  <X className="size-4" />
                </button>
              </div>

              <div className="flex-1 space-y-5 overflow-y-auto p-5">{renderFilters(true)}</div>

              <div className="flex gap-2 border-t border-line bg-offset p-4">
                <button onClick={resetAll} className="btn-secondary h-11 flex-1 cursor-pointer text-[13px]">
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