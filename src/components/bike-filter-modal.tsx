"use client";
import { useEffect } from "react";
import { X, Bike } from "lucide-react";
import { bikes } from "@/lib/data";
import {
  fraunces,
  fadeLeft,
  scaleFor,
  shiftFor,
} from "@/components/bike/bike-model-switch-modal";

export function BikeFilterModal({
  isOpen,
  onClose,
  selected, // "all" or a bike slug
  onSelect,
}: {
  isOpen: boolean;
  onClose: () => void;
  selected: string;
  onSelect: (slug: string) => void;
}) {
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

  const choose = (slug: string) => {
    onSelect(slug);
    onClose();
  };

  const rowBase =
    "group relative flex w-full cursor-pointer items-center overflow-hidden px-5 text-left transition-colors sm:px-6";

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bike-filter-title"
    >
      <div className="absolute inset-0 bg-ink/45 backdrop-blur-[2px]" onClick={onClose} />

      <div className="relative flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-t-panel border border-line bg-canvas sm:max-h-[80dvh] sm:max-w-lg sm:rounded-panel">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-5 pb-4 pt-5 sm:px-6 sm:pt-6">
          <div className="min-w-0">
            <span className="mb-3 block h-px w-10 bg-heritage" aria-hidden />
            <h3
              id="bike-filter-title"
              style={fraunces}
              className="text-[22px] font-medium leading-tight tracking-[-0.01em] text-ink"
            >
              Show parts for
            </h3>
            <p className="mt-1.5 text-[13px] leading-5 text-mute">
              Filter this category to a single model, or browse everything.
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

        <ul className="overflow-y-auto border-t border-line">
          {/* All models */}
          <li className="border-b border-line">
            <button
              type="button"
              onClick={() => choose("all")}
              aria-pressed={selected === "all"}
              className={`${rowBase} h-[72px] ${
                selected === "all" ? "bg-heritage/[0.06]" : "hover:bg-well/60"
              }`}
            >
              {selected === "all" && (
                <span className="absolute inset-y-0 left-0 w-[3px] bg-heritage" aria-hidden />
              )}
              <div className="flex items-center gap-3">
                <Bike className="size-5 shrink-0 text-heritage" strokeWidth={1.5} />
                <div className="min-w-0">
                  <h4
                    style={fraunces}
                    className="truncate text-[18px] font-medium leading-6 tracking-[-0.01em] text-ink"
                  >
                    All RE Models
                  </h4>
                  <p className="text-[12px] text-mute">Browse every genuine spare</p>
                </div>
              </div>
            </button>
          </li>

          {/* Individual models */}
          {bikes.map((b) => {
            const isSelected = selected === b.slug;
            return (
              <li key={b.slug} className="border-b border-line last:border-b-0">
                <button
                  type="button"
                  onClick={() => choose(b.slug)}
                  aria-pressed={isSelected}
                  className={`${rowBase} h-[104px] sm:h-[112px] ${
                    isSelected ? "bg-heritage/[0.06]" : "hover:bg-well/60"
                  }`}
                >
                  {isSelected && (
                    <span className="absolute inset-y-0 left-0 w-[3px] bg-heritage" aria-hidden />
                  )}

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
                    <p className="mt-1 text-[12px] text-mute">{b.engine}</p>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}