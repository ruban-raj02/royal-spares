"use client";
import { useState } from "react";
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

  const activeBike = bikes.find(
    (b) => b.slug === selectedBikeFilter || b.name === selectedBikeFilter
  );
  const activeSlug = activeBike?.slug ?? "all";
  const activeBikeName =
    selectedBikeFilter === "all"
      ? "All RE Models"
      : activeBike
      ? activeBike.name
      : selectedBikeFilter;

  return (
    <section className="mb-6 md:mb-8">
      {/* Page intro */}
      <div className="border-b border-line pb-6 md:pb-7">
        <span className="mb-4 block h-px w-12 bg-heritage" aria-hidden />
        <h1
          className="--font-fraunces max-w-[24ch] text-balance text-[28px] font-medium leading-[1.1] tracking-[-0.02em] text-ink md:max-w-3xl md:text-[38px]"
        >
          {category.title}
        </h1>
        <p className="mt-3 max-w-[62ch] text-[14.5px] leading-[1.7] text-ink/70 md:text-[15px]">
          {category.subtitle}
        </p>
      </div>

      {/* Category switcher (underline tabs) */}
      <div className="no-scrollbar overflow-x-auto overflow-y-hidden">
        <div className="flex w-full min-w-max gap-1 border-b border-line">
          {categories.map((c) => {
            const isCurrent = c.slug === category.slug;
            const IconComp = icons[c.icon as keyof typeof icons] || Disc3;
            return (
              <Link
                key={c.slug}
                href={`/categories/${c.slug}`}
                aria-current={isCurrent ? "page" : undefined}
                className={`-mb-px flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-3.5 py-2.5 text-[13.5px] transition-colors ${
                  isCurrent
                    ? "border-heritage font-medium text-ink"
                    : "border-transparent text-mute hover:text-ink"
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

      {/* Motorcycle compatibility filter */}
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5 text-[13.5px] text-mute">
          <Bike className="size-4 shrink-0 text-heritage" strokeWidth={1.5} />
          <span>
            Showing parts for{" "}
            <span className="--font-fraunces text-[17px] text-ink font-semibold">
              {activeBikeName}
            </span>
          </span>
        </div>

        <div className="self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setIsBikeModalOpen(true)}
            aria-haspopup="dialog"
            aria-label="Filter by motorcycle model"
            className="field flex h-9 cursor-pointer items-center gap-2 rounded-control bg-canvas pl-3 pr-2.5 text-[13px]"
          >
            <span className="truncate">{activeBikeName}</span>
            <ChevronDown className="size-3.5 shrink-0 text-mute" strokeWidth={1.5} />
          </button>
        </div>
      </div>

      <BikeFilterModal
        isOpen={isBikeModalOpen}
        onClose={() => setIsBikeModalOpen(false)}
        selected={activeSlug}
        onSelect={onSelectBikeFilter}
      />
    </section>
  );
}