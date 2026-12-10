"use client";
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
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
import { CatalogPartItem, formatShortFitText, inr } from "@/lib/data";
import { useCart } from "@/components/cart";
import { PartOemBadge } from "@/components/ui/part-oem-badge";
import { WishlistButton } from "@/components/wishlist";

/* ---------- Config ---------- */

// Adjust this route to match your app. A "?part=" query is appended for empty searches.
const REQUEST_PART_HREF = "/contact";
const SAVED_BIKE_KEY = "royalspares_active_bike";

const PAGE_SIZE = 24;
const PRICE_STEP = 50;
const DISPLAY_FONT = "font-[family-name:var(--font-fraunces)]";

/* ------------------------------------------------------------------ */
/* Part types (systems)                                                */
/* Every part gets exactly ONE type so tab counts add up to the        */
/* total. The part's `assembly` wins; otherwise the type whose         */
/* keywords match best (longer phrases score higher); otherwise        */
/* "Other".                                                            */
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
      "air filter", "fuel filter", "filter element", "spark plug", "clutch plate", "clutch kit", "clutch cover",
      "clutch housing", "clutch assembly", "kick start", "kickstart", "injector", "carburetor", "carburettor",
      "throttle body", "fuel pump", "oil pump", "timing", "tensioner", "exhaust", "silencer", "muffler",
      "oil seal", "breather", "head bolt",
    ],
  },
  {
    id: "brakes",
    label: "Brakes & Hydraulics",
    assemblyHints: ["brake"],
    keywords: [
      "brake", "caliper", "disc", "rotor", "brake pad", "pad", "shoe", "master cylinder", "hydraulic", "abs",
      "brake fluid", "brake hose", "brake lever", "brake pedal",
    ],
  },
  {
    id: "transmission",
    label: "Chain & Sprockets",
    assemblyHints: ["transmission", "chain", "sprocket", "gearbox"],
    keywords: [
      "chain", "sprocket", "gearbox", "gear shifter", "shifter", "primary drive", "drive belt",
      "rolon", "x-ring", "chain guard", "chain adjuster", "counter shaft", "countershaft",
    ],
  },
  {
    id: "electrical",
    label: "Electrical & ECU",
    assemblyHints: ["electric", "ecu", "ignition", "wiring"],
    keywords: [
      "ecu", "sensor", "ignition", "coil", "battery", "wiring", "harness", "relay", "fuse", "switch",
      "bulb", "headlamp", "head lamp", "headlight", "tail lamp", "taillight", "indicator", "horn", "regulator",
      "rectifier", "stator", "alternator", "starter", "cdi", "led", "flasher", "speedometer", "console",
    ],
  },
  {
    id: "suspension",
    label: "Body & Chassis",
    assemblyHints: ["suspension", "chassis", "body", "frame"],
    keywords: [
      "suspension", "fork", "shock", "damper", "swing arm", "swingarm", "frame", "mudguard", "fender",
      "fairing", "fuel tank", "seat", "footrest", "foot peg", "footpeg", "handlebar", "mirror",
      "wheel", "rim", "spoke", "tyre", "tire", "axle", "crash guard",
      "engine guard", "leg guard", "sump guard", "pipe guard", "side box", "grab rail",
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

const OTHER_SYSTEM = { id: "other", label: "Other" };
const ALL_SYSTEM_DEFS = [...SYSTEMS.map((s) => ({ id: s.id, label: s.label })), OTHER_SYSTEM];

const norm = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v)).toLowerCase();
const alnum = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

// Compiled once per keyword instead of once per part per keyword
const wordRegexCache = new Map<string, RegExp>();
const hasWord = (text: string, kw: string) => {
  // whole-word-ish match so "pad" doesn't hit "padlock" and "led" doesn't hit "controlled"
  let re = wordRegexCache.get(kw);
  if (!re) {
    const esc = kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    re = new RegExp(`(^|[^a-z0-9])${esc}s?([^a-z0-9]|$)`, "i");
    wordRegexCache.set(kw, re);
  }
  return re.test(text);
};

function classifySystem(p: CatalogPartItem): string {
  const assembly = norm((p as any).assembly);
  if (assembly) {
    const byAssembly = SYSTEMS.find((s) => s.assemblyHints.some((h) => assembly.includes(h)));
    if (byAssembly) return byAssembly.id;
  }
  const text = `${norm(p.name)} ${norm(p.specLabel)}`;
  let best = OTHER_SYSTEM.id;
  let bestScore = 0;
  for (const s of SYSTEMS) {
    let score = 0;
    for (const k of s.keywords) if (hasWord(text, k)) score += k.length;
    if (score > bestScore) {
      best = s.id;
      bestScore = score;
    }
  }
  return best;
}

