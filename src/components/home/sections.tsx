"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { ChevronRight, ArrowUpRight, Funnel, Disc3, Cog, Cable, Zap, Shield, Plus, ShoppingBag, Check } from "lucide-react";
import { articles, bikes, categories, inr, Part } from "@/lib/data";
import { useCart } from "@/components/cart";
import { Photo } from "./photo";
import { PartOemBadge } from "@/components/ui/part-oem-badge";
import { WishlistButton } from "@/components/wishlist";

const icons = { filter: Funnel, disc: Disc3, cog: Cog, cable: Cable, zap: Zap, shield: Shield } as const;

function Head({
  title,
  sub,
  href,
  cta,
}: {
  title: string;
  sub?: string;
  href: string;
  cta: string;
}) {
  return (
    <div className="mb-5 md:mb-6 lg:mb-8 flex flex-col md:flex-row md:items-end md:justify-between gap-2 md:gap-4">
      <div className="min-w-0 flex-1">
        <h2 className="h-section !text-[22px] !leading-[28px] sm:!text-[23px] sm:!leading-[29px] md:!text-[28px] md:!leading-[36px]">
          {title}
        </h2>
        {sub && (
          <p className="mt-1 text-[14px] text-mute leading-5 min-h-[40px] md:min-h-0 line-clamp-2 md:line-clamp-none lg:text-[15px] lg:leading-6">
            {sub}
          </p>
        )}
      </div>
      <Link
        href={href}
        className="link-action shrink-0 text-[13.5px] lg:text-sm font-medium self-start md:self-end mt-0.5 md:mt-0"
      >
        <span>{cta}</span>
        <ChevronRight className="size-3 md:size-3.5" />
      </Link>
    </div>
  );
}

