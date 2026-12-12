"use client";
import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { Plus, Check } from "lucide-react";
import { Part, inr } from "@/lib/data";
import { resolveProductImage } from "@/lib/product-images";
import { PartOemBadge } from "@/components/ui/part-oem-badge";

const BIKE_PATTERNS: { slug: string; label: string; pattern: RegExp }[] = [
  { slug: "classic-350", label: "Classic 350", pattern: /classic/i },
  { slug: "bullet-350", label: "Bullet 350", pattern: /bullet|standard\s*350|electra/i },
  { slug: "meteor-350", label: "Meteor 350", pattern: /meteor/i },
  { slug: "hunter-350", label: "Hunter 350", pattern: /hunter/i },
  { slug: "himalayan-450", label: "Himalayan 450", pattern: /himalayan|scram|guerrilla|sherpa/i },
  { slug: "interceptor-650", label: "Interceptor 650", pattern: /interceptor|650\s*twin/i },
  { slug: "continental-gt-650", label: "Continental GT 650", pattern: /continental|gt\s*650/i },
];

function detectPrimaryBike(part: Part): { slug: string; label: string } | null {
  const sources = [
    part.name,
    part.matchedBike?.name,
    part.fits,
    ...(part.compatibility || []).map((c) => c.model),
  ].filter(Boolean) as string[];

  for (const text of sources) {
    for (const rule of BIKE_PATTERNS) {
      if (rule.pattern.test(text)) {
        return { slug: rule.slug, label: rule.label };
      }
    }
  }
  return null;
}

function isGeneralProduct(p: Part): boolean {
  const fits = (p.fits || "").toLowerCase();
  const name = (p.name || "").toLowerCase();
  const desc = (p.description || "").toLowerCase();
  const sub = (p.sub || "").toLowerCase();
  const combined = `${fits} ${name} ${desc} ${sub}`;

  return (
    combined.includes("all royal enfield") ||
    combined.includes("all re models") ||
    combined.includes("all models") ||
    combined.includes("universal") ||
    combined.includes("multi-platform") ||
    combined.includes("all disc brake") ||
    combined.includes("twin-engine models") ||
    combined.includes("350cc, 450cc") ||
    combined.includes("350cc, 411cc") ||
    combined.includes("multipurpose grease") ||
    combined.includes("brake oil") ||
    combined.includes("wiring harness cable strap") ||
    combined.includes("cable strap") ||
    combined.includes("cable clip") ||
    combined.includes("chain lube") ||
    combined.includes("washer") ||
    combined.includes("cleaner") ||
    combined.includes("bike cover") ||
    combined.includes("consumable")
  );
}

