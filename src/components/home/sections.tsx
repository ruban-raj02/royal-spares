"use client";
import {
  useState,
  useEffect,
  useId,
  useMemo,
  useCallback,
  useRef,
  type ReactNode,
  type FormEvent,
  type MouseEvent as RMouseEvent,
  type PointerEvent as RPointerEvent,
} from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  ChevronRight,
  ArrowUpRight,
  ArrowRight,
  Plus,
  ShoppingBag,
  Check,
  Search,
  Camera,
  MessageCircle,
  Clock,
  Settings,
  CircleDot,
  Link2,
  Gauge,
  Zap,
  Shield,
  Wrench,
  Star,
  Truck,
  ShieldCheck,
  Package,
  X,
  type LucideIcon,
} from "lucide-react";
import { articles, bikes, categories, inr, Part } from "@/lib/data";
import { useCart } from "@/components/cart";
import { Photo } from "./photo";
import { PartOemBadge } from "@/components/ui/part-oem-badge";
import { WishlistButton } from "@/components/wishlist";
import { EngineStrip, DrivetrainStrip, GaugeStrip, HeadArt, SectionGlow } from "./section-art";

/* ================================================================== */
/*  Config you will probably want to edit                              */
/* ================================================================== */

const WHATSAPP = "919940043885";

/**
 * Front-end bundle discount (0.05 = 5%). Set to 0 to disable.
 * IMPORTANT: re-price bundles on the server at checkout, never trust cart prices.
 */
const BUNDLE_DISCOUNT = 0.05;

/** Variants shown in the "My Bike" selector. Edit to match your catalogue. */
const VARIANTS: Record<string, string[]> = {
  "classic-350": ["Redditch", "Halcyon", "Signals", "Dark", "Chrome"],
  "bullet-350": ["Standard", "Military"],
  "hunter-350": ["Retro", "Metro"],
  "himalayan-450": ["Base", "Pass", "Summit"],
  "interceptor-650": ["Standard", "Custom"],
  "continental-gt-650": ["British Green", "Other"],
};

/** Keywords used to decide whether a part "fits" the saved bike (matched against name + fits text). */
const FIT_KEYS: Record<string, string[]> = {
  "classic-350": ["classic 350", "j-series", "j series"],
  "bullet-350": ["bullet 350", "j-series", "j series", "uce"],
  "hunter-350": ["hunter", "j-series", "j series"],
  "himalayan-450": ["himalayan"],
  "interceptor-650": ["interceptor", "650", "twin"],
  "continental-gt-650": ["continental gt", "650", "twin"],
};

/** Depots. Fill `eta` (e.g. "1-2 days") once confirmed; it is hidden while empty. */
const DEPOTS = [
  { city: "Delhi", x: 128, y: 96, eta: "" },
  { city: "Mumbai", x: 64, y: 206, eta: "" },
  { city: "Bengaluru", x: 120, y: 268, eta: "" },
  { city: "Chennai", x: 148, y: 258, eta: "" },
];

const POPULAR_SEARCHES = [
  "Clutch plate",
  "Air filter",
  "Oil filter",
  "Brake pads",
  "Chain sprocket kit",
  "Spark plug",
  "Horn",
  "Battery",
  "Throttle cable",
  "Headlight bulb",
];

/**
 * Service kits. Parts are picked from the catalogue by name match, preferring
 * parts that fit the saved bike. For a curated kit, list exact part ids in `ids`.
 */
type Kit = { id: string; title: string; sub: string; match: RegExp[]; q: string; ids?: string[] };
const KITS: Kit[] = [
  {
    id: "service-10k",
    title: "10,000 km service kit",
    sub: "Oil filter, air filter and spark plug",
    match: [/oil filter/i, /air filter/i, /spark plug/i],
    q: "service",
  },
  {
    id: "brake",
    title: "Brake service kit",
    sub: "Pads or shoes with brake hardware",
    match: [/brake (pad|shoe)/i, /brake (fluid|caliper|disc|lever)/i],
    q: "brake pad",
  },
  {
    id: "chain",
    title: "Chain and sprocket kit",
    sub: "Drive chain with matching sprockets",
    match: [/drive chain|chain (kit|set)|chain$/i, /sprocket/i],
    q: "chain sprocket",
  },
];

/* ================================================================== */
/*  Types and small helpers                                            */
/* ================================================================== */

type Bike = (typeof bikes)[number];
type Category = (typeof categories)[number];

const f = (n: number) => n.toFixed(2);
const pt = (r: number, deg: number): [number, number] => {
  const a = (deg * Math.PI) / 180;
  return [r * Math.cos(a), r * Math.sin(a)];
};

const useUid = () => useId().replace(/[^a-zA-Z0-9]/g, "");
const hair = (id: string) => ({
  fill: "none",
  stroke: `url(#${id})`,
  strokeWidth: 1,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
});

