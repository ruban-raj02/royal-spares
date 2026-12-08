"use client";
import { useState, useEffect } from "react";
import { ChevronDown, Check } from "lucide-react";
import { BikeDetail } from "@/lib/data";
import { BikeModelSwitchModal } from "./bike-model-switch-modal";

const STORAGE_KEY = "royalspares_active_bike";
const DISPLAY_FONT = "font-[family-name:var(--font-fraunces)]";

function readSavedBike(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function saveActiveBike(slug: string) {
  try {
    localStorage.setItem(STORAGE_KEY, slug);
  } catch {
    return;
  }
  // "bike-change" is the real signal. The "storage" event is kept only because other
  // components may still listen for it; remove it once they use "bike-change".
  window.dispatchEvent(new Event("storage"));
  window.dispatchEvent(new CustomEvent("bike-change", { detail: slug }));
}

export function BikeHero({ bike }: { bike: BikeDetail }) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [savedSlug, setSavedSlug] = useState<string | null>(null);

  // Remember the bike on first visit only. Browsing another model never overwrites
  // the user's saved bike; they confirm that with "Set as my bike".
  useEffect(() => {
    if (!bike?.slug) return;
    const saved = readSavedBike();
    if (!saved) {
      saveActiveBike(bike.slug);
      setSavedSlug(bike.slug);
    } else {
      setSavedSlug(saved);
    }
  }, [bike?.slug]);

  const isBrowsingOtherBike = savedSlug !== null && savedSlug !== bike.slug;

  const setAsMyBike = () => {
    saveActiveBike(bike.slug);
    setSavedSlug(bike.slug);
  };

  return (
    <section className="mb-6 md:mb-8">
      {/* Bike switcher (all screen sizes) */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 pb-4">
        <button
          onClick={() => setIsModalOpen(true)}
          aria-haspopup="dialog"
          aria-label={`Your bike: ${bike.name}. Change bike`}
          className="flex min-h-11 min-w-0 max-w-full cursor-pointer items-center gap-2 rounded-control border border-line bg-canvas px-3.5 text-[13.5px] text-ink transition-colors hover:border-ink"
        >
          <span className="shrink-0 text-ink/70">Your bike:</span>
          <span className="truncate font-medium">{bike.name}</span>
          <span className="flex shrink-0 items-center gap-0.5 text-heritage">
            Change
            <ChevronDown className="size-4" strokeWidth={1.5} />
          </span>
        </button>

        {isBrowsingOtherBike && (
          <button
            onClick={setAsMyBike}
            className="flex min-h-11 cursor-pointer items-center gap-1.5 text-[13px] text-ink/70 underline decoration-heritage decoration-1 underline-offset-4 transition-colors hover:text-ink"
          >
            Set as my bike
          </button>
        )}
        {!isBrowsingOtherBike && savedSlug === bike.slug && (
          <span className="flex items-center gap-1 text-[12.5px] text-stock">
            <Check className="size-3.5" strokeWidth={1.75} />
            Saved as your bike
          </span>
        )}
      </div>

      {/* Page intro */}
      <div className="border-b border-line pb-6 md:pb-7">
        <span className="mb-4 block h-px w-12 bg-heritage" aria-hidden />
        <h1
          className={`${DISPLAY_FONT} max-w-[24ch] text-balance text-[28px] font-medium leading-[1.1] tracking-[-0.02em] text-ink md:max-w-3xl md:text-[38px]`}
        >
          {bike.title}
        </h1>
        <p className="mt-3 max-w-[62ch] text-[14.5px] leading-[1.7] text-ink/70 md:text-[15px]">
          {bike.subtitle}
        </p>
      </div>

      <BikeModelSwitchModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        currentSlug={bike.slug}
      />
    </section>
  );
}