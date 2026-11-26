"use client";
import { useState } from "react";
import Link from "next/link";
import {
  ChevronRight,
  ChevronDown,
  ShieldCheck,
  Disc3,
  Funnel,
  Cog,
  Cable,
  Zap,
  Shield,
  Bike,
  Activity,
  Check,
} from "lucide-react";
import { CategoryDetail, categories, bikes } from "@/lib/data";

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
  const activeBike = bikes.find(
    (b) => b.slug === selectedBikeFilter || b.name === selectedBikeFilter
  );
  const activeBikeName =
    selectedBikeFilter === "all"
      ? "All RE Models"
      : activeBike
      ? activeBike.name
      : selectedBikeFilter;

  return (
    <section className="mb-6 md:mb-8 space-y-4">
      {/* 1. Breadcrumbs (Desktop & Tablet) */}
      <nav aria-label="Breadcrumb" className="hidden md:block">
        <ol className="flex items-center gap-1.5 text-[12px] text-mute">
          <li>
            <Link href="/" className="hover:text-ink transition-colors">
              Catalogue
            </Link>
          </li>
          <li>/</li>
          <li>
            <span className="text-mute">Category Browse</span>
          </li>
          <li>/</li>
          <li className="font-semibold text-ink bg-well px-2 py-0.5 rounded border border-line">
            {category.name}
          </li>
        </ol>
      </nav>

      {/* 2. Hero Header Box */}
      <div className="rounded-panel border border-line bg-canvas p-4 md:p-7 shadow-sm relative overflow-hidden">
        {/* Background Subtle Gradient */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-heritage/5 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-start md:justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <h1 className="text-[24px] md:text-[32px] font-bold tracking-tight text-ink leading-tight">
              {category.title}
            </h1>

            <p className="text-[13px] md:text-[14px] leading-relaxed text-mute max-w-2xl">
              {category.subtitle}
            </p>
          </div>
        </div>

        {/* 4. Horizontal Category Switcher Buttons */}
        <div className="mt-5 pt-4 border-t border-line/70 no-scrollbar overflow-x-auto">
          <div className="flex gap-2 min-w-max">
            {categories.map((c) => {
              const isCurrent = c.slug === category.slug;
              const IconComp = icons[c.icon as keyof typeof icons] || Disc3;
              return (
                <Link
                  key={c.slug}
                  href={`/categories/${c.slug}`}
                  className={`flex items-center gap-2 rounded-control px-3.5 py-2 text-[12px] md:text-[13px] font-medium transition-all ${
                    isCurrent
                      ? "bg-heritage text-white shadow-sm ring-1 ring-heritage"
                      : "bg-canvas border border-line text-mute hover:border-ink hover:text-ink"
                  }`}
                >
                  <IconComp className="size-3.5 shrink-0" />
                  <span>{c.name}</span>
                  {isCurrent && <Check className="size-3.5 text-white" />}
                </Link>
              );
            })}
          </div>
        </div>

        {/* 5. Motorcycle Compatibility Filter Bar */}
        <div className="mt-4 rounded-control border border-line/80 bg-well/60 p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-[12px]">
          <div className="flex items-center gap-2.5">
            <div className="size-7 rounded-md bg-canvas border border-line grid place-items-center text-heritage shrink-0">
              <Bike className="size-4" />
            </div>
            <div>
              <span className="text-[11px] text-mute block font-medium">
                Compatibility Profile
              </span>
              <span className="font-medium text-ink">
                Showing parts for{" "}
                <b className="font-semibold text-heritage">{activeBikeName}</b>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            {/* Quick dropdown for filtering models */}
            <div className="relative">
              <select
                value={selectedBikeFilter}
                onChange={(e) => onSelectBikeFilter(e.target.value)}
                className="field h-8 appearance-none truncate pr-7 pl-2.5 text-[12px] rounded-md bg-canvas border border-line cursor-pointer"
              >
                <option value="all">All RE Models</option>
                {bikes.map((b) => (
                  <option key={b.slug} value={b.slug}>
                    {b.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2 top-1/2 size-3.5 -translate-y-1/2 text-mute" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