const wa = (text: string) => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text)}`;
const disc = (price: number) => Math.round(price * (1 - BUNDLE_DISCOUNT));
const withBike = (href: string, slug?: string) =>
  slug ? `${href}${href.includes("?") ? "&" : "?"}bike=${slug}` : href;
const opt = <T,>(o: unknown, key: string): T | undefined => (o as Record<string, T>)[key];

function useMounted() {
  const [m, setM] = useState(false);
  useEffect(() => setM(true), []);
  return m;
}

function yearsOf(b: Bike): string[] {
  const m = String(b.years).match(/(\d{4})\D+(\d{4})/);
  if (!m) return [];
  const a = +m[1];
  const z = +m[2];
  return Array.from({ length: z - a + 1 }, (_, i) => String(z - i));
}

function fitsBike(p: Part, slug?: string): boolean | null {
  if (!slug) return null;
  const hay = `${p.name ?? ""} ${p.fits ?? ""}`.toLowerCase();
  const keys = FIT_KEYS[slug] ?? [slug.replace(/-/g, " ")];
  return keys.some((k) => hay.includes(k));
}

const CAT_ICON: Record<string, LucideIcon> = {
  "engine-filters": Settings,
  "brakes-hydraulics": CircleDot,
  "chain-sprockets": Link2,
  "cables-controls": Gauge,
  "electrical-ignition": Zap,
  "body-chassis": Shield,
};

/* ================================================================== */
/*  My Bike (saved in the browser, shared across all sections)         */
/* ================================================================== */

type MyBike = { slug: string; year?: string; variant?: string };
const BIKE_KEY = "rs:mybike";
const BIKE_EVT = "rs:mybike-change";

function readBike(): MyBike | null {
  try {
    const raw = localStorage.getItem(BIKE_KEY);
    return raw ? (JSON.parse(raw) as MyBike) : null;
  } catch {
    return null;
  }
}

function useMyBike() {
  const [myBike, setMyBike] = useState<MyBike | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const sync = () => setMyBike(readBike());
    sync();
    setReady(true);
    window.addEventListener(BIKE_EVT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(BIKE_EVT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const save = useCallback((next: MyBike | null) => {
    try {
      if (next) localStorage.setItem(BIKE_KEY, JSON.stringify(next));
      else localStorage.removeItem(BIKE_KEY);
    } catch {
      /* storage can be blocked; the choice then lasts only for this view */
    }
    window.dispatchEvent(new Event(BIKE_EVT));
  }, []);

  const bike = useMemo(() => bikes.find((b) => b.slug === myBike?.slug) ?? null, [myBike]);
  return { myBike, bike, ready, save };
}

/* ================================================================== */
/*  Parts pool (one shared fetch) and service kits                     */
/* ================================================================== */

let poolCache: Promise<Part[]> | null = null;
function fetchPool(): Promise<Part[]> {
  if (!poolCache) {
    poolCache = fetch("/api/parts?limit=60&format=part")
      .then((r) => r.json())
      .then((j) => (Array.isArray(j?.data) ? (j.data as Part[]) : []))
      .catch(() => {
        poolCache = null;
        return [] as Part[];
      });
  }
  return poolCache;
}

function usePartsPool(initial?: Part[]) {
  const [pool, setPool] = useState<Part[]>(initial ?? []);
  useEffect(() => {
    let live = true;
    fetchPool().then((rows) => {
      if (!live || !rows.length) return;
      setPool((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        return [...prev, ...rows.filter((r) => !seen.has(r.id))];
      });
    });
    return () => {
      live = false;
    };
  }, []);
  return pool;
}

function buildKit(kit: Kit, pool: Part[], slug?: string): Part[] {
  if (kit.ids?.length) return kit.ids.map((id) => pool.find((p) => p.id === id)).filter(Boolean) as Part[];
  const parts: Part[] = [];
  for (const rx of kit.match) {
    const candidates = pool.filter((p) => rx.test(p.name) && !parts.includes(p));
    const pick = (slug ? candidates.find((p) => fitsBike(p, slug)) : undefined) ?? candidates[0];
    if (pick) parts.push(pick);
  }
  return parts;
}

function useKit(id: string) {
  const kit = KITS.find((k) => k.id === id) ?? KITS[0];
  const pool = usePartsPool();
  const { myBike } = useMyBike();
  const { add } = useCart();
  const [done, setDone] = useState(false);

  const parts = useMemo(() => buildKit(kit, pool, myBike?.slug), [kit, pool, myBike?.slug]);
  const full = parts.reduce((s, p) => s + p.price, 0);
  const total = parts.reduce((s, p) => s + disc(p.price), 0);

  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => setDone(false), 2200);
    return () => clearTimeout(t);
  }, [done]);

  const addAll = () => {
    parts.forEach((p) =>
      add({ id: p.id, name: p.name, price: disc(p.price), img: p.img, oem: p.oem, subtext: p.fits }),
    );
    setDone(true);
  };

  return { kit, parts, full, total, ready: parts.length >= 2, addAll, done };
}

/* ================================================================== */
/*  Decorative SVGs (unchanged)                                        */
/* ================================================================== */

/* Linear fade */
function Lin({
  id,
  x1,
  y1,
  x2,
  y2,
  tone = "text-ink",
  from = 0.9,
  to = 0.05,
}: {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  tone?: string;
  from?: number;
  to?: number;
}) {
  return (
    <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={x1} y1={y1} x2={x2} y2={y2} className={tone}>
      <stop offset="0" stopColor="currentColor" stopOpacity={from} />
      <stop offset="1" stopColor="currentColor" stopOpacity={to} />
    </linearGradient>
  );
}

/* Radial fade from the centre of a round part */
function Rad({
  id,
  tone = "text-ink",
  from = 0.95,
  to = 0.08,
}: {
  id: string;
  tone?: string;
  from?: number;
  to?: number;
}) {
  return (
    <radialGradient id={id} gradientUnits="userSpaceOnUse" cx={0} cy={0} r={150} className={tone}>
      <stop offset="0" stopColor="currentColor" stopOpacity={from} />
      <stop offset="1" stopColor="currentColor" stopOpacity={to} />
    </radialGradient>
  );
}

/* Wire-spoked wheel */
function SpokedWheel({ className = "" }: { className?: string }) {
  const u = useUid();
  const spokes = Array.from({ length: 32 }, (_, i) => {
    const a = i * (360 / 32);
    const [x0, y0] = pt(24, a);
    const [x1, y1] = pt(112, a + (i % 2 ? 26 : -26));
    return `M${f(x0)} ${f(y0)}L${f(x1)} ${f(y1)}`;
  }).join("");
  return (
    <svg viewBox="-150 -150 300 300" className={className} aria-hidden>
      <defs>
        <Rad id={`${u}-ink`} />
        <Rad id={`${u}-brass`} tone="text-heritage" from={1} />
        <Rad id={`${u}-fill`} tone="text-heritage" from={0.2} to={0.02} />
      </defs>
      <g {...hair(`${u}-brass`)}>
        <circle r="146" />
        <circle r="138" />
        <circle r="14" />
      </g>
      <g {...hair(`${u}-ink`)}>
        <circle r="122" fill={`url(#${u}-fill)`} />
        <circle r="112" />
        <path d={spokes} />
        <circle r="28" fill={`url(#${u}-fill)`} />
        <circle r="6" />
      </g>
    </svg>
  );
}

/* Handlebar with levers and grips */
function Handlebar({ className = "" }: { className?: string }) {
  const u = useUid();
  const half = (
    <>
      <rect x="6" y="84" width="30" height="30" rx="7" transform="rotate(-16 21 99)" />
      <path d="M34 78C58 58 86 56 114 68M34 86C58 68 84 68 108 76L114 68" />
    </>
  );
  return (
    <svg viewBox="0 0 320 130" className={className} aria-hidden>
      <defs>
        <Lin id={`${u}-ink`} x1={0} y1={0} x2={320} y2={0} from={0.95} to={0.05} />
        <Lin id={`${u}-brass`} x1={0} y1={0} x2={320} y2={0} tone="text-heritage" from={1} to={0.05} />
      </defs>
      <g {...hair(`${u}-ink`)}>
        <path d="M20 92C60 46 110 32 160 32C210 32 260 46 300 92" />
        <path d="M20 100C60 54 110 40 160 40C210 40 260 54 300 100" />
        {half}
        <g transform="translate(320 0) scale(-1 1)">{half}</g>
      </g>
      <g {...hair(`${u}-brass`)}>
        <rect x="146" y="26" width="28" height="22" rx="4" />
        <path d="M154 30V44M166 30V44" />
      </g>
    </svg>
  );
}

const base = "absolute text-ink opacity-45";
const fade = "linear-gradient(to bottom, transparent 0%, black 14%, black 86%, transparent 100%)";

function SectionArt() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
      style={{ WebkitMaskImage: fade, maskImage: fade }}
    >
      <div className="absolute -right-32 top-0 size-[28rem] rounded-full bg-heritage/10 blur-3xl" />
      <SpokedWheel className={`${base} -right-28 -top-20 size-72 md:-right-36 md:-top-36 md:size-[28rem]`} />
      <Handlebar className={`${base} -left-6 top-2 hidden w-72 -rotate-[5deg] lg:block`} />
    </div>
  );
}

/* ================================================================== */
/*  Shared UI                                                          */
/* ================================================================== */

function Head({
  title,
  sub,
  href,
  cta,
  art,
}: {
  title: string;
  sub?: string;
  href?: string;
  cta?: string;
  art?: ReactNode;
}) {
  return (
    <div className="relative mb-6 flex flex-col gap-2 md:mb-7 md:flex-row md:items-end md:justify-between md:gap-4 lg:mb-9">
      {art}
      <div className="min-w-0 flex-1">
        <span className="mb-4 block h-px w-12 bg-heritage" aria-hidden />
        <h2
          className="--font-fraunces text-[26px] font-medium leading-[1.12] tracking-[-0.02em] text-ink md:text-[34px]"
        >
          {title}
        </h2>
        {sub && (
          <p className="mt-2 min-h-[40px] text-[14px] leading-5 text-ink/70 line-clamp-2 md:min-h-0 md:line-clamp-none lg:text-[15px] lg:leading-6">
            {sub}
          </p>
        )}
      </div>
      {href && cta && (
        <Link
          href={href}
          className="link-action mt-0.5 shrink-0 self-start text-[13.5px] font-medium md:mt-0 md:self-end lg:text-sm"
        >
          <span>{cta}</span>
          <ChevronRight className="size-3 md:size-3.5" />
        </Link>
      )}
    </div>
  );
}