/* ------------------------------------------------------------------ */
/* Motorcycle models                                                   */
/* Matched on the fitment label (and the part name).                   */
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
  const text = `${norm(p.fitmentLabel)} ${norm(p.name)}`;
  const namesAnyModel = MODEL_OPTIONS.some((o) => text.includes(o.word));

  // 1. Named model: "classic", "classic 350", but not "classic 500"
  const re = new RegExp(`${m.word}(?:\\s*(?:gt\\s*)?(\\d{3}))?`, "g");
  let hit: RegExpExecArray | null;
  while ((hit = re.exec(text))) {
    if (!hit[1] || hit[1] === m.num) return true;
  }

  // 2. Family-wide fitment
  const fam = m.family;
  if (fam === "350" && /(j[\s-]?series|all\s*350|350\s*cc|350cc|\b350\b)/.test(text)) {
    // only treat a bare "350" as family-wide when no specific 350 model is named
    if (!/(classic|bullet|hunter|meteor)/.test(text)) return true;
  }
  if (fam === "650" && /(650\s*twins?|all\s*650|650\s*cc|650cc|twins?[\s-]?engine|twins)/.test(text)) {
    if (!/(interceptor|continental)/.test(text)) return true;
  }
  if (fam === "450" && /(all\s*450|450\s*cc|450cc|450\s*(platform|series))/.test(text)) return true;

  // UCE = the older unit-construction engine used on Classic / Bullet 350 & 500.
  if ((m.slug === "classic-350" || m.slug === "bullet-350") && /\buce\b/.test(text) && !namesAnyModel) return true;

  // 3. Explicitly universal parts (also a bare "Fits Royal Enfield")
  if (/^\s*(fits\s+)?(genuine\s+)?royal enfield\s*$/.test(norm(p.fitmentLabel))) return true;
  if (/(universal|all\s*(royal\s*enfield\s*)?(models|motorcycles|bikes))/.test(text)) return true;

  return false;
}

/* ------------------------------------------------------------------ */
/* Shared bike selection (same events the bike and category pages use) */
/* so the header bike switcher and the whole site stay in sync.        */
/* ------------------------------------------------------------------ */

function readSavedBike(): string | null {
  try {
    return localStorage.getItem(SAVED_BIKE_KEY);
  } catch {
    return null;
  }
}

function saveActiveBike(slug: string) {
  try {
    if (slug === "all") localStorage.removeItem(SAVED_BIKE_KEY);
    else localStorage.setItem(SAVED_BIKE_KEY, slug);
  } catch {}
  // "bike-change" is the real signal. The "storage" event is kept because other
  // components (e.g. the header) may still listen for it.
  window.dispatchEvent(new Event("storage"));
  window.dispatchEvent(new CustomEvent("bike-change", { detail: slug }));
}

const asKnownModel = (slug: string | null | undefined) =>
  slug && MODEL_OPTIONS.some((m) => m.slug === slug) ? slug : "all";

/* ---------- Filters ---------- */

const DISCOUNT_STEPS = [10, 20, 30, 40];

type SortOption = "recommended" | "price-asc" | "price-desc" | "discount";
const SORT_OPTIONS: SortOption[] = ["recommended", "price-asc", "price-desc", "discount"];

type Filters = {
  system: string;
  model: string;
  disc: number;
  max: number | null;
  q: string;
  sort: SortOption;
  page: number;
};

type RawParams = Record<string, string | string[] | undefined> | URLSearchParams | undefined;

function parseFilters(sp: RawParams): Filters {
  const get = (k: string): string | null => {
    if (!sp) return null;
    if (sp instanceof URLSearchParams) return sp.get(k);
    const v = sp[k];
    return (Array.isArray(v) ? v[0] : v) ?? null;
  };
  const system = get("sys");
  const disc = Number(get("disc"));
  const max = Number(get("max"));
  const sort = get("sort") as SortOption;
  const page = Math.floor(Number(get("page")));
  return {
    system: system && ALL_SYSTEM_DEFS.some((s) => s.id === system) ? system : "all",
    model: asKnownModel(get("model")),
    disc: DISCOUNT_STEPS.includes(disc) ? disc : 0,
    max: max > 0 ? max : null,
    q: get("q") ?? "",
    sort: SORT_OPTIONS.includes(sort) ? sort : "recommended",
    page: page >= 1 ? page : 1,
  };
}

const filterKeyOf = (f: Pick<Filters, "system" | "model" | "disc" | "max" | "q" | "sort">) =>
  `${f.system}|${f.model}|${f.disc}|${f.max ?? ""}|${f.q.trim()}|${f.sort}`;

/* ---------- Per-part search data, built once ---------- */

type Meta = {
  p: CatalogPartItem;
  idx: number;
  system: string;
  models: string[];
  hay: string; // lowercase searchable text
  oemN: string; // OEM code without spaces, dashes or "#"
  nameL: string;
};

type SkipGroup = "system" | "model";

