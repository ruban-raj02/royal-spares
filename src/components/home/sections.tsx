"use client";
import { useState, useEffect, useId, type ReactNode } from "react";
import Link from "next/link";
import { ChevronRight, ArrowUpRight, Plus, ShoppingBag, Check } from "lucide-react";
import { articles, bikes, categories, inr, Part } from "@/lib/data";
import { useCart } from "@/components/cart";
import { Photo } from "./photo";
import { PartOemBadge } from "@/components/ui/part-oem-badge";
import { WishlistButton } from "@/components/wishlist";
import { EngineStrip, DrivetrainStrip, GaugeStrip, HeadArt, SectionGlow } from "./section-art";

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

/* ------------------------------------------------------------------ */

function Head({
  title,
  sub,
  href,
  cta,
  art,
}: {
  title: string;
  sub?: string;
  href: string;
  cta: string;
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
      <Link
        href={href}
        className="link-action mt-0.5 shrink-0 self-start text-[13.5px] font-medium md:mt-0 md:self-end lg:text-sm"
      >
        <span>{cta}</span>
        <ChevronRight className="size-3 md:size-3.5" />
      </Link>
    </div>
  );
}

export function ShopByBike() {
  return (
    <section className="relative isolate overflow-hidden">
      <SectionArt />
      <div className="shell section">
        <Head title="Shop by motorcycle" sub="Select your Royal Enfield model to view compatible parts" href="/bikes" cta="View all (6)" />
        {/* Mobile: horizontal snap-scroll row. Tablet & desktop: grid as before */}
        <ul className="no-scrollbar -mx-3.5 flex snap-x snap-mandatory scroll-pl-3.5 gap-2.5 overflow-x-auto px-3.5 pb-1 md:mx-0 md:grid md:grid-cols-3 md:snap-none md:overflow-visible md:px-0 md:pb-0 lg:grid-cols-6 lg:gap-3">
          {bikes.map((b) => (
            <li key={b.slug} className="w-[44%] shrink-0 snap-start sm:w-[30%] md:w-auto md:shrink">
              <Link
                href={`/bikes/${b.slug}`}
                className="group relative block aspect-[3/4] overflow-hidden rounded-control shadow-[0_30px_50px_-34px_rgba(0,0,0,0.5)]"
              >
                {/* Full-bleed image */}
                <Photo
                  src={b.img}
                  alt={b.name}
                  className="absolute inset-0 h-full w-full transition-transform duration-700 group-hover:scale-105"
                />

                {/* Bottom tint for readability */}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />

                {/* Bottom glass: blur fades in via mask, no edges */}
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 backdrop-blur-md backdrop-saturate-150"
                  style={{
                    WebkitMaskImage: "linear-gradient(to top, black 0%, black 40%, transparent 100%)",
                    maskImage: "linear-gradient(to top, black 0%, black 40%, transparent 100%)",
                  }}
                />

                {/* Top fade + glass for the engine label (md and up) */}
                <div className="pointer-events-none absolute inset-x-0 top-0 hidden h-1/4 bg-gradient-to-b from-black/45 to-transparent md:block" />
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-x-0 top-0 hidden h-1/4 backdrop-blur-sm md:block"
                  style={{
                    WebkitMaskImage: "linear-gradient(to bottom, black 0%, black 30%, transparent 100%)",
                    maskImage: "linear-gradient(to bottom, black 0%, black 30%, transparent 100%)",
                  }}
                />

                {/* Engine: plain text on the image */}
                <p className="absolute inset-x-0 top-0 hidden truncate px-3 pt-3 text-[11.5px] text-white/90 drop-shadow-sm md:block">
                  {b.engine}
                </p>

                {/* Text, directly on the image */}
                <div className="absolute inset-x-0 bottom-0 p-3 text-white lg:p-3.5">
                  <h3
                    className="--font-fraunces text-[17px] font-medium leading-5 drop-shadow-sm md:text-[16px] lg:text-[17px]"
                  >
                    {b.name}
                  </h3>
                  <p className="mt-0.5 text-[13px] text-white/85 drop-shadow-sm md:text-[12px]">{b.sub}</p>
                  <p className="mt-1.5 flex items-center justify-between text-[12px] text-white/80 md:text-[11px]">
                    <span>{b.years}</span>
                    <span className="hidden md:inline">{b.schematics} schematics</span>
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function Categories() {
  return (
    <section className="relative isolate overflow-hidden">
      <SectionGlow side="left" />
      <div className="shell section !pt-0 lg:!pt-2">
        <Head
          title="Find parts by category"
          sub="Browse replacement components by system and assembly group"
          href="/categories"
          cta="View all 24 sub-categories"
          art={
            <HeadArt>
              <EngineStrip className="h-full w-full" />
            </HeadArt>
          }
        />
        {/* Mobile: horizontal snap-scroll row of image cards. Tablet: 3-col grid. Desktop: 6-col grid, same size as ShopByBike */}
        <ul className="no-scrollbar -mx-3.5 flex snap-x snap-mandatory scroll-pl-3.5 gap-2.5 overflow-x-auto px-3.5 pb-1 md:mx-0 md:grid md:grid-cols-3 md:gap-3 md:snap-none md:overflow-visible md:px-0 md:pb-0 lg:grid-cols-6">
          {categories.map((c) => (
            <li key={c.slug} className="w-[72%] shrink-0 snap-start sm:w-[48%] md:w-auto md:shrink">
              <Link
                href={`/categories/${c.slug}`}
                className="group relative block aspect-[4/3] overflow-hidden rounded-control shadow-[0_30px_50px_-34px_rgba(0,0,0,0.5)] lg:aspect-[3/4]"
              >
                {/* Full-bleed image */}
                <Photo
                  src={c.img}
                  alt={c.name}
                  className="absolute inset-0 h-full w-full transition-transform duration-700 group-hover:scale-105"
                />

                {/* Tint gradient for readability */}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

                {/* Seamless glass: blur fades in via mask, no edges */}
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 backdrop-blur-md backdrop-saturate-150"
                  style={{
                    WebkitMaskImage: "linear-gradient(to top, black 0%, black 40%, transparent 100%)",
                    maskImage: "linear-gradient(to top, black 0%, black 40%, transparent 100%)",
                  }}
                />

                {/* Text, directly on the image */}
                <div className="absolute inset-x-0 bottom-0 p-4 text-white lg:p-3.5">
                  <div className="flex items-baseline justify-between gap-2 lg:flex-col lg:items-start lg:gap-0">
                    <h3 className="--font-fraunces text-[19px] font-medium tracking-[-0.01em] drop-shadow-sm lg:text-[17px] lg:leading-5">
                      {c.name}
                    </h3>
                    <span className="text-[11.5px] text-white/80 lg:mt-0.5">{c.parts} parts</span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-[13px] leading-[20px] text-white/85 drop-shadow-sm lg:text-[12px] lg:leading-4">
                    {c.blurb}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function PopularParts({ initialParts }: { initialParts?: Part[] }) {
  const { add, isInCart } = useCart();
  const [popularList, setPopularList] = useState<Part[]>(initialParts || []);

  // Cart state comes from client-only storage, so ignore it until after hydration.
  // The server render and the first client render both see "not in cart",
  // which removes the hydration mismatch.
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (initialParts && initialParts.length > 0) {
      setPopularList(initialParts);
      return;
    }
    // Fetch exactly 8 parts from API if not provided server-side
    fetch("/api/parts?limit=8&format=part")
      .then((res) => res.json())
      .then((json) => {
        if (json.data && json.data.length > 0) {
          setPopularList(json.data.slice(0, 8));
        }
      })
      .catch(() => {});
  }, [initialParts]);

  const activeParts = popularList.slice(0, 8);

  return (
    <section className="relative isolate overflow-hidden">
      <SectionGlow side="right" />
      <div className="shell section !pt-0 lg:!pt-2">
        <Head
          title="Popular spare parts"
          sub="Frequently ordered components available for immediate dispatch"
          href="/parts"
          cta="View all parts"
          art={
            <HeadArt>
              <DrivetrainStrip className="h-full w-full" />
            </HeadArt>
          }
        />
        <ul className="grid grid-cols-2 gap-2.5 md:grid-cols-3 lg:grid-cols-4 lg:gap-3">
          {activeParts.map((p) => {
            const inCart = mounted && isInCart(p.id);
            return (
              <li key={p.id}>
                <div className="card card-hover group relative flex h-full flex-col p-2.5 lg:p-3">
                  <div className="block overflow-hidden rounded-control bg-gradient-to-b from-canvas to-well/70 p-2">
                    {p.img ? (
                      <Photo
                        src={p.img}
                        alt={p.name}
                        className="aspect-square rounded-control lg:aspect-[4/3]"
                        fit="contain"
                      />
                    ) : (
                      <div className="aspect-square lg:aspect-[4/3]">
                        <PartOemBadge oem={p.oem} name={p.name} />
                      </div>
                    )}
                  </div>
                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-1.5 truncate text-[12px] text-mute">
                      #{p.oem}
                    </span>
                    <WishlistButton productId={p.id} size="sm" />
                  </div>
                  <h3 className="mt-1.5 line-clamp-2 text-[14.5px] font-medium leading-5 md:text-[13.5px] lg:text-[14.5px]">
                    {p.name}
                  </h3>
                  <p className="mt-1 truncate text-[12.5px] text-heritage md:text-[12px]">
                    {p.fits ? p.fits.replace(/\s*\([^)]*\)/g, "") : "Royal Enfield Genuine"}
                  </p>
                  <div className="mt-auto flex items-end justify-between pt-3">
                    <p>
                      <span className="block font-sans text-[20px] font-bold leading-6 tracking-tight">
                        {inr(p.price)}
                      </span>
                      <span className="text-[10px] text-mute">Incl. GST</span>
                    </p>
                    <button
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        add({
                          id: p.id,
                          name: p.name,
                          price: p.price,
                          img: p.img,
                          oem: p.oem,
                          subtext: p.fits,
                        });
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
              </li>
            );
          })}
        </ul>
      </div>
    </section>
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
        {/* Mobile: compact list */}
        <ul className="grid gap-2.5 md:hidden">
          {[
            { t: "Understanding Microfiche Schemes", s: "How to isolate the exact OEM part code before ordering.", i: "book" },
            { t: "J-Series 10,000 km Service Checklist", s: "Recommended valve tappet & oil filtration intervals.", i: "gauge" },
          ].map((a) => (
            <li key={a.t}>
              <Link href="/guides" className="card card-hover flex items-center gap-3 p-2.5">
                <span className="grid size-10 shrink-0 place-items-center rounded-control bg-well">
                  <ArrowUpRight className="size-4" />
                </span>
                <span className="min-w-0">
                  <span className="card-title block text-[15px] font-medium">{a.t}</span>
                  <span className="block text-[13px] text-mute">{a.s}</span>
                </span>
                <ChevronRight className="ml-auto size-4 shrink-0 text-mute" />
              </Link>
            </li>
          ))}
        </ul>
        {/* Tablet & desktop: photo cards */}
        <ul className="hidden gap-3 md:grid md:grid-cols-3">
          {articles.map((a) => (
            <li key={a.title}>
              <Link href="/guides" className="card card-hover flex h-full flex-col overflow-hidden">
                <Photo src={a.img} alt="" className="aspect-[16/9]" />
                <div className="flex flex-1 flex-col p-3.5 lg:p-4">
                  <p className="text-[11.5px] font-medium text-heritage">{a.kind}</p>
                  <h3 className="--font-fraunces mt-1.5 text-[19px] font-medium leading-6 tracking-[-0.01em]">
                    {a.title}
                  </h3>
                  <p className="mt-1.5 line-clamp-3 text-[13px] leading-5 text-mute">{a.body}</p>
                  <span className="mt-auto flex items-center justify-between pt-3 text-[13px] text-mute">
                    {a.cta}
                    <ArrowUpRight className="size-4 text-link" />
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}