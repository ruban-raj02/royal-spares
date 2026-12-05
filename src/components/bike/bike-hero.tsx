"use client";
import { useState, useEffect } from "react";
import { ChevronDown } from "lucide-react";
import { BikeDetail } from "@/lib/data";
import { BikeModelSwitchModal } from "./bike-model-switch-modal";

export function BikeHero({ bike }: { bike: BikeDetail }) {
  const [isModalOpen, setIsModalOpen] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined" && bike?.slug) {
      localStorage.setItem("royalspares_active_bike", bike.slug);
      window.dispatchEvent(new Event("storage"));
      window.dispatchEvent(new CustomEvent("bike-change", { detail: bike.slug }));
    }
  }, [bike?.slug]);

  return (
    <section className="mb-6 md:mb-8">
      {/* Mobile model switcher */}
      <div className="pb-3 md:hidden">
        <div className="flex items-center justify-between gap-3">
          <button
            onClick={() => setIsModalOpen(true)}
            className="--font-fraunces flex min-w-0 cursor-pointer items-center gap-1.5 text-[24px] font-medium leading-tight tracking-[-0.02em] text-ink"
          >
            <span className="truncate">{bike.name}</span>
            <ChevronDown className="size-5 shrink-0 text-mute" strokeWidth={1.5} />
          </button>
          <span className="flex shrink-0 items-center gap-1.5 text-[12px] text-mute">
            {/* <span className="size-1 bg-heritage" aria-hidden /> */}
            {bike.platformTag}
          </span>
        </div>
      </div>

      {/* Page intro */}
      <div className="border-b border-line pb-6 md:pb-7">
        <span className="mb-4 block h-px w-12 bg-heritage" aria-hidden />
        <h1
          className="--font-fraunces max-w-[24ch] text-balance text-[28px] font-medium leading-[1.1] tracking-[-0.02em] text-ink md:max-w-3xl md:text-[38px]"
        >
          {bike.title}
        </h1>
        <p className="mt-3 max-w-[62ch] text-[14.5px] leading-[1.7] text-ink/70 md:text-[15px]">
          {bike.subtitle}
        </p>
      </div>

      {/* Model Switch Modal */}
      <BikeModelSwitchModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        currentSlug={bike.slug}
      />
    </section>
  );
}