/* ---------- Pagination helpers ---------- */

// 1 … 4 5 6 … 29 (siblings = 1) or 1 … 5 … 29 (siblings = 0, for small phones)
function getPageItems(current: number, total: number, siblings: number): (number | "…")[] {
  if (total <= 5 + siblings * 2) return Array.from({ length: total }, (_, i) => i + 1);
  const items: (number | "…")[] = [1];
  const start = Math.max(2, current - siblings);
  const end = Math.min(total - 1, current + siblings);
  if (start > 2) items.push("…");
  for (let n = start; n <= end; n++) items.push(n);
  if (end < total - 1) items.push("…");
  items.push(total);
  return items;
}

function PageButtons({
  items,
  page,
  onPage,
  className,
}: {
  items: (number | "…")[];
  page: number;
  onPage: (n: number) => void;
  className: string;
}) {
  return (
    <div className={className}>
      {items.map((n, i) =>
        n === "…" ? (
          <span key={`gap-${i}`} aria-hidden className="px-1 text-ink/50">
            …
          </span>
        ) : (
          <button
            key={n}
            onClick={() => onPage(n)}
            aria-label={`Page ${n}`}
            aria-current={page === n ? "page" : undefined}
            className={`grid size-10 min-w-10 cursor-pointer place-items-center rounded-control text-[13px] transition-colors ${
              page === n
                ? "bg-ink text-white"
                : "border border-line bg-canvas text-ink/70 hover:border-ink hover:text-ink"
            }`}
          >
            {n}
          </button>
        )
      )}
    </div>
  );
}

/* ---------- Part card (same design as the bike and category pages) ---------- */
/* Mobile: Amazon-style row (image 42% left, details right, full-width button).
   md and up: vertical card. */

