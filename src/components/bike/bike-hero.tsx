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
      {/* Mobile Model Switcher Header */}
      <div className="md:hidden pb-3">
        <div className="flex items-center justify-between">
          <button
            onClick={() => setIsModalOpen(true)}
            className="flex items-center gap-1.5 text-[22px] font-bold text-ink cursor-pointer"
          >
            <span>{bike.name}</span>
            <ChevronDown className="size-5 text-mute" />
          </button>
          <span className="rounded-full bg-well border border-line px-2.5 py-0.5 text-[11px] font-medium text-mute">
            {bike.platformTag}
          </span>
        </div>
      </div>

      {/* 3. Hero Card Stage (Desktop & Tablet) */}
      <div className="relative mt-2 overflow-hidden rounded-panel border border-line bg-canvas p-4 md:p-5">
        {/* Background Watermark */}
        <div className="absolute right-6 bottom-3 font-mono text-[64px] md:text-[96px] font-black tracking-tighter text-black/[0.03] select-none pointer-events-none leading-none">
          {bike.watermark}
        </div>

        <div className="relative z-10 max-w-3xl space-y-2">
          <h1 className="text-[24px] md:text-[30px] font-bold tracking-tight text-ink leading-tight">
            {bike.title}
          </h1>

          <p className="text-[13px] md:text-[14px] leading-relaxed text-mute">
            {bike.subtitle}
          </p>
        </div>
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
