"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { bikes } from "@/lib/data";

const STORAGE_KEY = "royalspares_active_bike";
export const fraunces = { fontFamily: "var(--font-fraunces), Georgia, serif" } as const;
export const fadeLeft = "linear-gradient(to left, black 60%, transparent 100%)";

// Bikes whose image files are already cropped tight keep scale 1 and no shift.
const TIGHT = new Set(["classic-350", "interceptor-650", "continental-gt-650", "himalayan-450", ]);
const DEFAULT_SCALE = 1.4;
// Pushes padded images toward the right edge (percent of the image box width).
const DEFAULT_SHIFT = 6;

// Per-slug tuning if one bike still looks off
const SCALE_OVERRIDE: Record<string, number> = {
  // "hunter-350": 1.5,
  "interceptor-650": 1.40,
  "bullet-350": 1.90,
  "hunter-350": 1.80,
  "himalayan-450": 1.80,
  "continental-gt-650": 1.80,
  "classic-350": 1.40,
};
const SHIFT_OVERRIDE: Record<string, number> = {
  // "hunter-350": 10,
  "interceptor-650": -5,
  "himalayan-450": 10,
  "continental-gt-650": 7,
};

export const scaleFor = (slug: string) =>
  SCALE_OVERRIDE[slug] ?? (TIGHT.has(slug) ? 1 : DEFAULT_SCALE);
export const shiftFor = (slug: string) =>
  SHIFT_OVERRIDE[slug] ?? (TIGHT.has(slug) ? 0 : DEFAULT_SHIFT);

export function BikeModelSwitchModal({
  isOpen,
  onClose,
  currentSlug,
}: {
  isOpen: boolean;
  onClose: () => void;
  currentSlug?: string;
}) {
  const pathname = usePathname();
  const [activeSlug, setActiveSlug] = useState<string>(currentSlug || "classic-350");

  useEffect(() => {
    const match = pathname?.match(/\/bikes\/([^/?#]+)/);
    if (match?.[1]) {
      setActiveSlug(match[1]);
      try {
        localStorage.setItem(STORAGE_KEY, match[1]);
      } catch {}
      return;
    }
    if (currentSlug) {
      setActiveSlug(currentSlug);
      return;
    }
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) setActiveSlug(saved);
    } catch {}
  }, [isOpen, pathname, currentSlug]);

  // Escape to close + lock page scroll while open
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSelectBike = (slug: string) => {
    setActiveSlug(slug);
    try {
      localStorage.setItem(STORAGE_KEY, slug);
      window.dispatchEvent(new Event("storage"));
      window.dispatchEvent(new CustomEvent("bike-change", { detail: slug }));
    } catch {}
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bike-modal-title"
    >
      <div className="absolute inset-0 bg-ink/45 backdrop-blur-[2px]" onClick={onClose} />

      {/* Bottom sheet on mobile, centred dialog from sm up */}
      <div className="relative flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-t-panel border border-line bg-canvas sm:max-h-[80dvh] sm:max-w-lg sm:rounded-panel">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-5 pb-4 pt-5 sm:px-6 sm:pt-6">
          <div className="min-w-0">
            <span className="mb-3 block h-px w-10 bg-heritage" aria-hidden />
            <h3
              id="bike-modal-title"
              style={fraunces}
              className="text-[22px] font-medium leading-tight tracking-[-0.01em] text-ink"
            >
              Choose your motorcycle
            </h3>
            <p className="mt-1.5 text-[13px] leading-5 text-mute">
              Parts and schematics are filtered to the model you select.
            </p>
          </div>
          <button
            onClick={onClose}
            className="-mr-2 -mt-1 grid size-9 shrink-0 place-items-center rounded-control text-mute transition-colors hover:bg-well hover:text-ink"
            aria-label="Close"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Models */}
        <ul className="overflow-y-auto border-t border-line">
          {bikes.map((b) => {
            const isSelected = activeSlug === b.slug;
            return (
              <li key={b.slug} className="border-b border-line last:border-b-0">
                <Link
                  href={`/bikes/${b.slug}`}
                  onClick={() => handleSelectBike(b.slug)}
                  aria-current={isSelected ? "true" : undefined}
                  className={`group relative flex h-[104px] items-center overflow-hidden px-5 transition-colors sm:h-[112px] sm:px-6 ${
                    isSelected ? "bg-heritage/[0.06]" : "hover:bg-well/60"
                  }`}
                >
                  {isSelected && (
                    <span className="absolute inset-y-0 left-0 w-[3px] bg-heritage" aria-hidden />
                  )}

                  {/* Fixed-size image box, flush to the far right of the row */}
                  <div
                    aria-hidden
                    className={`pointer-events-none absolute inset-y-2 right-0 w-[56%] transition-opacity duration-300 sm:w-[50%] ${
                      isSelected ? "opacity-100" : "opacity-70 group-hover:opacity-100"
                    }`}
                    style={{ WebkitMaskImage: fadeLeft, maskImage: fadeLeft }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={b.img}
                      alt=""
                      className="h-full w-full object-contain object-right"
                      style={{
                        transform: `translateX(${shiftFor(b.slug)}%) scale(${scaleFor(b.slug)})`,
                        transformOrigin: "right center",
                      }}
                    />
                  </div>

                  <div className="relative min-w-0">
                    <h4
                      style={fraunces}
                      className="truncate text-[18px] font-medium leading-6 tracking-[-0.01em] text-ink"
                    >
                      {b.name}
                    </h4>
                    <p className="mt-0.5 truncate text-[13px] text-ink/70">{b.sub}</p>
                    <p className="mt-1 text-[12px] text-mute">
                      {b.engine}
                      {/* {b.years ? <span className="text-mute/70"> · {b.years}</span> : null} */}
                    </p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}