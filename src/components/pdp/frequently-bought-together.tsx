"use client";
import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { Plus, Check, ShoppingBag } from "lucide-react";
import { Part, inr } from "@/lib/data";
import { useCart } from "@/components/cart";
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
  const { add, isInCart } = useCart();
  const [bundleItems, setBundleItems] = useState<Part[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedItems, setSelectedItems] = useState<{ [id: string]: boolean }>({
    [part.id]: true,
  });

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
        const candidates: Part[] = (json.data || []).filter((p: Part) => p.id !== part.id);

        const general = candidates.filter(isGeneralProduct);
        const others = candidates.filter((p) => !general.some((g) => g.id === p.id));
        const picked = [...general, ...others].slice(0, 2);

        if (!cancelled) {
          setBundleItems(picked);
          setSelectedItems({
            [part.id]: true,
            ...Object.fromEntries(picked.map((it) => [it.id, true])),
          });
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

  const toggleItem = (id: string) => {
    if (id === part.id) return; // cannot uncheck main item
    setSelectedItems((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  if (!isLoading && bundleItems.length === 0) {
    return null;
  }

  const activeItemsCount =
    (selectedItems[part.id] ? 1 : 0) +
    bundleItems.filter((it) => selectedItems[it.id]).length;

  const totalPrice =
    (selectedItems[part.id] ? part.price : 0) +
    bundleItems.reduce((sum, it) => sum + (selectedItems[it.id] ? it.price : 0), 0);

  const handleAddAll = () => {
    if (selectedItems[part.id]) {
      add({
        id: part.id,
        name: part.name,
        price: part.price,
        img: part.img,
        oem: part.oem,
        subtext: part.fits,
      });
    }

    bundleItems.forEach((it) => {
      if (selectedItems[it.id]) {
        add({
          id: it.id,
          name: it.name,
          price: it.price,
          img: it.img,
          oem: it.oem,
          subtext: it.fits,
        });
      }
    });
  };

  const allInCart =
    isInCart(part.id) &&
    bundleItems.length > 0 &&
    bundleItems.every((it) => isInCart(it.id));

  return (
    <section className="mt-8 rounded-panel border border-line bg-canvas p-4 md:p-8">
      {/* Header */}
      <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between border-b border-line pb-4">
        <div>
          <h2 className="text-[20px] md:text-[24px] font-bold tracking-tight text-ink">
            Frequently Bought Together with Kit #{part.oem}
          </h2>
          <p className="text-[13px] text-mute mt-1">
            {detectedBike
              ? `General maintenance items compatible with ${detectedBike.label} often ordered alongside this part.`
              : "General maintenance items commonly ordered alongside this component."}
          </p>
        </div>

        {detectedBike && (
          <div className="inline-flex items-center gap-1.5 text-[12px] font-medium text-stock self-start md:self-auto">
            <Check className="size-3.5" />
            <span>Supports {detectedBike.label}</span>
          </div>
        )}
      </div>

      {/* Interactive Bundle Cards Row */}
      <div className="mt-6 flex flex-col lg:flex-row items-center gap-4">
        {/* Main Product Card */}
        <div className="card flex-1 w-full p-4 border-heritage/40 bg-heritage/5 ring-1 ring-heritage/20 flex flex-col justify-between">
          <div className="flex items-start gap-3">
            <div className="relative size-20 rounded-lg bg-canvas border border-line overflow-hidden p-1 shrink-0 flex items-center justify-center">
              {part.img ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={part.img} alt={part.name} className="h-full w-full object-contain" />
              ) : (
                <PartOemBadge oem={part.oem} size="sm" />
              )}
              <span className="absolute top-1 left-1 bg-ink text-white text-[9px] px-1 rounded font-medium">
                Main
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <span className="part-ref text-[11px] inline-block">OEM #{part.oem}</span>
              <h4 className="text-[14px] font-semibold text-ink line-clamp-1 mt-0.5">
                {part.name}
              </h4>
              <p className="font-bold text-[15px] text-ink mt-1.5">{inr(part.price)}</p>
            </div>
          </div>
          <div className="mt-3 flex items-center gap-2 text-[12px] text-heritage font-medium">
            <Check className="size-4" />
            <span>Included in bundle</span>
          </div>
        </div>

        {/* Dynamic API Bundle Items with Plus dividers */}
        {isLoading
          ? [1, 2].map((skeletonIdx) => (
              <div key={skeletonIdx} className="flex flex-col lg:flex-row items-center gap-4 flex-1 w-full">
                <span className="grid size-7 place-items-center rounded-full bg-well text-mute border border-line shrink-0">
                  <Plus className="size-4" />
                </span>
                <div className="card flex-1 w-full p-4 border-line bg-well/40 h-[126px] animate-pulse" />
              </div>
            ))
          : bundleItems.map((it) => {
              const isChecked = !!selectedItems[it.id];
              return (
                <div key={it.id} className="flex flex-col lg:flex-row items-center gap-4 flex-1 w-full">
                  <span className="grid size-7 place-items-center rounded-full bg-well text-mute border border-line shrink-0">
                    <Plus className="size-4" />
                  </span>

                  <div
                    onClick={() => toggleItem(it.id)}
                    className={`card flex-1 w-full p-4 cursor-pointer transition-all flex flex-col justify-between ${
                      isChecked
                        ? "border-heritage/40 bg-canvas ring-1 ring-heritage/20"
                        : "border-line bg-well/40 opacity-70"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <Link
                        href={`/parts/${it.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="size-20 rounded-lg bg-canvas border border-line overflow-hidden p-1 shrink-0 flex items-center justify-center"
                      >
                        {it.img ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img src={it.img} alt={it.name} className="h-full w-full object-contain" />
                        ) : (
                          <PartOemBadge oem={it.oem} size="sm" />
                        )}
                      </Link>
                      <div className="min-w-0 flex-1">
                        <span className="part-ref text-[11px] inline-block">OEM #{it.oem}</span>
                        <Link
                          href={`/parts/${it.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="block text-[14px] font-semibold text-ink line-clamp-1 mt-0.5 hover:text-heritage transition-colors"
                        >
                          {it.name}
                        </Link>
                        <p className="font-bold text-[15px] text-ink mt-1.5">{inr(it.price)}</p>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center gap-2 text-[12px]">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => {}}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleItem(it.id);
                        }}
                        className="size-4 accent-heritage rounded cursor-pointer"
                      />
                      <span className={isChecked ? "font-medium text-ink" : "text-mute"}>
                        {isChecked ? "Selected" : "Add to bundle"}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
      </div>

      {/* Summary Box & Add All CTA */}
      <div className="mt-6 pt-5 border-t border-line flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          <p className="text-[13px] text-mute">
            Total for <span className="font-semibold text-ink">{activeItemsCount} selected {activeItemsCount === 1 ? "item" : "items"}</span>:
          </p>
          <div className="flex items-baseline gap-2 mt-0.5">
            <span className="text-[24px] font-bold text-ink">{inr(totalPrice)}</span>
          </div>
        </div>

        <button
          onClick={handleAddAll}
          disabled={isLoading || activeItemsCount === 0}
          className={`w-full sm:w-auto h-11 px-6 text-[14px] inline-flex items-center justify-center gap-2 rounded-control font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
            allInCart
              ? "bg-stock text-white hover:bg-stock/90"
              : "btn-primary"
          }`}
        >
          {allInCart ? (
            <>
              <Check className="size-4" />
              <span>Bundle in Bag · Add Again</span>
            </>
          ) : (
            <>
              <ShoppingBag className="size-4" />
              <span>Add All {activeItemsCount} Items to Bag</span>
            </>
          )}
        </button>
      </div>
    </section>
  );
}