export function ShopByBike() {
  return (
    <section className="shell section">
      <Head title="Shop by motorcycle" sub="Select your Royal Enfield model to view compatible parts" href="/bikes" cta="View all (6)" />
      <ul className="grid grid-cols-2 gap-2.5 md:grid-cols-3 lg:grid-cols-6 lg:gap-3">
  {bikes.map((b) => (
    <li key={b.slug}>
      <Link
        href={`/bikes/${b.slug}`}
        className="group relative block aspect-[3/4] overflow-hidden rounded-control"
      >
        {/* Full-bleed image */}
        <Photo
          src={b.img}
          alt={b.name}
          className="absolute inset-0 h-full w-full transition-transform duration-500 group-hover:scale-105"
        />

        {/* Bottom tint for readability */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />

        {/* Bottom glass: blur fades in via mask, no edges */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 backdrop-blur-md backdrop-saturate-150"
          style={{
            WebkitMaskImage:
              "linear-gradient(to top, black 0%, black 40%, transparent 100%)",
            maskImage:
              "linear-gradient(to top, black 0%, black 40%, transparent 100%)",
          }}
        />

        {/* Top fade + glass for the engine label (md and up) */}
        <div className="pointer-events-none absolute inset-x-0 top-0 hidden h-1/4 bg-gradient-to-b from-black/45 to-transparent md:block" />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 hidden h-1/4 backdrop-blur-sm md:block"
          style={{
            WebkitMaskImage:
              "linear-gradient(to bottom, black 0%, black 30%, transparent 100%)",
            maskImage:
              "linear-gradient(to bottom, black 0%, black 30%, transparent 100%)",
          }}
        />

        {/* Engine: plain text on the image, no pill */}
        <p className="absolute inset-x-0 top-0 hidden truncate px-3 pt-3 text-[11px] font-medium uppercase tracking-[0.08em] text-white/90 drop-shadow-sm md:block">
          {b.engine}
        </p>

        {/* Text, directly on the image */}
        <div className="absolute inset-x-0 bottom-0 p-3 text-white lg:p-3.5">
          <h3 className="text-[15px] font-medium leading-5 drop-shadow-sm md:text-[14px] lg:text-[15px]">
            {b.name}
          </h3>
          <p className="text-[13px] text-white/85 drop-shadow-sm md:text-[12px]">
            {b.sub}
          </p>
          <p className="mt-1.5 flex items-center justify-between text-[12px] text-white/80 md:text-[11px]">
            <span>{b.years}</span>
            <span className="hidden md:inline">{b.schematics} schematics</span>
          </p>
        </div>
      </Link>
    </li>
  ))}
</ul>
    </section>
  );
}

export function Categories() {
  return (
    <section className="shell section !pt-0 lg:!pt-2">
      <Head title="Find parts by category" sub="Browse replacement components by system and assembly group" href="/categories" cta="View all 24 sub-categories" />
      {/* Mobile & tablet: compact tiles */}
      <ul className="grid grid-cols-2 gap-2.5 md:grid-cols-3 lg:hidden">
        {categories.map((c) => {
          const I = icons[c.icon as keyof typeof icons];
          return (
            <li key={c.slug} className="h-full">
              <Link href={`/categories/${c.slug}`} className="card card-hover flex h-full items-center gap-2.5 p-2.5 md:p-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-control bg-well"><I className="size-4" /></span>
                <span className="min-w-0 flex-1">
                  <span className="card-title block text-[14px] sm:text-[14.5px] font-medium leading-snug text-ink">{c.name}</span>
                  <span className="text-[12px] md:text-[11px] text-mute block mt-0.5">{c.parts} parts</span>
                  <span className="mt-1 hidden text-[12px] leading-4 text-mute md:line-clamp-2">{c.blurb}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      {/* Desktop: rich cards with photography */}
      <ul className="hidden gap-3 lg:grid lg:grid-cols-3">
  {categories.map((c) => (
    <li key={c.slug}>
      <Link
        href={`/categories/${c.slug}`}
        className="group relative block aspect-[4/3] overflow-hidden rounded-control"
      >
        {/* Full-bleed image */}
        <Photo
          src={c.img}
          alt={c.name}
          className="absolute inset-0 h-full w-full transition-transform duration-500 group-hover:scale-105"
        />

        {/* Tint gradient for readability */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

        {/* Seamless glass: blur fades in via mask, no edges */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 backdrop-blur-md backdrop-saturate-150"
          style={{
            WebkitMaskImage:
              "linear-gradient(to top, black 0%, black 40%, transparent 100%)",
            maskImage:
              "linear-gradient(to top, black 0%, black 40%, transparent 100%)",
          }}
        />

        {/* Text, directly on the image */}
        <div className="absolute inset-x-0 bottom-0 p-4 text-white">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-[16px] font-semibold tracking-tight drop-shadow-sm">
              {c.name}
            </h3>
            <span className="text-[11px] text-white/80">{c.parts} parts</span>
          </div>
          <p className="mt-1 line-clamp-2 text-[13px] leading-[20px] text-white/85 drop-shadow-sm">
            {c.blurb}
          </p>
        </div>
      </Link>
    </li>
  ))}
</ul>
    </section>
  );
}

export function PopularParts({ initialParts }: { initialParts?: Part[] }) {
  const { add, isInCart } = useCart();
  const [popularList, setPopularList] = useState<Part[]>(initialParts || []);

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
    <section className="shell section !pt-0 lg:!pt-2">
      <Head
        title="Popular spare parts"
        sub="Frequently ordered components available for immediate dispatch"
        href="/parts"
        cta="View all parts"
      />
      <ul className="grid grid-cols-2 gap-2.5 md:grid-cols-3 lg:grid-cols-4 lg:gap-3">
        {activeParts.map((p) => {
          const inCart = isInCart(p.id);
          return (
            <li key={p.id}>
              <div className="card card-hover flex h-full flex-col p-2.5 lg:p-3 group relative">
                <div className="block overflow-hidden rounded-control bg-well/40 p-2 border border-line/60">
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
                  <span className="part-ref truncate">#{p.oem}</span>
                  <WishlistButton productId={p.id} size="sm" />
                </div>
                <h3 className="mt-1.5 text-[14.5px] md:text-[13.5px] font-medium leading-5 lg:text-[14.5px] line-clamp-2">
                  {p.name}
                </h3>
                <p className="mt-1 text-[12.5px] md:text-[12px] text-mute truncate">
                  {p.fits ? p.fits.replace(/\s*\([^)]*\)/g, "") : "Royal Enfield Genuine"}
                </p>
                <div className="mt-auto flex items-end justify-between pt-3">
                  <p>
                    <span className="block text-lg font-semibold leading-6 tracking-tight">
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
                    className={`btn-add cursor-pointer relative z-10 transition-colors ${
                      inCart ? "bg-stock text-white border-stock hover:bg-stock/90" : ""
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
                <Link
                  href={`/parts/${p.id}`}
                  className="absolute inset-0 z-0"
                  aria-label={p.name}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function KnowHow() {
  return (
    <section className="shell section !pt-0 lg:!pt-2">
      <Head title="Know your motorcycle" sub="Technical procedures, service diagrams, and maintenance guidelines" href="/guides" cta="Explore all workshop manuals" />
      {/* Mobile: compact list */}
      <ul className="grid gap-2.5 md:hidden">
        {[{ t: "Understanding Microfiche Schemes", s: "How to isolate the exact OEM part code before ordering.", i: "book" }, { t: "J-Series 10,000 km Service Checklist", s: "Recommended valve tappet & oil filtration intervals.", i: "gauge" }].map((a) => (
          <li key={a.t}><Link href="/guides" className="card card-hover flex items-center gap-3 p-2.5">
            <span className="grid size-10 shrink-0 place-items-center rounded-control bg-well"><ArrowUpRight className="size-4" /></span>
            <span className="min-w-0"><span className="card-title block text-[15px] font-medium">{a.t}</span><span className="block text-[13px] text-mute">{a.s}</span></span>
            <ChevronRight className="ml-auto size-4 shrink-0 text-mute" />
          </Link></li>
        ))}
      </ul>
      {/* Tablet & desktop: photo cards */}
      <ul className="hidden gap-3 md:grid md:grid-cols-3">
        {articles.map((a) => (
          <li key={a.title}>
            <Link href="/guides" className="card card-hover flex h-full flex-col overflow-hidden">
              <Photo src={a.img} alt="" className="aspect-[16/9]" />
              <div className="flex flex-1 flex-col p-3.5 lg:p-4">
                <p className="text-[11px] font-medium text-heritage">{a.kind}</p>
                <h3 className="mt-1.5 text-[16px] font-semibold leading-6 tracking-tight">{a.title}</h3>
                <p className="mt-1.5 line-clamp-3 text-[13px] leading-5 text-mute">{a.body}</p>
                <span className="mt-auto flex items-center justify-between pt-3 text-[13px] text-mute">{a.cta}<ArrowUpRight className="size-4 text-link" /></span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