export function FrequentlyBoughtTogether({ part }: { part: Part }) {
  const [bundleItems, setBundleItems] = useState<Part[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const detectedBike = useMemo(() => detectPrimaryBike(part), [part]);

  useEffect(() => {
    let cancelled = false;

    async function loadBundleItems() {
      setIsLoading(true);
      try {
        const endpoint = detectedBike
          ? `/api/parts?bike=${encodeURIComponent(detectedBike.slug)}&limit=100&format=part`
          : `/api/parts?limit=100&format=part`;

        const res = await fetch(endpoint);
        if (!res.ok) throw new Error(`API error: ${res.status}`);
        const json = await res.json();
        const candidates: Part[] = (json.data || [])
          .filter((p: Part) => p.id !== part.id)
          .map((p: Part) => ({ ...p, img: resolveProductImage(p.name, p.img) }));

        const general = candidates.filter(isGeneralProduct);
        const others = candidates.filter((p) => !general.some((g) => g.id === p.id));
        const picked = [
          ...general.filter((p) => !!p.img),
          ...others.filter((p) => !!p.img),
          ...general.filter((p) => !p.img),
          ...others.filter((p) => !p.img),
        ].slice(0, 2);

        if (!cancelled) {
          setBundleItems(picked);
        }
      } catch (err) {
        console.error("Failed to load frequently bought together products:", err);
        if (!cancelled) {
          setBundleItems([]);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    loadBundleItems();
    return () => {
      cancelled = true;
    };
  }, [part.id, detectedBike]);

  if (!isLoading && bundleItems.length === 0) {
    return null;
  }

  const mainImg = resolveProductImage(part.name, part.img);
  return (
    <section className="mt-8 rounded-panel border border-line bg-canvas p-4 md:p-6">
      {/* Header */}
      <div className="flex flex-col gap-2 border-b border-line pb-4 md:flex-row md:items-end md:justify-between">
        <div>
          <span className="mb-3 block h-px w-12 bg-heritage" aria-hidden />
          <h2
            className="text-[22px] font-medium --font-fraunces leading-tight tracking-[-0.02em] text-ink md:text-[26px]"
          >
            Frequently bought together
          </h2>
          <p className="mt-1.5 max-w-[62ch] text-[13.5px] leading-6 text-mute">
            {detectedBike
              ? `General maintenance items compatible with ${detectedBike.label}, often ordered alongside kit #${part.oem}.`
              : `General maintenance items commonly ordered alongside kit #${part.oem}.`}
          </p>
        </div>

        {detectedBike && (
          <div className="inline-flex items-center gap-1.5 self-start text-[12.5px] text-stock md:self-auto">
            <Check className="size-3.5" strokeWidth={1.75} />
            <span>Supports {detectedBike.label}</span>
          </div>
        )}
      </div>

      {/* Bundle row */}
      <div className="mt-5 flex flex-col items-center gap-3 lg:flex-row">
        {/* Main product */}
        <div className="card flex w-full flex-1 flex-col justify-between border-heritage/40 p-3 ring-1 ring-heritage/20">
          <div className="flex items-start gap-3">
            <div className="relative flex size-22 shrink-0 items-center justify-center overflow-hidden rounded-control border border-line/60 bg-white">
              {mainImg ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={mainImg} alt={part.name} className="h-full w-full scale-[1.12] object-contain" />
              ) : (
                <PartOemBadge oem={part.oem} size="sm" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <span className="text-[11.5px] font-semibold text-mute">#{part.oem}</span>
              <h4 className="mt-0.5 line-clamp-1 text-[14.5px] font-medium text-ink">{part.name}</h4>
              <p className="mt-1.5 font-price text-[16px] font-bold tracking-tight text-ink">{inr(part.price)}</p>
            </div>
          </div>
          <div className="mt-3 flex items-center gap-2 text-[12.5px] text-heritage">
            <Check className="size-4" strokeWidth={1.75} />
            <span>This item · included</span>
          </div>
        </div>

        {/* Bundle items with plus dividers */}
        {isLoading
          ? [1, 2].map((skeletonIdx) => (
              <div key={skeletonIdx} className="flex w-full flex-1 flex-col items-center gap-3 lg:flex-row">
                <span className="grid size-7 shrink-0 place-items-center rounded-full border border-line bg-well text-mute">
                  <Plus className="size-4" strokeWidth={1.5} />
                </span>
                <div className="card h-[126px] w-full flex-1 animate-pulse border-line bg-well/40 p-4" />
              </div>
            ))
          : bundleItems.map((it) => {
              return (
                <div key={it.id} className="flex w-full flex-1 flex-col items-center gap-3 lg:flex-row">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full border border-line bg-well text-mute">
                    <Plus className="size-4" strokeWidth={1.5} />
                  </span>

                  <div className="card card-hover flex w-full flex-1 flex-col justify-between border-line bg-canvas p-3">
                    <div className="flex items-start gap-3">
                      <Link
                        href={`/parts/${it.id}`}
                        className="flex size-22 shrink-0 items-center justify-center overflow-hidden rounded-control border border-line/60 bg-white"
                      >
                        {it.img ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img src={it.img} alt={it.name} className="h-full w-full scale-[1.12] object-contain" />
                        ) : (
                          <PartOemBadge oem={it.oem} size="sm" />
                        )}
                      </Link>
                      <div className="min-w-0 flex-1">
                        <span className="text-[11.5px] font-semibold text-mute">#{it.oem}</span>
                        <Link
                          href={`/parts/${it.id}`}
                          className="mt-0.5 block line-clamp-1 text-[14.5px] font-medium text-ink transition-colors hover:text-mute"
                        >
                          {it.name}
                        </Link>
                        <p className="mt-1.5 font-price text-[16px] font-bold tracking-tight text-ink">{inr(it.price)}</p>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
      </div>
    </section>
  );
}