function PartCard({
  item,
  fitText,
  inCart,
  priority,
  onAdd,
  onOpen,
}: {
  item: CatalogPartItem;
  fitText: string;
  inCart: boolean;
  priority: boolean;
  onAdd: () => void;
  onOpen: () => void;
}) {
  return (
    <article className="card card-hover group flex min-w-0 overflow-hidden md:flex-col md:p-3">
      {/* Image column: 42% on mobile, full width on md+ */}
      <div className="relative w-[42%] shrink-0 self-stretch border-r border-line/60 bg-white md:w-full md:self-auto md:rounded-control md:border-r-0">
        {/* Image link duplicates the name link, so it is hidden from keyboard and screen readers */}
        <Link
          href={`/parts/${item.partId}`}
          onClick={onOpen}
          tabIndex={-1}
          aria-hidden
          className="flex h-full min-h-[210px] w-full items-center justify-center overflow-hidden p-2 md:aspect-[5/4] md:min-h-0 md:rounded-control md:p-0"
        >
          {item.img ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={item.img}
              alt=""
              width={320}
              height={240}
              loading={priority ? "eager" : "lazy"}
              fetchPriority={priority ? "high" : "auto"}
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
          <span className="min-w-0 truncate text-[12px] font-semibold text-ink/70">#{item.oem}</span>
          {/* md+: wishlist stays in the top row */}
          <span className="hidden md:block">
            <WishlistButton productId={item.partId} size="sm" />
          </span>
        </div>

        <Link href={`/parts/${item.partId}`} onClick={onOpen} className="block">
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

function PartCardSkeleton() {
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

/* ---------- Directory ---------- */

type PartsDirectoryProps = {
  initialParts: CatalogPartItem[];
  /**
   * Pass the page's `searchParams` here (server component) so the first HTML already reflects
   * the filters and search engines see real content. If omitted, the URL is read after mount.
   */
  initialSearchParams?: Record<string, string | string[] | undefined>;
  isLoading?: boolean;
};

export function PartsDirectory({ initialParts = [], initialSearchParams, isLoading = false }: PartsDirectoryProps) {
  const { add, isInCart } = useCart();

  /* Classify and index every part once */
  const metas = useMemo<Meta[]>(
    () =>
      initialParts.map((p, idx) => {
        const hay = `${p.name} ${p.oem} ${p.specLabel} ${p.description} ${p.fitmentLabel}`.toLowerCase();
        return {
          p,
          idx,
          system: classifySystem(p),
          models: MODEL_OPTIONS.filter((m) => matchesModel(p, m)).map((m) => m.slug),
          hay,
          oemN: alnum(String(p.oem ?? "")),
          nameL: norm(p.name),
        };
      }),
    [initialParts]
  );

  const unknownFitCount = useMemo(() => metas.filter((m) => m.models.length === 0).length, [metas]);

  /* Price slider range. The top of the slider sits at the 95th percentile so a few very
     expensive parts can't squash everything else; dragging to the end means "no limit". */
  const { priceFloor, priceCeil } = useMemo(() => {
    if (initialParts.length === 0) return { priceFloor: 0, priceCeil: 0 };
    const prices = initialParts.map((p) => p.price).sort((a, b) => a - b);
    const p95 = prices[Math.floor(0.95 * (prices.length - 1))];
    return {
      priceFloor: Math.floor(prices[0] / PRICE_STEP) * PRICE_STEP,
      priceCeil: Math.max(Math.ceil(p95 / PRICE_STEP) * PRICE_STEP, PRICE_STEP),
    };
  }, [initialParts]);

  /* State (initialised from the server-provided search params so links, refresh and back all work) */
  const [init] = useState<Filters>(() => parseFilters(initialSearchParams));
  const [selectedSystem, setSelectedSystem] = useState(init.system);
  const [selectedModel, setSelectedModel] = useState(init.model);
  const [minDiscount, setMinDiscount] = useState(init.disc);
  const [priceMax, setPriceMax] = useState<number | null>(init.max); // null = no limit
  const [searchQuery, setSearchQuery] = useState(init.q);
  const [sortOption, setSortOption] = useState<SortOption>(init.sort);
  const [currentPage, setCurrentPage] = useState(init.page);
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);
  const [hydrated, setHydrated] = useState(initialSearchParams !== undefined);

  const deferredQuery = useDeferredValue(searchQuery);

  const rootRef = useRef<HTMLDivElement>(null);
  const resultsRef = useRef<HTMLHeadingElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const activeTabRef = useRef<HTMLButtonElement>(null);
  const scrollOnPageChange = useRef(false);
  const [fadeRight, setFadeRight] = useState(false);

  const priceActive = priceMax !== null && priceMax < priceCeil;
  const priceValue = priceMax === null ? priceCeil : Math.min(priceMax, priceCeil);

  const filterKey = filterKeyOf({
    system: selectedSystem,
    model: selectedModel,
    disc: minDiscount,
    max: priceActive ? priceMax : null,
    q: searchQuery,
    sort: sortOption,
  });
  const prevKeyRef = useRef(filterKey);

  // After mount: read the URL if the server didn't pass it, and pre-select the saved bike
  useEffect(() => {
    let f = init;
    if (initialSearchParams === undefined) {
      f = parseFilters(new URLSearchParams(window.location.search));
    }
    if (f.model === "all" && f.page === 1) {
      const saved = asKnownModel(readSavedBike());
      if (saved !== "all") f = { ...f, model: saved };
    }
    prevKeyRef.current = filterKeyOf(f); // so applying these doesn't reset the page
    setSelectedSystem(f.system);
    setSelectedModel(f.model);
    setMinDiscount(f.disc);
    setPriceMax(f.max);
    setSearchQuery(f.q);
    setSortOption(f.sort);
    setCurrentPage(f.page);
    setHydrated(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Follow the header bike switcher (and the bike / category pages) in real time
  useEffect(() => {
    const onBikeChange = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      setSelectedModel(asKnownModel(typeof detail === "string" ? detail : readSavedBike()));
    };
    const onStorage = () => setSelectedModel(asKnownModel(readSavedBike()));
    window.addEventListener("bike-change", onBikeChange);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("bike-change", onBikeChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  // Back to page 1 whenever the filters actually change
  useEffect(() => {
    if (!hydrated) return;
    if (prevKeyRef.current !== filterKey) {
      prevKeyRef.current = filterKey;
      setCurrentPage(1);
    }
  }, [hydrated, filterKey]);

  /* Search: every word must match (any order); OEM codes match without spaces or dashes */
  const tokens = useMemo(
    () =>
      deferredQuery
        .toLowerCase()
        .split(/\s+/)
        .map((t) => t.replace(/^#/, ""))
        .filter(Boolean),
    [deferredQuery]
  );

  /* One predicate for everything. Groups combine with AND. `skip` leaves one group out so
     that group's own option counts reflect the other active filters. */
  const passes = useCallback(
    (m: Meta, skip?: SkipGroup) => {
      const { p } = m;
      if (skip !== "system" && selectedSystem !== "all" && m.system !== selectedSystem) return false;
      if (skip !== "model" && selectedModel !== "all" && !m.models.includes(selectedModel)) return false;
      if (minDiscount > 0 && p.discountPct < minDiscount) return false;
      if (priceActive && p.price > (priceMax as number)) return false;
      if (tokens.length > 0) {
        const ok = tokens.every((t) => {
          if (m.hay.includes(t)) return true;
          const tn = alnum(t);
          return tn.length >= 3 && m.oemN.includes(tn);
        });
        if (!ok) return false;
      }
      return true;
    },
    [selectedSystem, selectedModel, minDiscount, priceActive, priceMax, tokens]
  );

  const filteredMetas = useMemo(() => metas.filter((m) => passes(m)), [metas, passes]);

  /* Option counts, cross-filtered */
  const systemTabs = useMemo(() => {
    const base = metas.filter((m) => passes(m, "system"));
    const tabs = ALL_SYSTEM_DEFS.map((s) => ({
      id: s.id,
      label: s.label,
      count: base.filter((m) => m.system === s.id).length,
      total: metas.filter((m) => m.system === s.id).length,
    })).filter((s) => s.total > 0);
    return [{ id: "all", label: "All Parts", count: base.length, total: metas.length }, ...tabs];
  }, [metas, passes]);

  const modelCounts = useMemo(() => {
    const base = metas.filter((m) => passes(m, "model"));
    const rows = MODEL_OPTIONS.map((mo) => ({
      slug: mo.slug,
      name: mo.name,
      count: base.filter((m) => m.models.includes(mo.slug)).length,
      total: metas.filter((m) => m.models.includes(mo.slug)).length,
    })).filter((mo) => mo.total > 0);
    return [{ slug: "all", name: "All motorcycles", count: base.length, total: metas.length }, ...rows];
  }, [metas, passes]);

  /* Sort (ties broken by name so the order is stable) + paginate */
  const sortedMetas = useMemo(() => {
    const list = [...filteredMetas];
    const byName = (a: Meta, b: Meta) => a.nameL.localeCompare(b.nameL);
    if (sortOption === "price-asc") list.sort((a, b) => a.p.price - b.p.price || byName(a, b));
    else if (sortOption === "price-desc") list.sort((a, b) => b.p.price - a.p.price || byName(a, b));
    else if (sortOption === "discount") list.sort((a, b) => b.p.discountPct - a.p.discountPct || byName(a, b));
    else if (tokens.length > 0) {
      // "Recommended" while searching = best match first; otherwise the catalogue's own order
      const q = tokens.join(" ");
      const qn = alnum(q);
      const score = (m: Meta) => {
        let s = 0;
        if (qn.length >= 3 && m.oemN === qn) s += 10;
        else if (qn.length >= 3 && m.oemN.startsWith(qn)) s += 6;
        else if (qn.length >= 3 && m.oemN.includes(qn)) s += 4;
        if (m.nameL.includes(q)) s += 3;
        for (const t of tokens) if (m.nameL.includes(t)) s += 1;
        return s;
      };
      list.sort((a, b) => score(b) - score(a) || a.idx - b.idx);
    }
    return list;
  }, [filteredMetas, sortOption, tokens]);

  const totalPages = Math.max(1, Math.ceil(sortedMetas.length / PAGE_SIZE));
  const page = Math.min(currentPage, totalPages);
  const pagedMetas = useMemo(
    () => sortedMetas.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [sortedMetas, page]
  );

  // Every page change scrolls back to the top of the parts section (after the new page has rendered)
  useEffect(() => {
    if (!scrollOnPageChange.current) return;
    scrollOnPageChange.current = false;
    const raf = requestAnimationFrame(() => {
      rootRef.current?.scrollIntoView({ behavior: "auto", block: "start" });
      resultsRef.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(raf);
  }, [page]);

  // Keep the URL in sync (no navigation, no history entries)
  useEffect(() => {
    if (!hydrated) return;
    const params = new URLSearchParams(window.location.search);
    const setOrDelete = (key: string, value: string | null) =>
      value ? params.set(key, value) : params.delete(key);
    setOrDelete("sys", selectedSystem !== "all" ? selectedSystem : null);
    setOrDelete("model", selectedModel !== "all" ? selectedModel : null);
    setOrDelete("disc", minDiscount > 0 ? String(minDiscount) : null);
    setOrDelete("max", priceActive ? String(priceMax) : null);
    setOrDelete("q", searchQuery.trim() || null);
    setOrDelete("sort", sortOption !== "recommended" ? sortOption : null);
    setOrDelete("page", page > 1 ? String(page) : null);
    params.delete("price"); // old param from a removed filter
    const qs = params.toString();
    const url = `${window.location.pathname}${qs ? `?${qs}` : ""}${window.location.hash}`;
    window.history.replaceState(window.history.state, "", url);
  }, [hydrated, selectedSystem, selectedModel, minDiscount, priceActive, priceMax, searchQuery, sortOption, page]);

  // Keep the active tab visible and show an edge fade when more tabs are off-screen
  const updateFade = useCallback(() => {
    const el = tabsRef.current;
    if (!el) return;
    setFadeRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    activeTabRef.current?.scrollIntoView({ inline: "center", block: "nearest" });
    updateFade();
  }, [selectedSystem, updateFade]);

  useEffect(() => {
    updateFade();
    window.addEventListener("resize", updateFade);
    return () => window.removeEventListener("resize", updateFade);
  }, [updateFade, systemTabs.length]);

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

  /* Handlers */
  const goToPage = (target: number) => {
    const next = Math.min(Math.max(1, Math.floor(target) || 1), totalPages);
    if (next === page) return;
    scrollOnPageChange.current = true;
    setCurrentPage(next);
  };

  // Explicit choice: update this page AND the header / rest of the site
  const handleModelSelect = (slug: string) => {
    const known = asKnownModel(slug);
    setSelectedModel(known);
    saveActiveBike(known);
  };

  // Clears search, part type, discount and price. The motorcycle is "your bike",
  // so it only changes through the Motorcycle filter (which also updates the header).
  const resetFilters = () => {
    setSearchQuery("");
    setSelectedSystem("all");
    setMinDiscount(0);
    setPriceMax(null);
  };

  const handlePrice = (v: number) => setPriceMax(v >= priceCeil ? null : v);

  // Cache the part for a faster part page
  const handlePartClick = (item: CatalogPartItem) => {
    try {
      sessionStorage.setItem(`royal_part_${item.partId}`, JSON.stringify(item));
      if (item.oem) sessionStorage.setItem(`royal_part_${item.oem}`, JSON.stringify(item));
    } catch {}
  };

  const modelName = MODEL_OPTIONS.find((m) => m.slug === selectedModel)?.name;
  const trimmedQuery = searchQuery.trim();
  const activeFilterCount =
    (selectedModel !== "all" ? 1 : 0) +
    (selectedSystem !== "all" ? 1 : 0) +
    (minDiscount > 0 ? 1 : 0) +
    (priceActive ? 1 : 0);
  const hasResettable = selectedSystem !== "all" || minDiscount > 0 || priceActive || trimmedQuery !== "";

  const chips: { key: string; label: string; onRemove: () => void }[] = [];
  if (modelName) chips.push({ key: "model", label: modelName, onRemove: () => handleModelSelect("all") });
  if (selectedSystem !== "all") {
    const label = ALL_SYSTEM_DEFS.find((s) => s.id === selectedSystem)?.label ?? selectedSystem;
    chips.push({ key: "sys", label, onRemove: () => setSelectedSystem("all") });
  }
  if (minDiscount > 0) chips.push({ key: "disc", label: `${minDiscount}% off or more`, onRemove: () => setMinDiscount(0) });
  if (priceActive) chips.push({ key: "price", label: `Up to ${inr(priceMax as number)}`, onRemove: () => setPriceMax(null) });
  if (trimmedQuery) chips.push({ key: "q", label: `“${trimmedQuery}”`, onRemove: () => setSearchQuery("") });

  const directoryIsEmpty = !isLoading && metas.length === 0;
  const rangeStart = (page - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(page * PAGE_SIZE, sortedMetas.length);

  const rowClass =
    "flex min-h-10 cursor-pointer select-none items-center justify-between gap-3 py-1 text-[13.5px] text-ink/75 transition-colors hover:text-ink";

  const chipClass = (active: boolean) =>
    `min-h-10 cursor-pointer rounded-control border px-2 py-1.5 text-center text-[13px] transition-colors ${
      active
        ? "border-heritage bg-heritage text-white"
        : "border-line bg-canvas text-ink/75 hover:border-ink hover:text-ink"
    }`;

  /* Filter body, identical in the desktop sidebar and the mobile drawer */
  const renderFilters = (idPrefix: string) => (
    <div className="space-y-5">
      {/* Motorcycle */}
      <fieldset className="space-y-1">
        <legend className="mb-1 text-[13px] font-medium text-ink">Motorcycle</legend>
        {modelCounts.map((opt) => (
          <label
            key={opt.slug}
            className={`${rowClass} ${opt.count === 0 && selectedModel !== opt.slug ? "opacity-55" : ""}`}
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <input
                type="radio"
                name={`${idPrefix}-model`}
                checked={selectedModel === opt.slug}
                onChange={() => handleModelSelect(opt.slug)}
                className="size-4 cursor-pointer accent-heritage"
              />
              <span className="truncate">{opt.name}</span>
            </span>
            <span className="text-[12.5px] text-ink/60">{opt.count}</span>
          </label>
        ))}
        {selectedModel !== "all" && unknownFitCount > 0 && (
          <p className="pt-1 text-[12px] leading-5 text-ink/60">
            {unknownFitCount} parts have no listed motorcycle and are hidden for {modelName}.
          </p>
        )}
      </fieldset>

      {/* Price */}
      {priceCeil > priceFloor && (
        <div className="space-y-2 border-t border-line pt-4">
          <div className="flex items-center justify-between">
            <label htmlFor={`${idPrefix}-price`} className="text-[13px] font-medium text-ink">
              Price
            </label>
            <span className="font-price text-[13px] font-semibold text-ink">
              {inr(priceFloor)} – {inr(priceValue)}
              {!priceActive ? "+" : ""}
            </span>
          </div>
          <input
            id={`${idPrefix}-price`}
            type="range"
            min={priceFloor}
            max={priceCeil}
            step={PRICE_STEP}
            value={priceValue}
            onChange={(e) => handlePrice(Number(e.target.value))}
            className="h-6 w-full cursor-pointer accent-heritage"
          />
          <div className="flex justify-between font-price text-[12px] font-semibold text-ink/60">
            <span>{inr(priceFloor)}</span>
            <span>{inr(priceCeil)}+</span>
          </div>
        </div>
      )}

      {/* Part type */}
      <fieldset className="space-y-1 border-t border-line pt-4">
        <legend className="mb-1 text-[13px] font-medium text-ink">Part type</legend>
        {systemTabs.map((s) => (
          <label
            key={s.id}
            className={`${rowClass} ${s.count === 0 && selectedSystem !== s.id ? "opacity-55" : ""}`}
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <input
                type="radio"
                name={`${idPrefix}-system`}
                checked={selectedSystem === s.id}
                onChange={() => setSelectedSystem(s.id)}
                className="size-4 cursor-pointer accent-heritage"
              />
              <span className="truncate">{s.label}</span>
            </span>
            <span className="text-[12.5px] text-ink/60">{s.count}</span>
          </label>
        ))}
      </fieldset>

      {/* Discount */}
      <div className="space-y-2.5 border-t border-line pt-4">
        <h4 className="text-[13px] font-medium text-ink">Discount</h4>
        <div className="grid grid-cols-2 gap-2">
          {DISCOUNT_STEPS.map((d) => (
            <button
              key={d}
              type="button"
              aria-pressed={minDiscount === d}
              onClick={() => setMinDiscount(minDiscount === d ? 0 : d)}
              className={chipClass(minDiscount === d)}
            >
              {d}% or more
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <div ref={rootRef} className="scroll-mt-24 space-y-6">
      {/* 1. Part type tabs */}
      <div className="relative">
        <div ref={tabsRef} onScroll={updateFade} className="no-scrollbar overflow-x-auto overflow-y-hidden">
          <div role="group" aria-label="Part type" className="flex w-full min-w-max gap-1 border-b border-line">
            {systemTabs.map((tab) => {
              const isActive = selectedSystem === tab.id;
              return (
                <button
                  key={tab.id}
                  ref={isActive ? activeTabRef : undefined}
                  onClick={() => setSelectedSystem(tab.id)}
                  aria-pressed={isActive}
                  className={`-mb-px flex min-h-11 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap border-b-2 px-3.5 py-2.5 text-[13.5px] transition-colors ${
                    isActive
                      ? "border-heritage font-medium text-ink"
                      : "border-transparent text-ink/70 hover:text-ink"
                  } ${tab.count === 0 && !isActive ? "opacity-60" : ""}`}
                >
                  <span>{tab.label}</span>
                  <span className="text-[12.5px] text-ink/60">{tab.count}</span>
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

      {/* 2. Search and controls */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-mute" strokeWidth={1.5} />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, OEM code or specification"
            aria-label="Search parts"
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
              <span className={`${DISPLAY_FONT} text-[17px] font-semibold text-ink`}>{sortedMetas.length}</span>{" "}
              {sortedMetas.length === 1 ? "part" : "parts"}
              {modelName ? ` for ${modelName}` : ""}
            </p>

            {hasResettable && (
              <button
                onClick={resetFilters}
                className="min-h-10 cursor-pointer text-[13px] text-ink/70 underline decoration-heritage decoration-1 underline-offset-4 transition-colors hover:text-ink"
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
              className="field h-11 cursor-pointer appearance-none truncate rounded-control bg-canvas pl-3 pr-8 text-[13.5px] md:h-10"
            >
              <option value="recommended">{tokens.length > 0 ? "Best match" : "Recommended"}</option>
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

        {/* Active filters (handy on mobile, where filters live in the drawer) */}
        {chips.length > 0 && (
          <div className="flex flex-wrap items-center gap-2" aria-label="Active filters">
            {chips.map((c) => (
              <button
                key={c.key}
                onClick={c.onRemove}
                aria-label={`Remove filter: ${c.label}`}
                className="flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border border-line bg-canvas px-3 text-[12.5px] text-ink transition-colors hover:border-ink"
              >
                <span className="max-w-[16rem] truncate">{c.label}</span>
                <X className="size-3.5 text-ink/60" strokeWidth={1.75} />
              </button>
            ))}
          </div>
        )}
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
          {renderFilters("side")}
        </aside>

        <div className="space-y-6 lg:col-span-9">
          <h2 ref={resultsRef} tabIndex={-1} className="sr-only">
            Parts, page {page} of {totalPages}
          </h2>

          {isLoading ? (
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3 lg:gap-3">
              {Array.from({ length: 6 }, (_, i) => (
                <PartCardSkeleton key={i} />
              ))}
            </div>
          ) : directoryIsEmpty ? (
            <div className="rounded-panel border border-line bg-canvas p-8 py-16 text-center">
              <Image
                src="/images/logo.webp"
                alt="RoyalSpares.in – Genuine Royal Enfield spare parts"
                width={453}
                height={229}
                className="mx-auto mb-4 h-12 w-auto object-contain opacity-80 dark:invert"
              />
              <p className={`${DISPLAY_FONT} text-[20px] font-medium text-ink`}>We’re still adding parts</p>
              <p className="mx-auto mt-1.5 max-w-sm text-[13.5px] leading-6 text-ink/70">
                Tell us which part you need and we’ll source it for you.
              </p>
              <Link href={REQUEST_PART_HREF} className="btn-secondary mt-5 inline-flex h-11 items-center px-4 text-[13.5px]">
                Request a part
              </Link>
            </div>
          ) : sortedMetas.length === 0 ? (
            <div className="rounded-panel border border-line bg-canvas p-8 py-16 text-center">
              <Image
                src="/images/logo.webp"
                alt="RoyalSpares.in – Genuine Royal Enfield spare parts"
                width={453}
                height={229}
                className="mx-auto mb-4 h-12 w-auto object-contain opacity-80 dark:invert"
              />
              <p className={`${DISPLAY_FONT} text-[20px] font-medium text-ink`}>No matching parts found</p>
              <p className="mx-auto mt-1.5 max-w-sm text-[13.5px] leading-6 text-ink/70">
                {trimmedQuery
                  ? `We couldn’t find “${trimmedQuery}”. Try fewer words, or ask us to source it.`
                  : "Clear the filters to see every part."}
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                <button onClick={resetFilters} className="btn-secondary h-11 cursor-pointer px-4 text-[13.5px]">
                  Reset filters
                </button>
                {trimmedQuery && (
                  <Link
                    href={`${REQUEST_PART_HREF}?part=${encodeURIComponent(trimmedQuery)}`}
                    className="btn-primary inline-flex h-11 items-center px-4 text-[13.5px]"
                  >
                    Request this part
                  </Link>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3 lg:gap-2">
                {pagedMetas.map((m, i) => {
                  const item = m.p;
                  return (
                    <PartCard
                      key={item.id}
                      item={item}
                      fitText={formatShortFitText(item.fitmentLabel, item.name, modelName)}
                      inCart={isInCart(item.partId)}
                      priority={page === 1 && i < 4}
                      onOpen={() => handlePartClick(item)}
                      onAdd={() =>
                        add({
                          id: item.partId,
                          name: item.name,
                          price: item.price,
                          img: item.img,
                          oem: item.oem,
                          subtext: item.description || item.fitmentLabel,
                        })
                      }
                    />
                  );
                })}
              </div>

              {/* Pagination: 1 2 3 … */}
              <nav
                aria-label="Pagination"
                className="flex flex-col items-center gap-3 border-t border-line pt-5 text-[12.5px] text-ink/70 sm:flex-row sm:justify-between"
              >
                <span>
                  {rangeStart}–{rangeEnd} of {sortedMetas.length} parts
                </span>

                {totalPages > 1 && (
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => goToPage(page - 1)}
                      disabled={page === 1}
                      aria-label="Previous page"
                      className="grid size-10 cursor-pointer place-items-center rounded-control border border-line bg-canvas text-ink/70 transition-colors hover:border-ink hover:text-ink disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-line disabled:hover:text-ink/70"
                    >
                      <ChevronLeft className="size-4" strokeWidth={1.5} />
                    </button>

                    {/* Small phones get a shorter list so it always fits */}
                    <PageButtons
                      items={getPageItems(page, totalPages, 0)}
                      page={page}
                      onPage={goToPage}
                      className="flex items-center gap-1 sm:hidden"
                    />
                    <PageButtons
                      items={getPageItems(page, totalPages, 1)}
                      page={page}
                      onPage={goToPage}
                      className="hidden items-center gap-1 sm:flex"
                    />

                    <button
                      onClick={() => goToPage(page + 1)}
                      disabled={page === totalPages}
                      aria-label="Next page"
                      className="grid size-10 cursor-pointer place-items-center rounded-control border border-line bg-canvas text-ink/70 transition-colors hover:border-ink hover:text-ink disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-line disabled:hover:text-ink/70"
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

              <div className="flex-1 overflow-y-auto p-5">{renderFilters("drawer")}</div>

              <div className="flex gap-2 border-t border-line bg-offset p-4">
                <button onClick={resetFilters} className="btn-secondary h-11 flex-1 cursor-pointer text-[13.5px]">
                  Reset
                </button>
                <button
                  onClick={() => setIsFilterDrawerOpen(false)}
                  className="btn-primary h-11 flex-1 cursor-pointer text-[13.5px]"
                >
                  Show {sortedMetas.length} {sortedMetas.length === 1 ? "part" : "parts"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}