function Pills<T extends string>({
  items,
  value,
  onChange,
  label,
}: {
  items: { id: T; label: string; count?: number }[];
  value: T;
  onChange: (id: T) => void;
  label: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className="no-scrollbar -mx-3.5 mb-4 flex gap-2 overflow-x-auto px-3.5 md:mx-0 md:px-0"
    >
      {items.map((i) => {
        const on = i.id === value;
        return (
          <button
            key={i.id}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(i.id)}
            className={`shrink-0 rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-heritage ${
              on
                ? "border-ink bg-ink text-white"
                : "border-ink/15 bg-white text-ink/80 hover:border-ink/40"
            }`}
          >
            {i.label}
            {i.count !== undefined && (
              <span className={`ml-1.5 text-[11.5px] ${on ? "text-white/70" : "text-mute"}`}>{i.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

const selectCls =
  "h-11 w-full rounded-control border border-ink/15 bg-white px-3 text-[14px] text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-heritage disabled:bg-well disabled:text-mute";

/* ================================================================== */
/*  1. My Bike selector                                                */
/* ================================================================== */

export function MyBikeBar() {
  const { myBike, bike, ready, save } = useMyBike();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ slug: "", year: "", variant: "" });

  useEffect(() => {
    if (myBike) setDraft({ slug: myBike.slug, year: myBike.year ?? "", variant: myBike.variant ?? "" });
  }, [myBike]);

  const draftBike = bikes.find((b) => b.slug === draft.slug);
  const years = draftBike ? yearsOf(draftBike) : [];
  const variants = draft.slug ? (VARIANTS[draft.slug] ?? []) : [];

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!draft.slug) return;
    save({ slug: draft.slug, year: draft.year || undefined, variant: draft.variant || undefined });
    setEditing(false);
  };

  return (
    <section className="shell section !pb-0 !pt-4 lg:!pt-6" aria-label="Your motorcycle">
      <div className="rounded-control border border-ink/10 bg-white p-3 shadow-[0_20px_40px_-32px_rgba(0,0,0,0.45)] md:p-4">
        {!ready ? (
          <div className="min-h-[76px]" aria-busy />
        ) : bike && !editing ? (
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-stock/10 text-stock">
                <Check className="size-5" />
              </span>
              <div className="min-w-0">
                <p className="text-[12px] text-mute">Showing parts for</p>
                <p className="truncate text-[16px] font-semibold text-ink">
                  {bike.name}
                  {myBike?.year ? ` ${myBike.year}` : ""}
                  {myBike?.variant ? `, ${myBike.variant}` : ""}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link href={`/bikes/${bike.slug}`} className="btn-add">
                <span>View compatible parts</span>
              </Link>
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="rounded-control border border-ink/15 px-3 py-2 text-[13px] font-medium text-ink hover:border-ink/40"
              >
                Change
              </button>
              <button
                type="button"
                onClick={() => save(null)}
                aria-label="Clear my bike"
                className="grid size-9 place-items-center rounded-control text-mute hover:text-ink"
              >
                <X className="size-4" />
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="flex items-center gap-3 lg:w-60 lg:shrink-0">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-heritage/10 text-heritage">
                <Wrench className="size-5" />
              </span>
              <div>
                <p className="text-[15px] font-semibold text-ink">Find parts that fit</p>
                <p className="text-[12.5px] text-mute">Pick your bike once. We remember it.</p>
              </div>
            </div>
            <div className="grid flex-1 grid-cols-2 gap-2.5 md:grid-cols-3">
              <label className="col-span-2 md:col-span-1">
                <span className="sr-only">Model</span>
                <select
                  className={selectCls}
                  value={draft.slug}
                  onChange={(e) => setDraft({ slug: e.target.value, year: "", variant: "" })}
                >
                  <option value="">Select model</option>
                  {bikes.map((b) => (
                    <option key={b.slug} value={b.slug}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span className="sr-only">Year</span>
                <select
                  className={selectCls}
                  value={draft.year}
                  disabled={!years.length}
                  onChange={(e) => setDraft({ ...draft, year: e.target.value })}
                >
                  <option value="">Year</option>
                  {years.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span className="sr-only">Variant</span>
                <select
                  className={selectCls}
                  value={draft.variant}
                  disabled={!variants.length}
                  onChange={(e) => setDraft({ ...draft, variant: e.target.value })}
                >
                  <option value="">Variant</option>
                  {variants.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={!draft.slug}
                className="h-11 flex-1 rounded-control bg-ink px-5 text-[14px] font-medium text-white transition-opacity disabled:opacity-40 lg:flex-none"
              >
                Save my bike
              </button>
              {bike && (
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="h-11 rounded-control border border-ink/15 px-4 text-[13px] font-medium text-ink"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        )}
      </div>
    </section>
  );
}

/* ================================================================== */
/*  2. Shop by motorcycle                                              */
/* ================================================================== */

/**
 * Some bike photos are cropped tighter than others, so they look zoomed in.
 * Scale those down here so every bike appears the same size. 1 = no change.
 * If another bike looks too big or small, add its slug and nudge the number.
 */
const BIKE_IMG_SCALE: Record<string, number> = {
  "interceptor-650": 0.82,
};

export function ShopByBike() {
  const { myBike } = useMyBike();

  // A returning rider's saved bike comes first
  const list = useMemo(() => {
    if (!myBike) return bikes;
    return [...bikes].sort((a, b) => Number(b.slug === myBike.slug) - Number(a.slug === myBike.slug));
  }, [myBike]);

  return (
    <section className="relative isolate overflow-hidden">
      <SectionArt />
      <div className="shell section">
        <Head
          title="Shop by motorcycle"
          sub="Select your Royal Enfield model to view compatible parts"
          href="/bikes"
          cta={`View all (${bikes.length})`}
        />

        {/* Mobile: snap-scroll row. Tablet: 3 columns. Desktop: 6 columns */}
        <ul className="no-scrollbar -mx-3.5 flex snap-x snap-mandatory scroll-pl-3.5 gap-2.5 overflow-x-auto px-3.5 pb-2 pt-1 md:mx-0 md:grid md:grid-cols-3 md:snap-none md:overflow-visible md:px-0 md:pb-0 md:pt-0 lg:grid-cols-6 lg:gap-3">
          {list.map((b) => {
            const mine = myBike?.slug === b.slug;
            return (
              <li key={b.slug} className="w-[62%] shrink-0 snap-start sm:w-[42%] md:w-auto md:shrink">
                <Link
                  href={`/bikes/${b.slug}`}
                  className={`group relative flex h-full flex-col rounded-2xl border bg-white p-3 shadow-[0_18px_36px_-28px_rgba(0,0,0,0.45)] transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-heritage ${
                    mine
                      ? "border-stock ring-2 ring-stock/25"
                      : "border-ink/10 hover:-translate-y-0.5 hover:border-ink/30 hover:shadow-[0_24px_40px_-28px_rgba(0,0,0,0.5)]"
                  }`}
                >
                  {/* Top row: engine size + status */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-medium text-mute">{b.engine}</span>
                    {mine ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-stock px-2.5 py-1 text-[11.5px] font-semibold text-white">
                        <Check className="size-3" />
                        My Bike
                      </span>
                    ) : (
                      <span className="grid size-6 place-items-center rounded-md border border-ink/15 text-ink/70 transition-colors group-hover:border-ink group-hover:bg-ink group-hover:text-white">
                        <ArrowRight className="size-3.5" />
                      </span>
                    )}
                  </div>

                  {/* Bike photo */}
                  <div className="relative my-1 aspect-[3/2] w-full">
                    <div
                      className="h-full w-full"
                      style={{ transform: `scale(${BIKE_IMG_SCALE[b.slug] ?? 1})` }}
                    >
                      <Photo
                        src={b.img}
                        alt={b.name}
                        fit="contain"
                        className="h-full w-full transition-transform duration-500 group-hover:scale-105"
                      />
                    </div>
                  </div>

                  {/* Name + variants */}
                  <h3 className="--font-fraunces text-[18px] font-bold leading-6 tracking-[-0.01em] text-ink md:text-[17px] lg:text-[18px]">
                    {b.name}
                  </h3>
                  <p className="mt-0.5 truncate text-[13px] text-mute">{b.sub}</p>

                  {/* Years + parts count */}
                  <div className="mt-auto flex items-center justify-between gap-2 pt-3 text-[12.5px] text-mute">
                    <span className="truncate">{b.years}</span>
                    <span className="shrink-0 font-medium text-ink/80">{b.schematics} Parts</span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>

        {/* Fitment help */}
        <div className="mt-4 flex flex-col gap-2.5 rounded-control border border-ink/10 bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[13.5px] leading-5 text-ink/80">
            <span className="font-medium text-ink">Can’t find your model?</span> Send us your bike’s model and year
            and we will confirm fitment before you order.
          </p>
          <a
            href={wa("Hi RoyalSpares, I can’t find my bike model. Model and year: ")}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-control bg-heritage px-4 text-[13.5px] font-medium text-white"
          >
            <MessageCircle className="size-4" />
            Ask on WhatsApp
          </a>
        </div>
      </div>
    </section>
  );
}

/* ================================================================== */
/*  3. Categories: bento tiles, zoomable bike, search chips            */
/* ================================================================== */

/** Fallback copy, used only when your category data has no blurb or sub text. */
const CAT_META: Record<string, { sub: string; blurb: string }> = {
  "engine-filters": {
    sub: "Filters, gaskets, pistons & service kits",
    blurb: "Cylinder heads, pistons, gaskets, high-flow air filters, oil filters & service kits.",
  },
  "electrical-ignition": {
    sub: "Stators, CDI, coils, wiring & bulbs",
    blurb: "Stators, CDI units, ignition coils, wiring and bulbs.",
  },
  "body-chassis": {
    sub: "Fenders, crash guards, tanks & seats",
    blurb: "Fenders, crash guards, tanks and seats.",
  },
  "brakes-hydraulics": {
    sub: "Discs, pads, calipers & lines",
    blurb: "Discs, pads, calipers and brake lines.",
  },
  "chain-sprockets": {
    sub: "Drive chains, front & rear sprockets",
    blurb: "Drive chains with front and rear sprockets.",
  },
  "cables-controls": {
    sub: "Throttle, clutch, levers & grips",
    blurb: "Throttle and clutch cables, levers and grips.",
  },
};

/**
 * Bento placement per tile (index = position after sorting by part count).
 *  mobile  (2 cols):  hero full width, then one tall tile beside two stacked
 *                     compact tiles, then two tiles side by side
 *  tablet  (6 cols):  hero full width, then 3 tiles, then 2 tiles
 *  desktop (12 cols): hero + 2 tiles on row one, 3 equal tiles on row two
 */
const BENTO_SPANS = [
  "col-span-2 md:col-span-6 lg:col-span-6",
  "col-span-1 row-span-2 md:row-span-1 md:col-span-2 lg:col-span-3",
  "col-span-1 md:col-span-2 lg:col-span-3",
  "col-span-1 md:col-span-2 lg:col-span-4",
  "col-span-1 md:col-span-3 lg:col-span-4",
  "col-span-1 md:col-span-3 lg:col-span-4",
];

/** How each tile is laid out on mobile only (tablet and up use the normal tile) */
const MOBILE_TILE: ("tall" | "row" | undefined)[] = [undefined, "tall", "row", "row", undefined, undefined];

/** The big feature tile (first, biggest category) */
function CatFeature({ c, bikeSlug }: { c: Category; bikeSlug?: string }) {
  const meta = CAT_META[c.slug];
  const blurb = opt<string>(c, "blurb") ?? meta?.blurb;
  const Icon = CAT_ICON[c.slug] ?? Wrench;

  return (
    <Link
      href={withBike(`/categories/${c.slug}`, bikeSlug)}
      className="group relative flex h-full min-h-[11.5rem] overflow-hidden rounded-2xl border border-ink/10 bg-gradient-to-br from-well via-white to-white shadow-[0_24px_44px_-32px_rgba(0,0,0,0.5)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-heritage md:min-h-[15rem]"
    >
      {/* Text */}
      <div className="relative z-10 flex w-[56%] flex-col justify-center gap-2 p-3.5 md:w-[48%] md:gap-3 md:p-7">
        <span className="grid size-8 place-items-center rounded-lg bg-heritage/10 text-heritage md:size-9">
          <Icon className="size-4 md:size-[18px]" />
        </span>
        <h3 className="--font-heading text-[21px] font-bold leading-6 tracking-[-0.015em] text-ink md:text-[30px] md:leading-9">
          {c.name}
        </h3>
        <span className="text-[12.5px] font-medium text-stock md:text-[13.5px]">{c.parts} Genuine Parts</span>
        {blurb && (
          <p className="hidden text-[13.5px] leading-5 text-ink/75 sm:line-clamp-3 md:max-w-sm">{blurb}</p>
        )}
        <span className="mt-1 inline-flex h-9 w-fit items-center gap-2 rounded-control bg-heritage px-3.5 text-[13px] font-medium text-white transition-transform group-hover:translate-x-0.5 md:mt-2 md:h-11 md:px-5 md:text-[14px]">
          Explore Parts
          <ArrowRight className="size-4" />
        </span>
      </div>

      {/* Image */}
      <div className="absolute inset-y-0 right-0 w-[48%] md:w-[54%]">
        <Photo
          src={c.img}
          alt={c.name}
          fit="contain"
          className="h-full w-full p-2 transition-transform duration-700 group-hover:scale-105 md:p-4"
        />
      </div>

    </Link>
  );
}

/**
 * Regular tile: photo on top, details below.
 * `mobile` only changes the layout on phones:
 *   "tall" = stretches over two rows, photo fills the space above the text
 *   "row"  = compact, photo on the left and text on the right
 */
function CatTile({
  c,
  bikeSlug,
  mobile,
}: {
  c: Category;
  bikeSlug?: string;
  mobile?: "tall" | "row";
}) {
  const sub = opt<string>(c, "sub") ?? CAT_META[c.slug]?.sub;
  const row = mobile === "row";

  const rootCls = row ? "flex-row md:flex-col" : "flex-col";

  // Photo box. Desktop: grows to fill spare height so there is no blank gap under the text.
  const imgCls =
    mobile === "tall"
      ? "min-h-[6.5rem] w-full flex-1 md:min-h-0 md:flex-none md:shrink-0 md:aspect-[16/9]"
      : row
        ? "w-[40%] shrink-0 self-stretch md:w-full md:self-auto md:aspect-[16/9]"
        : "aspect-[16/10] w-full shrink-0 md:aspect-[16/9]";

  const bodyCls = row
    ? "flex min-w-0 flex-1 flex-col justify-center p-2.5 md:flex-none md:justify-start md:p-3.5"
    : "flex shrink-0 flex-col p-3 md:p-3.5";

  return (
    <Link
      href={withBike(`/categories/${c.slug}`, bikeSlug)}
      className={`group flex h-full overflow-hidden rounded-2xl border border-ink/10 bg-white shadow-[0_18px_36px_-28px_rgba(0,0,0,0.45)] transition-all duration-300 hover:-translate-y-0.5 hover:border-ink/30 hover:shadow-[0_24px_40px_-28px_rgba(0,0,0,0.5)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-heritage ${rootCls}`}
    >
      <div
        className={`relative overflow-hidden bg-white lg:aspect-auto lg:min-h-[8rem] lg:w-full lg:flex-1 lg:shrink ${imgCls}`}
      >
        <Photo
          src={c.img}
          alt={c.name}
          className="absolute inset-0 h-full w-full transition-transform duration-700 group-hover:scale-105"
        />
      </div>

      <div className={bodyCls}>
        <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-2">
          <h3
            className={`font-semibold tracking-[-0.01em] text-ink md:text-[16px] ${
              row ? "line-clamp-2 text-[13.5px] leading-[18px] md:line-clamp-none md:leading-5" : "text-[14.5px] leading-5"
            }`}
          >
            {c.name}
          </h3>
          <span className="shrink-0 text-[12.5px] font-medium text-mute">{c.parts} Parts</span>
        </div>
        {sub && <p className="mt-1 hidden line-clamp-1 text-[12.5px] text-mute sm:block">{sub}</p>}
        <span
          className={`mt-2.5 items-center gap-1.5 text-[13px] font-semibold text-ink ${
            row ? "hidden md:inline-flex" : "inline-flex"
          }`}
        >
          Browse
          <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-1" />
        </span>
      </div>
    </Link>
  );
}

/** Your real photo, served from /public/images/explore-bike.png */
const EXPLORE_IMG = "/images/explore-bike.png";

/**
 * x / y = the spot on the bike, as a percentage of the image (x from left, y from top).
 * zoom  = how far to zoom in on that spot.
 * left  = true puts the name box to the left of the part instead of the right.
 *
 * Set HOTSPOT_DEBUG to true and click the image: the x / y of the click
 * is printed in the browser console.
 */
const HOTSPOT_DEBUG = false;
const HOTSPOTS: { slug: string; x: number; y: number; zoom: number; left?: boolean }[] = [
  { slug: "engine-filters", x: 46.7, y: 71.3, zoom: 2.3 },
  { slug: "brakes-hydraulics", x: 82.2, y: 67.5, zoom: 2.4, left: true },
  { slug: "chain-sprockets", x: 31.7, y: 70.6, zoom: 2.4, left: true },
  { slug: "cables-controls", x: 63.7, y: 30, zoom: 2.3 },
  { slug: "electrical-ignition", x: 73.3, y: 43.7, zoom: 2.4 },
  { slug: "body-chassis", x: 54.2, y: 40, zoom: 2, left: true },
];

/** Zoom speed. Lower is slower and softer, higher is snappier. */
const STIFFNESS = 5.5;

/** Short pause before zooming out, so moving between parts does not bounce. */
const LEAVE_DELAY = 140;

type View = { s: number; x: number; y: number };
const REST: View = { s: 1, x: 0, y: 0 };

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Centres the hotspot, without ever pulling the photo's edge into the frame. */
function viewFor(slug: string | null): View {
  const h = HOTSPOTS.find((p) => p.slug === slug);
  if (!h) return REST;
  const s = h.zoom;
  return {
    s,
    x: clamp(50 - h.x * s, 100 - 100 * s, 0),
    y: clamp(50 - h.y * s, 100 - 100 * s, 0),
  };
}

/* Name box position, measured from the part, in % of the frame */
const RUN_X = 8; // sideways reach of the slanted line
const RUN_Y = 26; // how far the line rises
const ARM = 4; // short flat run into the box
const LINE_WIDTH = 9; // line thickness

/** Where the line and box sit once the zoom has landed on the part. */
function calloutFor(h: (typeof HOTSPOTS)[number]) {
  const v = viewFor(h.slug);
  const dir = h.left ? -1 : 1;
  const x = h.x * v.s + v.x;
  const y = h.y * v.s + v.y;
  const ex = x + dir * RUN_X;
  const ey = y - RUN_Y;
  const ax = ex + dir * ARM;
  // The SVG is 1600x900, so 1% of x = 16 units and 1% of y = 9 units
  return { dir, x, y, ax, ey, d: `M${x * 16} ${y * 9} L${ex * 16} ${ey * 9} L${ax * 16} ${ey * 9}` };
}

/**
 * Spring-driven zoom. Unlike a CSS transition, it keeps its speed when the
 * target changes mid-way, so jumping from part to part stays fluid.
 */
function useSmoothZoom(active: string | null) {
  const ref = useRef<HTMLDivElement>(null);
  const pos = useRef<View>({ ...REST });
  const vel = useRef<View>({ s: 0, x: 0, y: 0 });
  // The part the zoom has arrived at; the line and box wait for this
  const [arrived, setArrived] = useState<string | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const target = viewFor(active);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const keys = ["s", "x", "y"] as const;
    let frame = 0;
    let last: number | null = null;
    setArrived(null);

    const paint = () => {
      const s = Math.max(1, pos.current.s);
      const x = clamp(pos.current.x, 100 - 100 * s, 0);
      const y = clamp(pos.current.y, 100 - 100 * s, 0);
      el.style.transform = `translate(${x}%, ${y}%) scale(${s})`;
    };

    const finish = () => {
      pos.current = { ...target };
      vel.current = { s: 0, x: 0, y: 0 };
      paint();
      // Dropping will-change lets the browser redraw the zoomed photo sharply
      el.style.willChange = "auto";
      setArrived(active);
    };

    const tick = (now: number) => {
      const dt = last === null ? 1 / 60 : Math.min((now - last) / 1000, 0.05);
      last = now;
      const decay = Math.exp(-STIFFNESS * dt);
      let moving = false;

      for (const k of keys) {
        const d = pos.current[k] - target[k];
        const step = (vel.current[k] + STIFFNESS * d) * dt;
        vel.current[k] = (vel.current[k] - STIFFNESS * step) * decay;
        pos.current[k] = target[k] + (d + step) * decay;

        const limit = k === "s" ? 0.0005 : 0.02;
        if (Math.abs(pos.current[k] - target[k]) > limit || Math.abs(vel.current[k]) > limit * 5) {
          moving = true;
        }
      }

      if (!moving) return finish();
      paint();

      // Close enough to look landed, so start the line without waiting for the last pixels
      const near =
        Math.abs(pos.current.s - target.s) < 0.08 &&
        Math.abs(pos.current.x - target.x) < 4 &&
        Math.abs(pos.current.y - target.y) < 4;
      if (near) setArrived(active);
      frame = requestAnimationFrame(tick);
    };

    if (reduce) {
      finish();
    } else {
      el.style.willChange = "transform";
      frame = requestAnimationFrame(tick);
    }

    return () => cancelAnimationFrame(frame);
  }, [active]);

  return { ref, arrived };
}

export function BikeDiagram({ bikeSlug }: { bikeSlug?: string }) {
  const [active, setActive] = useState<string | null>(null);
  const { ref: zoomRef, arrived } = useSmoothZoom(active);
  const frameRef = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const touch = useRef({ isTouch: false, wasActive: false });

  const rows = HOTSPOTS.map((h, i) => ({
    ...h,
    n: i + 1,
    cat: categories.find((c) => c.slug === h.slug),
  }));

  const show = useCallback((slug: string) => {
    clearTimeout(timer.current);
    setActive(slug);
  }, []);

  const hide = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setActive(null), LEAVE_DELAY);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

  // Touch screens: tapping anywhere outside the photo zooms back out
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (e.pointerType === "touch" && !frameRef.current?.contains(e.target as Node)) hide();
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [hide]);

  // Mouse and keyboard handlers shared by the hotspots and the list
  const hoverProps = (slug: string) => ({
    onPointerEnter: (e: RPointerEvent) => {
      if (e.pointerType !== "touch") show(slug);
    },
    onPointerLeave: (e: RPointerEvent) => {
      if (e.pointerType !== "touch") hide();
    },
    onFocus: () => show(slug),
    onBlur: hide,
  });

  const onProbe = (e: RMouseEvent<HTMLDivElement>) => {
    if (!HOTSPOT_DEBUG || active) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = (((e.clientX - r.left) / r.width) * 100).toFixed(1);
    const y = (((e.clientY - r.top) / r.height) * 100).toFixed(1);
    console.log(`{ x: ${x}, y: ${y} }`);
  };

  return (
    <div className="grid gap-3 lg:grid-cols-[1.6fr_1fr]">
      <div className="card p-3 md:p-5">
        <div
          ref={frameRef}
          onClick={onProbe}
          className="relative isolate mx-auto aspect-video w-full max-w-3xl overflow-hidden rounded-control"
        >
          {/* Only this layer zooms */}
          <div ref={zoomRef} className="absolute inset-0 origin-top-left">
            <Image
              src={EXPLORE_IMG}
              alt="Royal Enfield motorcycle"
              width={1600}
              height={900}
              unoptimized
              priority
              draggable={false}
              className="h-full w-full select-none object-contain"
            />
          </div>

          {/* Leader lines: drawn only after the zoom lands. They sit above the photo and do not zoom. */}
          <svg
            viewBox="0 0 1600 900"
            aria-hidden
            className="pointer-events-none absolute inset-0 h-full w-full text-heritage"
          >
            {rows.map((h) => {
              const on = active === h.slug && arrived === h.slug;
              const c = calloutFor(h);
              const draw = {
                d: c.d,
                pathLength: 1,
                fill: "none",
                strokeLinecap: "round" as const,
                strokeLinejoin: "round" as const,
                className: "motion-reduce:!transition-none",
                style: {
                  strokeDasharray: 1,
                  strokeDashoffset: on ? 0 : 1,
                  transition: on
                    ? "stroke-dashoffset 500ms cubic-bezier(0.65, 0, 0.35, 1)"
                    : "stroke-dashoffset 0ms linear 180ms",
                },
              };
              return (
                <g
                  key={h.slug}
                  className="motion-reduce:!transition-none"
                  style={{ opacity: on ? 1 : 0, transition: `opacity ${on ? 120 : 180}ms ease` }}
                >
                  {/* White edge first, so the line stays visible on dark parts */}
                  <path {...draw} stroke="white" strokeWidth={LINE_WIDTH + 7} />
                  <path {...draw} stroke="currentColor" strokeWidth={LINE_WIDTH} />
                  {/* Marks the exact part the line comes from */}
                  <circle cx={c.x * 16} cy={c.y * 9} r={30} fill="none" stroke="white" strokeWidth={10} />
                  <circle cx={c.x * 16} cy={c.y * 9} r={30} fill="none" stroke="currentColor" strokeWidth={5} />
                  <circle cx={c.x * 16} cy={c.y * 9} r={12} fill="currentColor" stroke="white" strokeWidth={5} />
                </g>
              );
            })}
          </svg>

          {/* Name boxes: appear when the line reaches them */}
          {rows.map((h) => {
            if (!h.cat) return null;
            const on = active === h.slug && arrived === h.slug;
            const c = calloutFor(h);
            return (
              <span
                key={h.slug}
                aria-hidden
                className="pointer-events-none absolute whitespace-nowrap rounded bg-white px-2 py-1 text-[10.5px] font-medium text-ink shadow-md motion-reduce:!transition-none sm:text-[13px]"
                style={{
                  left: `${c.ax}%`,
                  top: `${c.ey}%`,
                  transform: `translate(${h.left ? "-100%" : "0"}, -50%) translateX(${on ? 0 : c.dir * -6}px)`,
                  opacity: on ? 1 : 0,
                  transition: on
                    ? "opacity 260ms ease-out 380ms, transform 360ms cubic-bezier(0.22, 1, 0.36, 1) 380ms"
                    : "opacity 160ms ease-in, transform 160ms ease-in",
                }}
              >
                {h.cat.name}
              </span>
            );
          })}

          {/* Invisible hit areas. They stay still while the photo zooms, so hover never flickers. */}
          {rows.map((h) => (
            <Link
              key={h.slug}
              href={withBike(`/categories/${h.slug}`, bikeSlug)}
              aria-label={h.cat ? `${h.cat.name}, ${h.cat.parts} parts` : h.slug}
              {...hoverProps(h.slug)}
              onPointerDown={(e) => {
                touch.current = { isTouch: e.pointerType === "touch", wasActive: active === h.slug };
              }}
              onClick={(e) => {
                // On touch: first tap zooms, second tap opens the category
                if (touch.current.isTouch && !touch.current.wasActive) {
                  e.preventDefault();
                  show(h.slug);
                }
              }}
              className="absolute z-10 h-[16%] min-h-10 w-[9%] min-w-10 -translate-x-1/2 -translate-y-1/2 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-heritage"
              style={{ left: `${h.x}%`, top: `${h.y}%` }}
            />
          ))}
        </div>
      </div>

      <ul className="grid gap-2 self-start sm:grid-cols-2 lg:grid-cols-1">
        {rows.map((h) => {
          if (!h.cat) return null;
          const Icon = CAT_ICON[h.slug] ?? Wrench;
          return (
            <li key={h.slug}>
              <Link
                href={withBike(`/categories/${h.slug}`, bikeSlug)}
                {...hoverProps(h.slug)}
                className={`card card-hover flex items-center gap-3 p-2.5 transition-shadow ${active === h.slug ? "ring-2 ring-heritage" : ""}`}
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-heritage text-[13px] font-semibold text-white">
                  {h.n}
                </span>
                <Icon className="size-4 shrink-0 text-mute" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14.5px] font-medium">{h.cat.name}</span>
                  <span className="text-[12px] text-mute">{h.cat.parts} parts</span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-mute" />
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function Categories() {
  const { myBike } = useMyBike();
  const [view, setView] = useState<"tiles" | "diagram">("tiles");
  const ranked = useMemo(
    () => [...categories].sort((a, b) => Number(b.parts) - Number(a.parts)).slice(0, 6),
    [],
  );

  return (
    <section className="relative isolate overflow-hidden">
      <SectionGlow side="left" />
      <div className="shell section !pt-0 lg:!pt-2">
        <Head
          title="Shop by Category"
          sub="Browse genuine Royal Enfield parts by system, function & fitment"
          href="/categories"
          cta={`All Categories (${categories.length})`}
          art={
            <HeadArt>
              <EngineStrip className="h-full w-full" />
            </HeadArt>
          }
        />

        {/* Desktop only: the "Explore on the bike" switch is hidden below lg */}
        <div className="hidden lg:block">
          <Pills
            label="Category view"
            value={view}
            onChange={setView}
            items={[
              { id: "tiles", label: "Browse tiles" },
              { id: "diagram", label: "Explore on the bike" },
            ]}
          />
        </div>

        {/* Tiles: always on mobile/tablet; on desktop only while "Browse tiles" is selected */}
        <ul
          role={view === "tiles" ? "tabpanel" : undefined}
          className={`grid grid-cols-2 gap-2.5 md:grid-cols-6 md:gap-3 lg:grid-cols-12 ${
            view === "diagram" ? "lg:hidden" : ""
          }`}
        >
          {ranked.map((c, i) => (
            <li key={c.slug} className={BENTO_SPANS[i] ?? "col-span-1 md:col-span-2 lg:col-span-4"}>
              {i === 0 ? (
                <CatFeature c={c} bikeSlug={myBike?.slug} />
              ) : (
                <CatTile c={c} bikeSlug={myBike?.slug} mobile={MOBILE_TILE[i]} />
              )}
            </li>
          ))}
        </ul>

        {/* Bike diagram: rendered only on desktop */}
        {view === "diagram" && (
          <div role="tabpanel" className="hidden lg:block">
            <BikeDiagram bikeSlug={myBike?.slug} />
          </div>
        )}

        {/* Popular searches */}
        <div className="mt-5">
          <p className="mb-2 text-[13px] font-medium text-ink/80">Popular searches</p>
          <ul className="no-scrollbar -mx-3.5 flex gap-2 overflow-x-auto px-3.5 md:mx-0 md:flex-wrap md:overflow-visible md:px-0">
            {POPULAR_SEARCHES.map((q) => (
              <li key={q} className="shrink-0">
                <Link
                  href={`/parts?q=${encodeURIComponent(q)}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-ink/15 bg-white px-3 py-1.5 text-[13px] text-ink/85 hover:border-ink/40"
                >
                  <Search className="size-3.5 text-mute" />
                  {q}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

/* ================================================================== */
/*  4. Featured parts: tabbed shelves + fitment badge                  */
/* ================================================================== */

type ShelfId = "mine" | "best" | "under500" | "service" | "new";
const SERVICE_RX = /filter|spark|oil|chain|sprocket|brake (pad|shoe|fluid)|clutch|gasket|tappet/i;
const idNum = (p: Part) => Number(String(p.id).replace(/\D/g, "")) || 0;

function PartCard({ p, bikeName, bikeSlug }: { p: Part; bikeName?: string; bikeSlug?: string }) {
  const { add, isInCart } = useCart();
  const mounted = useMounted();
  // Cart state is client-only; ignore it until after hydration to avoid a mismatch.
  const inCart = mounted && isInCart(p.id);
  const fit = mounted ? fitsBike(p, bikeSlug) : null;

  return (
    <div className="card card-hover group relative flex h-full flex-col p-2.5 lg:p-3">
      {/* Part number first, so mechanics can scan it */}
      <div className="flex items-center justify-between gap-2">
        <span className="min-w-0 truncate rounded bg-well px-1.5 py-0.5 font-mono text-[12px] font-semibold tracking-tight text-ink">
          #{p.oem}
        </span>
        <span className="relative z-10">
          <WishlistButton productId={p.id} size="sm" />
        </span>
      </div>

      <div className="mt-2 block overflow-hidden rounded-control bg-white">
        {p.img ? (
          <Photo src={p.img} alt={p.name} className="aspect-square rounded-control lg:aspect-[5/4]" fit="contain" />
        ) : (
          <div className="aspect-square lg:aspect-[5/4]">
            <PartOemBadge oem={p.oem} name={p.name} />
          </div>
        )}
      </div>

      <h3 className="mt-2 line-clamp-2 text-[14.5px] font-medium leading-5 md:text-[13.5px] lg:text-[14.5px]">
        {p.name}
      </h3>
      <p className="mt-1 truncate text-[12.5px] text-heritage md:text-[12px]">
        {p.fits ? p.fits.replace(/\s*\([^)]*\)/g, "") : "Royal Enfield Genuine"}
      </p>

      {bikeName && fit !== null && (
        <p
          className={`mt-1.5 inline-flex w-fit max-w-full items-center gap-1 truncate rounded-full px-2 py-0.5 text-[11.5px] font-medium ${
            fit ? "bg-stock/10 text-stock" : "bg-well text-mute"
          }`}
        >
          {fit ? <Check className="size-3 shrink-0" /> : null}
          <span className="truncate">{fit ? `Fits your ${bikeName}` : `Check fitment for ${bikeName}`}</span>
        </p>
      )}

      <div className="mt-auto flex items-end justify-between pt-3">
        <p>
          <span className="block font-price text-[20px] font-bold leading-6 tracking-tight">{inr(p.price)}</span>
          <span className="text-[10px] text-mute">Incl. GST</span>
        </p>
        <button
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            add({ id: p.id, name: p.name, price: p.price, img: p.img, oem: p.oem, subtext: p.fits });
          }}
          className={`btn-add relative z-10 cursor-pointer transition-colors ${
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
              <Plus className="size-3.5 md:hidden lg:hidden" />
              <ShoppingBag className="hidden size-3.5 md:block lg:block" />
              <span>Add</span>
            </>
          )}
        </button>
      </div>
      {/* Stretched link to make whole card clickable */}
      <Link href={`/parts/${p.id}`} className="absolute inset-0 z-0" aria-label={p.name} />
    </div>
  );
}

export function PopularParts({ initialParts }: { initialParts?: Part[] }) {
  const pool = usePartsPool(initialParts);
  const { bike, myBike } = useMyBike();
  const [picked, setPicked] = useState<ShelfId | null>(null);

  const shelves = useMemo(() => {
    const best = (initialParts?.length ? initialParts : pool).slice(0, 8);
    const mine = myBike ? pool.filter((p) => fitsBike(p, myBike.slug)).slice(0, 8) : [];
    return [
      { id: "mine" as ShelfId, label: bike ? `For my ${bike.name}` : "For my bike", parts: mine },
      { id: "best" as ShelfId, label: "Best sellers", parts: best },
      { id: "under500" as ShelfId, label: "Under ₹500", parts: pool.filter((p) => p.price <= 500).slice(0, 8) },
      { id: "service" as ShelfId, label: "Service essentials", parts: pool.filter((p) => SERVICE_RX.test(p.name)).slice(0, 8) },
      { id: "new" as ShelfId, label: "New arrivals", parts: [...pool].sort((a, b) => idNum(b) - idNum(a)).slice(0, 8) },
    ].filter((s) => s.id === "best" || s.parts.length > 0);
  }, [pool, initialParts, myBike, bike]);

  const hasMine = shelves.some((s) => s.id === "mine");
  const active: ShelfId =
    picked && shelves.some((s) => s.id === picked) ? picked : hasMine ? "mine" : "best";
  const current = shelves.find((s) => s.id === active) ?? shelves[0];

  return (
    <section className="relative isolate overflow-hidden">
      <SectionGlow side="right" />
      <div className="shell section !pt-0 lg:!pt-2">
        <Head
          title={hasMine && active === "mine" && bike ? `Parts for your ${bike.name}` : "Featured Parts"}
          sub="Frequently ordered components available for immediate dispatch"
          href="/parts"
          cta="View all parts"
          art={
            <HeadArt>
              <DrivetrainStrip className="h-full w-full" />
            </HeadArt>
          }
        />
        <Pills
          label="Part shelves"
          value={active}
          onChange={setPicked}
          items={shelves.map((s) => ({ id: s.id, label: s.label }))}
        />
        <ul role="tabpanel" className="grid grid-cols-2 gap-2.5 md:grid-cols-3 lg:grid-cols-4 lg:gap-2">
          {(current?.parts ?? []).map((p) => (
            <li key={p.id}>
              <PartCard p={p} bikeName={bike?.name} bikeSlug={myBike?.slug} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ================================================================== */
/*  6. Part number search + WhatsApp identify-a-part                   */
/* ================================================================== */

export function PartFinderBand() {
  const router = useRouter();
  const { bike, myBike } = useMyBike();
  const [q, setQ] = useState("");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const v = q.trim().replace(/^#/, "");
    if (!v) return;
    router.push(`/parts?q=${encodeURIComponent(v)}`);
  };

  const msg = `Hi RoyalSpares, I need help identifying a part.${
    bike ? ` Bike: ${bike.name}${myBike?.year ? ` ${myBike.year}` : ""}.` : ""
  } I will send a photo of the old part.`;

  return (
    <section className="relative isolate">
      <div className="shell section !pt-0 lg:!pt-2">
        <div className="grid gap-3 md:grid-cols-2">
          <form onSubmit={submit} className="card flex flex-col p-4 md:p-5">
            <div className="flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-full bg-heritage/10 text-heritage">
                <Search className="size-5" />
              </span>
              <div>
                <h2 className="text-[18px] font-semibold leading-6">Have a part number?</h2>
                <p className="text-[13px] text-mute">Paste the OEM number from your old part or invoice.</p>
              </div>
            </div>
            <div className="mt-4 flex gap-2">
              <label className="min-w-0 flex-1">
                <span className="sr-only">OEM part number</span>
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="For example 591980 or 570807/H"
                  inputMode="text"
                  autoComplete="off"
                  className="h-11 w-full rounded-control border border-ink/15 bg-white px-3 font-mono text-[14px] text-ink placeholder:font-sans placeholder:text-mute focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-heritage"
                />
              </label>
              <button
                type="submit"
                className="h-11 shrink-0 rounded-control bg-ink px-5 text-[14px] font-medium text-white"
              >
                Find part
              </button>
            </div>
            <p className="mt-2 text-[12px] text-mute">Revision letters such as /A or /C are fine to include.</p>
          </form>

          <div className="flex flex-col rounded-control bg-ink p-4 text-white md:p-5">
            <div className="flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-full bg-white/10">
                <Camera className="size-5" />
              </span>
              <div>
                <h2 className="text-[18px] font-semibold leading-6">Not sure which part you need?</h2>
                <p className="text-[13px] text-white/75">Send a photo of the old part. We will match it for you.</p>
              </div>
            </div>
            <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
              <a
                href={wa(msg)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-11 items-center gap-2 rounded-control bg-white px-5 text-[14px] font-medium text-ink"
              >
                <MessageCircle className="size-4" />
                Send a photo on WhatsApp
              </a>
              <a href="tel:+919940043885" className="px-2 text-[13.5px] text-white/80 underline-offset-4 hover:underline">
                or call 99400 43885
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ================================================================== */
/*  7. Know your motorcycle: one compact card, shoppable guides        */
/* ================================================================== */

const guideKit = (title: string): string | null => {
  if (/chain|sprocket/i.test(title)) return "chain";
  if (/10,?000|service|oil|valve|engine/i.test(title)) return "service-10k";
  return null;
};

function ShopStrip({ id }: { id: string }) {
  const { parts, total, ready, addAll, done } = useKit(id);
  if (!ready) return null;
  return (
    <div className="relative z-10 mt-2.5 flex items-center justify-between gap-2 rounded-control bg-well px-2.5 py-2">
      <span className="min-w-0 text-[12px] leading-4">
        <span className="block font-medium text-ink">Shop this service</span>
        <span className="text-mute">
          {parts.length} parts, {inr(total)}
        </span>
      </span>
      <button
        type="button"
        onClick={addAll}
        className={`btn-add shrink-0 ${done ? "border-stock bg-stock text-white hover:bg-stock/90" : ""}`}
      >
        {done ? <Check className="size-3.5" /> : <ShoppingBag className="size-3.5" />}
        <span>{done ? "Added" : "Add all"}</span>
      </button>
    </div>
  );
}

function GuideCard({ a }: { a: (typeof articles)[number] }) {
  const [kind, read] = String(a.kind)
    .split("·")
    .map((s) => s.trim());
  const kitId = guideKit(String(a.title));
  return (
    <li>
      <div className="card card-hover relative flex h-full flex-row overflow-hidden md:flex-col">
        <Photo src={a.img} alt="" className="aspect-square w-24 shrink-0 md:aspect-[16/8] md:w-full" />
        <div className="flex min-w-0 flex-1 flex-col p-3 lg:p-3.5">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11.5px]">
            <span className="font-medium text-heritage">{kind}</span>
            {read && (
              <span className="inline-flex items-center gap-1 text-mute">
                <Clock className="size-3" />
                {read}
              </span>
            )}
          </div>
          <h3 className="--font-fraunces mt-1 line-clamp-2 text-[16px] font-medium leading-[22px] tracking-[-0.01em] md:text-[17px]">
            {a.title}
          </h3>
          <p className="mt-1 hidden line-clamp-2 text-[13px] leading-5 text-mute md:block">{a.body}</p>
          {kitId && <ShopStrip id={kitId} />}
          <span className="mt-auto flex items-center justify-between pt-2.5 text-[13px] text-mute">
            {a.cta}
            <ArrowUpRight className="size-4 text-link" />
          </span>
        </div>
        <Link href="/guides" className="absolute inset-0 z-0" aria-label={String(a.title)} />
      </div>
    </li>
  );
}

export function KnowHow() {
  return (
    <section className="relative isolate overflow-hidden">
      <SectionGlow side="left" />
      <div className="shell section !pt-0 lg:!pt-2">
        <Head
          title="Know your motorcycle"
          sub="Technical procedures, service diagrams, and maintenance guidelines"
          href="/guides"
          cta="Explore all workshop manuals"
          art={
            <HeadArt>
              <GaugeStrip className="h-full w-full" />
            </HeadArt>
          }
        />
        <ul className="grid gap-2.5 md:grid-cols-3 md:gap-3">
          {articles.slice(0, 3).map((a) => (
            <GuideCard key={a.title} a={a} />
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ================================================================== */
/*  8. Trust numbers + depots map                                      */
/* ================================================================== */

const INDIA =
  "M118 12L142 6L160 24L186 38L196 62L222 74L252 90L276 104L264 122L246 118L250 138L232 148L214 142L196 150L186 172L168 196L160 226L150 262L140 292L128 318L118 326L108 300L96 262L78 232L52 210L38 190L56 178L44 160L50 140L68 128L74 106L96 92L100 62L112 40Z";

export function TrustAndDepots() {
  const totalParts = categories.reduce((s, c) => s + Number(c.parts || 0), 0);
  const stats = [
    { k: String(bikes.length), v: "Models covered" },
    { k: `${totalParts}+`, v: "Parts in these categories" },
    { k: String(DEPOTS.length), v: "Regional depots" },
    { k: "24", v: "Sub-categories" },
  ];
  const points = [
    { Icon: ShieldCheck, t: "100% genuine RE OEM parts" },
    { Icon: Truck, t: "Pan-India shipping from regional depots" },
    { Icon: Package, t: "GST invoice available" },
  ];

  return (
    <section className="relative isolate overflow-hidden">
      <div className="shell section !pt-0 lg:!pt-2">
        <Head title="Dispatched from depots across India" sub="Genuine parts, shipped direct to your door" />
        <div className="grid gap-3 lg:grid-cols-2">
          <div className="card p-4 md:p-5">
            <ul className="grid gap-3">
              {points.map(({ Icon, t }) => (
                <li key={t} className="flex items-center gap-3 text-[14.5px]">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-stock/10 text-stock">
                    <Icon className="size-[18px]" />
                  </span>
                  {t}
                </li>
              ))}
            </ul>
            <dl className="mt-5 grid grid-cols-2 gap-2.5">
              {stats.map((s) => (
                <div key={s.v} className="rounded-control bg-well p-3">
                  <dt className="sr-only">{s.v}</dt>
                  <dd className="font-price text-[24px] font-bold leading-7 tracking-tight">{s.k}</dd>
                  <dd className="text-[12.5px] text-mute">{s.v}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="card p-4 md:p-5">
            <div className="grid items-center gap-4 sm:grid-cols-[1fr_auto]">
              <svg viewBox="0 0 300 340" className="mx-auto h-64 w-full max-w-[18rem] sm:h-72" role="img" aria-label="Map of India with depots in Delhi, Mumbai, Bengaluru and Chennai">
                <path d={INDIA} className="fill-heritage/10 stroke-ink/40" strokeWidth="1.5" strokeLinejoin="round" />
                {DEPOTS.map((d) => {
                  const left = d.city === "Mumbai" || d.city === "Bengaluru";
                  return (
                    <g key={d.city}>
                      <circle cx={d.x} cy={d.y} r="9" className="fill-heritage/25" />
                      <circle cx={d.x} cy={d.y} r="4.5" className="fill-heritage" />
                      <text
                        x={d.x + (left ? -12 : 12)}
                        y={d.y + 4}
                        textAnchor={left ? "end" : "start"}
                        className="fill-ink text-[12px] font-medium"
                      >
                        {d.city}
                      </text>
                    </g>
                  );
                })}
              </svg>
              <ul className="grid gap-2 sm:min-w-44">
                {DEPOTS.map((d) => (
                  <li key={d.city} className="flex items-center justify-between gap-4 rounded-control bg-well px-3 py-2 text-[13.5px]">
                    <span className="font-medium">{d.city}</span>
                    <span className="text-mute">{d.eta || "Dispatch depot"}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ================================================================== */
/*  9. Social proof (renders only when you pass real reviews)          */
/* ================================================================== */

export type Review = {
  name: string;
  rating: number;
  text: string;
  city?: string;
  bike?: string;
  verified?: boolean;
  photo?: string;
};

export function SocialProof({ reviews = [] }: { reviews?: Review[] }) {
  if (!reviews.length) return null;
  return (
    <section className="relative isolate overflow-hidden">
      <div className="shell section !pt-0 lg:!pt-2">
        <Head title="Riders who ordered from us" sub="Reviews from verified purchases" />
        <ul className="no-scrollbar -mx-3.5 flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-3.5 md:mx-0 md:grid md:grid-cols-3 md:gap-3 md:overflow-visible md:px-0">
          {reviews.slice(0, 6).map((r, i) => (
            <li key={`${r.name}-${i}`} className="w-[82%] shrink-0 snap-start sm:w-[60%] md:w-auto">
              <figure className="card flex h-full flex-col p-4">
                <div className="flex items-center gap-0.5 text-heritage" aria-label={`${r.rating} out of 5`}>
                  {Array.from({ length: 5 }, (_, n) => (
                    <Star key={n} className={`size-4 ${n < r.rating ? "fill-current" : "opacity-30"}`} />
                  ))}
                </div>
                <blockquote className="mt-2 line-clamp-5 text-[14px] leading-6 text-ink/85">{r.text}</blockquote>
                {r.photo && <Photo src={r.photo} alt="" className="mt-3 aspect-[16/9] rounded-control" />}
                <figcaption className="mt-auto flex items-center justify-between gap-2 pt-3 text-[12.5px] text-mute">
                  <span className="min-w-0 truncate">
                    <span className="font-medium text-ink">{r.name}</span>
                    {r.city ? `, ${r.city}` : ""}
                    {r.bike ? `, ${r.bike}` : ""}
                  </span>
                  {r.verified && (
                    <span className="inline-flex shrink-0 items-center gap-1 text-stock">
                      <Check className="size-3.5" />
                      Verified
                    </span>
                  )}
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ================================================================== */
/*  Page composition (fitment-first order)                             */
/* ================================================================== */

export function HomeSections({ initialParts, reviews }: { initialParts?: Part[]; reviews?: Review[] }) {
  return (
    <>
      <MyBikeBar />
      <PopularParts initialParts={initialParts} />
      <ShopByBike />
      <Categories />
      <PartFinderBand />
      <KnowHow />
      <TrustAndDepots />
      <SocialProof reviews={reviews} />
    </>
  );
}