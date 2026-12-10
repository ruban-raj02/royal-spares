"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ChevronDown,
  Disc3,
  Funnel,
  Cog,
  Cable,
  Zap,
  Shield,
  Bike,
} from "lucide-react";
import { CategoryDetail, categories, bikes } from "@/lib/data";
import { BikeFilterModal } from "@/components/bike-filter-modal";

const DISPLAY_FONT = "font-[family-name:var(--font-fraunces)]";

const icons = {
  disc: Disc3,
  filter: Funnel,
  cog: Cog,
  cable: Cable,
  zap: Zap,
  shield: Shield,
} as const;

export function CategoryHero({
  category,
  selectedBikeFilter,
  onSelectBikeFilter,
}: {
  category: CategoryDetail;
  selectedBikeFilter: string;
  onSelectBikeFilter: (bike: string) => void;
}) {
  const [isBikeModalOpen, setIsBikeModalOpen] = useState(false);
  const tabsRef = useRef<HTMLDivElement>(null);
  const currentTabRef = useRef<HTMLAnchorElement>(null);
  const [fadeRight, setFadeRight] = useState(false);

  const activeBike = bikes.find((b) => b.slug === selectedBikeFilter || b.name === selectedBikeFilter);
  const activeSlug = activeBike?.slug ?? "all";
  const activeBikeName =
    selectedBikeFilter === "all" ? "All RE Models" : activeBike ? activeBike.name : selectedBikeFilter;

  // Keep the current category tab visible and hint when more tabs are off-screen
  const updateFade = useCallback(() => {
    const el = tabsRef.current;
    if (!el) return;
    setFadeRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    currentTabRef.current?.scrollIntoView({ inline: "center", block: "nearest" });
    updateFade();
    window.addEventListener("resize", updateFade);
    return () => window.removeEventListener("resize", updateFade);
  }, [category.slug, updateFade]);

  return (
    <section className="mb-6 md:mb-8">
      {/* 1 + 2. Title and description */}
      <div>
        <span className="mb-4 block h-px w-12 bg-heritage" aria-hidden />
        <h1
          className={`${DISPLAY_FONT} max-w-[24ch] text-balance text-[28px] font-medium leading-[1.1] tracking-[-0.02em] text-ink md:max-w-3xl md:text-[38px]`}
        >
          {category.title}
        </h1>
        <p className="mt-3 max-w-[62ch] text-[14.5px] leading-[1.7] text-ink/70 md:text-[15px]">
          {category.subtitle}
        </p>
      </div>

      {/* 3. Motorcycle compatibility selector */}
      <div className="mt-5 flex flex-col gap-3 border-b border-line pb-5 sm:flex-row sm:items-center sm:justify-between md:mt-6 md:pb-6">
        <div className="flex items-center gap-2.5 text-[13.5px] text-ink/70">
          <Bike className="size-4 shrink-0 text-heritage" strokeWidth={1.5} />
          <span>
            Showing parts for{" "}
            <span className={`${DISPLAY_FONT} text-[17px] font-semibold text-ink`}>{activeBikeName}</span>
          </span>
        </div>

        <button
          type="button"
          onClick={() => setIsBikeModalOpen(true)}
          aria-haspopup="dialog"
          aria-label={`Motorcycle: ${activeBikeName}. Change motorcycle`}
          className="flex min-h-11 max-w-full cursor-pointer items-center gap-2 self-start rounded-control border border-line bg-canvas px-3.5 text-[13.5px] text-ink transition-colors hover:border-ink sm:self-auto"
        >
          <span className="shrink-0 text-ink/70">Motorcycle:</span>
          <span className="truncate font-medium">{activeBikeName}</span>
          <span className="flex shrink-0 items-center gap-0.5 text-heritage">
            Change
            <ChevronDown className="size-4" strokeWidth={1.5} />
          </span>
        </button>
      </div>

      {/* 4. Category switcher (underline tabs) */}
      <nav aria-label="Categories" className="relative">
        <div ref={tabsRef} onScroll={updateFade} className="no-scrollbar overflow-x-auto overflow-y-hidden">
          <div className="flex w-full min-w-max gap-1 border-b border-line">
            {categories.map((c) => {
              const isCurrent = c.slug === category.slug;
              const IconComp = icons[c.icon as keyof typeof icons] || Disc3;
              return (
                <Link
                  key={c.slug}
                  ref={isCurrent ? currentTabRef : undefined}
                  href={`/categories/${c.slug}`}
                  aria-current={isCurrent ? "page" : undefined}
                  className={`-mb-px flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-3.5 py-2.5 text-[13.5px] transition-colors ${
                    isCurrent
                      ? "border-heritage font-medium text-ink"
                      : "border-transparent text-ink/70 hover:text-ink"
                  }`}
                >
                  <IconComp
                    className={`size-3.5 shrink-0 ${isCurrent ? "text-heritage" : ""}`}
                    strokeWidth={1.5}
                  />
                  <span>{c.name}</span>
                </Link>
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
      </nav>

      <BikeFilterModal
        isOpen={isBikeModalOpen}
        onClose={() => setIsBikeModalOpen(false)}
        selected={activeSlug}
        onSelect={onSelectBikeFilter}
      />
    </section>
  );
}