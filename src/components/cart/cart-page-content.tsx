"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import {
  Trash2,
  Plus,
  Minus,
  Check,
  CheckCircle2,
  ShieldCheck,
  ArrowRight,
  RefreshCw,
  PhoneCall,
  Lock,
  Bike,
  Heart,
  MapPin,
  Truck,
} from "lucide-react";
import { useCart } from "@/components/cart";
import { inr, Part } from "@/lib/data";
import { BikeModelSwitchModal } from "@/components/bike/bike-model-switch-modal";
import { PartOemBadge } from "@/components/ui/part-oem-badge";
import { useWishlist } from "@/components/wishlist";
import {
  PinDeliveryInfo,
  checkDeliveryPincode,
  getSavedDeliveryPin,
} from "@/lib/pincode-client";

const BIKE_RULES = [
  { slug: "classic-350", name: "Classic 350", pattern: /classic/i },
  { slug: "bullet-350", name: "Bullet 350", pattern: /bullet|standard\s*350|electra/i },
  { slug: "meteor-350", name: "Meteor 350", pattern: /meteor/i },
  { slug: "hunter-350", name: "Hunter 350", pattern: /hunter/i },
  { slug: "himalayan-450", name: "Himalayan 450", pattern: /himalayan|scram|guerrilla|sherpa/i },
  { slug: "interceptor-650", name: "Interceptor 650", pattern: /interceptor|650\s*twin/i },
  { slug: "continental-gt-650", name: "Continental GT 650", pattern: /continental|gt\s*650/i },
];

function isUniversalOrGeneralPart(p: Part): boolean {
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
    combined.includes("all 350cc") ||
    combined.includes("multipurpose grease") ||
    combined.includes("brake oil dot 4") ||
    combined.includes("wiring harness cable strap") ||
    combined.includes("chain lube") ||
    combined.includes("maintenance consumable")
  );
}

export function CartPageContent() {
  const router = useRouter();
  const pathname = usePathname();
  const { lines, subtotal, count, remove, updateQty, add, isInCart } = useCart();
  const { isInWishlist, toggleWishlist, currentUser } = useWishlist();

  const [pinCode, setPinCode] = useState("");
  const [pinInfo, setPinInfo] = useState<PinDeliveryInfo | null>(null);
  const [pinError, setPinError] = useState<string | null>(null);
  const [isCheckingPin, setIsCheckingPin] = useState(false);
  const [needB2bInvoice, setNeedB2bInvoice] = useState(false);
  const [isBikeModalOpen, setIsBikeModalOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    const saved = getSavedDeliveryPin();
    if (saved) {
      setPinCode(saved.pincode);
      setPinInfo(saved);
    }
    const handlePinChange = (e: Event) => {
      const detail = (e as CustomEvent<PinDeliveryInfo>).detail;
      if (detail) {
        setPinCode(detail.pincode);
        setPinInfo(detail);
        setPinError(null);
      }
    };
    window.addEventListener("pincode-change", handlePinChange);
    return () => window.removeEventListener("pincode-change", handlePinChange);
  }, []);

  // Dynamic recommendations
  const [recommendations, setRecommendations] = useState<Part[]>([]);
  const [recBikeName, setRecBikeName] = useState<string | null>(null);
  const [isLoadingRecs, setIsLoadingRecs] = useState(true);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  }, []);

  const grandTotal = subtotal;
  const gstAmount = Math.round(grandTotal * 0.18 * 100) / 100;

  const handleVerifyPin = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setIsCheckingPin(true);
    setPinError(null);
    const { data, error } = await checkDeliveryPincode(pinCode);
    setIsCheckingPin(false);
    if (error || !data) {
      setPinInfo(null);
      const errMsg = error || "Please enter a valid 6-digit Indian PIN code";
      setPinError(errMsg);
      showToast(errMsg);
    } else {
      setPinInfo(data);
      showToast(`${data.deliveryType} to ${data.city}, ${data.state} (${data.eta})`);
    }
  };

  const handleWishlistClick = async (productId: string, productName: string) => {
    if (!currentUser) {
      router.push(`/login?mode=signup&next=${encodeURIComponent(pathname)}`);
      return;
    }
    const wasIn = isInWishlist(productId);
    await toggleWishlist(productId);
    showToast(wasIn ? `Removed "${productName}" from wishlist` : `Saved "${productName}" to wishlist`);
  };

  // Fetch dynamic recommendations based on cart content
  useEffect(() => {
    let cancelled = false;

    async function loadRecs() {
      setIsLoadingRecs(true);

      // Detect which bikes are in the cart
      const detectedBikes = new Map<string, string>(); // slug -> display name
      for (const line of lines) {
        const text = `${line.name} ${(line as { subtext?: string }).subtext || ""}`;
        for (const rule of BIKE_RULES) {
          if (rule.pattern.test(text)) {
            detectedBikes.set(rule.slug, rule.name);
          }
        }
      }

      const cartIds = new Set(lines.map((l) => l.id));

      try {
        if (detectedBikes.size === 1) {
          // Single bike — recommend parts for that specific bike
          const [slug, bikeName] = Array.from(detectedBikes.entries())[0];
          if (!cancelled) setRecBikeName(bikeName);

          const res = await fetch(`/api/parts?bike=${slug}&limit=20&format=part`);
          const json = await res.json();
          const parts: Part[] = json.data || [];

          const recs = parts.filter((p) => !cartIds.has(p.id)).slice(0, 3);
          if (!cancelled) setRecommendations(recs);
        } else {
          // Multiple bikes or empty cart — recommend general/universal products
          if (!cancelled) setRecBikeName(null);

          const res = await fetch(`/api/parts?limit=100&format=part`);
          const json = await res.json();
          const all: Part[] = json.data || [];

          const general = all.filter((p) => !cartIds.has(p.id) && isUniversalOrGeneralPart(p));
          // Backfill with other non-cart parts if fewer than 3 general products found
          const backfill = all.filter(
            (p) => !cartIds.has(p.id) && !general.some((g) => g.id === p.id)
          );
          const recs = [...general, ...backfill].slice(0, 3);

          if (!cancelled) setRecommendations(recs);
        }
      } catch (err) {
        console.error("Failed to load cart recommendations:", err);
        if (!cancelled) setRecommendations([]);
      } finally {
        if (!cancelled) setIsLoadingRecs(false);
      }
    }

    loadRecs();
    return () => { cancelled = true; };
  }, [lines]);

  return (
    <div className="bg-offset min-h-screen text-ink pb-24 lg:pb-16">
      {/* Toast */}
      {toastMsg && (
        <div className="fixed top-20 right-4 z-50 rounded-card bg-ink text-white px-4 py-2.5 shadow-xl text-xs font-mono flex items-center gap-2 animate-in fade-in slide-in-from-top-2">
          <CheckCircle2 className="size-4 text-emerald-400" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Breadcrumb */}
      <div className="border-b border-line bg-canvas">
        <div className="shell py-3 flex items-center gap-2 text-[12px] text-mute">
          <Link href="/" className="hover:text-ink">Home</Link>
          <span>/</span>
          <Link href="/categories/engine-filters" className="hover:text-ink">Spare Parts</Link>
          <span>/</span>
          <span className="text-ink font-semibold">Shopping Bag</span>
        </div>
      </div>

      <div className="shell pt-4 md:pt-5">
        {/* Title */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 border-b border-line pb-3">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-ink">Shopping Bag</h1>
              <span className="rounded-full bg-heritage text-white px-2.5 py-0.5 text-[11px] font-semibold">
                {count} {count === 1 ? "part" : "parts"}
              </span>
            </div>
            <p className="text-[13px] text-mute mt-1">
              Review items in your order, confirm delivery destination, and proceed to checkout.
            </p>
          </div>
        </div>

        {/* Two-column layout */}
        <div className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
          {/* LEFT COLUMN */}
          <div className="lg:col-span-8 space-y-4">
            {/* Cart items */}
            <div className="space-y-2.5 md:space-y-3">
              {lines.length === 0 ? (
                <div className="rounded-card border border-line bg-canvas p-12 text-center shadow-sm">
                  <div className="size-16 rounded-full bg-well mx-auto flex items-center justify-center text-mute mb-3">
                    <Bike className="size-8" />
                  </div>
                  <h3 className="text-lg font-bold text-ink">Your Shopping Bag is empty</h3>
                  <p className="text-[13px] text-mute mt-1 max-w-sm mx-auto">
                    Search by OEM part number or browse our motorcycle catalog to add verified factory assemblies.
                  </p>
                  <Link href="/bikes/classic-350" className="btn-primary h-10 px-5 text-[13px] mt-4 inline-flex">
                    Browse Classic 350 Spares
                  </Link>
                </div>
              ) : (
                lines.map((item) => (
                  <div key={item.id}>
                    {/* Mobile Card (matches Categories split card) */}
                    <article className="sm:hidden rounded-card border border-line bg-canvas overflow-hidden shadow-sm flex items-stretch">
                      {/* Left Side: Full-height Image */}
                      <Link
                        href={`/parts/${item.id}`}
                        className="relative w-28 shrink-0 bg-well/40 border-r border-line/60 p-2.5 flex items-center justify-center overflow-hidden"
                      >
                        {item.img ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={item.img}
                            alt={item.name}
                            className="h-full w-full max-h-32 object-contain"
                          />
                        ) : (
                          <PartOemBadge oem={item.oem} size="sm" />
                        )}
                      </Link>

                      {/* Right Side: Details, Price, Controls */}
                      <div className="flex-1 min-w-0 p-3 flex flex-col justify-between gap-2">
                        <div className="space-y-1">
                          {/* OEM + Wishlist */}
                          <div className="flex items-center justify-between gap-1.5">
                            {item.oem ? (
                              <Link
                                href={`/parts/${item.id}`}
                                className="part-ref text-[11px] truncate hover:underline"
                              >
                                OEM #{item.oem}
                              </Link>
                            ) : (
                              <span />
                            )}
                            <button
                              type="button"
                              onClick={() => handleWishlistClick(item.id, item.name)}
                              className={`p-1 cursor-pointer transition-colors ${
                                isInWishlist(item.id)
                                  ? "text-pink-500"
                                  : "text-mute hover:text-pink-500"
                              }`}
                              aria-label={isInWishlist(item.id) ? "Remove from wishlist" : "Add to wishlist"}
                            >
                              <Heart
                                className={`size-3.5 ${
                                  isInWishlist(item.id) ? "fill-pink-500 text-pink-500" : ""
                                }`}
                              />
                            </button>
                          </div>

                          {/* Title */}
                          <Link href={`/parts/${item.id}`} className="block">
                            <h3 className="text-[14px] font-semibold text-ink line-clamp-2 leading-snug">
                              {item.name}
                            </h3>
                          </Link>

                          {/* Description */}
                          <p className="text-[12px] text-mute line-clamp-1 leading-tight">
                            {item.subtext || "Genuine Royal Enfield OEM replacement part."}
                          </p>

                          {/* Price */}
                          <div className="pt-0.5 flex items-baseline flex-wrap gap-1.5">
                            <span className="text-[16px] font-bold text-ink">
                              {inr(item.price * item.qty)}
                            </span>
                            {item.qty > 1 && (
                              <span className="text-[10px] text-mute">
                                ({inr(item.price)} / unit)
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Qty Stepper & Remove */}
                        <div className="pt-1.5 border-t border-line/60 flex items-center justify-between gap-2">
                          <div className="flex items-center rounded-control border border-line bg-canvas">
                            <button
                              onClick={() => updateQty(item.id, item.qty - 1)}
                              className="size-7 grid place-items-center text-mute hover:text-ink hover:bg-well rounded-l-control transition-colors cursor-pointer"
                              aria-label="Decrease quantity"
                            >
                              <Minus className="size-3" />
                            </button>
                            <span className="w-7 text-center text-[12px] font-semibold text-ink">
                              {item.qty}
                            </span>
                            <button
                              onClick={() => updateQty(item.id, item.qty + 1)}
                              className="size-7 grid place-items-center text-mute hover:text-ink hover:bg-well rounded-r-control transition-colors cursor-pointer"
                              aria-label="Increase quantity"
                            >
                              <Plus className="size-3" />
                            </button>
                          </div>

                          <button
                            onClick={() => remove(item.id)}
                            className="text-danger text-[11px] font-medium hover:underline cursor-pointer inline-flex items-center gap-1"
                          >
                            <Trash2 className="size-3.5" />
                            <span>Remove</span>
                          </button>
                        </div>
                      </div>
                    </article>

                    {/* Desktop & Tablet Card */}
                    <div className="hidden sm:block rounded-card border border-line bg-canvas p-3.5 md:p-4 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                        {/* Thumbnail & details */}
                        <div className="flex items-start gap-4 min-w-0">
                          <Link
                            href={`/parts/${item.id}`}
                            className="size-24 rounded-card bg-well border border-line p-2 shrink-0 flex items-center justify-center overflow-hidden"
                          >
                            {item.img ? (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img src={item.img} alt={item.name} className="h-full w-full object-contain" />
                            ) : (
                              <PartOemBadge oem={item.oem} size="sm" />
                            )}
                          </Link>

                          <div className="min-w-0">
                            {item.oem && <span className="part-ref text-[10px] mb-1 inline-block">#{item.oem}</span>}
                            <Link
                              href={`/parts/${item.id}`}
                              className="text-[15px] sm:text-[16px] font-bold text-ink mt-0.5 leading-snug hover:text-heritage transition-colors block"
                            >
                              {item.name}
                            </Link>
                            <p className="text-[12px] text-mute mt-1 line-clamp-2">
                              {item.subtext || "Genuine Royal Enfield OEM replacement part."}
                            </p>
                            <div className="mt-2.5 flex items-center gap-2">
                              <span className="inline-flex items-center gap-1 text-[11px] text-mute bg-well px-2 py-0.5 rounded border border-line/60">
                                <Truck className="size-3 text-stock" /> Dispatches within 24 hours
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Price */}
                        <div className="sm:text-right shrink-0">
                          <span className="text-xl sm:text-2xl font-bold text-ink block">{inr(item.price * item.qty)}</span>
                          <span className="text-[11px] text-mute block mt-0.5">{inr(item.price)} / unit · Incl. GST</span>
                        </div>
                      </div>

                      {/* Controls */}
                      <div className="pt-3 border-t border-line flex flex-wrap items-center justify-between gap-3">
                        {/* Qty stepper */}
                        <div className="flex items-center gap-3">
                          <div className="flex items-center rounded-control border border-line bg-canvas shadow-sm">
                            <button
                              onClick={() => updateQty(item.id, item.qty - 1)}
                              className="size-8 grid place-items-center text-mute hover:text-ink hover:bg-well rounded-l-control transition-colors cursor-pointer"
                              aria-label="Decrease quantity"
                            >
                              <Minus className="size-3.5" />
                            </button>
                            <span className="w-8 text-center text-[13px] font-semibold text-ink">{item.qty}</span>
                            <button
                              onClick={() => updateQty(item.id, item.qty + 1)}
                              className="size-8 grid place-items-center text-mute hover:text-ink hover:bg-well rounded-r-control transition-colors cursor-pointer"
                              aria-label="Increase quantity"
                            >
                              <Plus className="size-3.5" />
                            </button>
                          </div>
                          <span className="text-[12px] text-mute hidden sm:inline">Subtotal: {inr(item.price * item.qty)}</span>
                        </div>

                        {/* Actions */}
                        <div className="flex items-center gap-4 text-[12px]">
                          <button
                            type="button"
                            onClick={() => handleWishlistClick(item.id, item.name)}
                            className={`transition-colors cursor-pointer flex items-center gap-1.5 ${
                              isInWishlist(item.id)
                                ? "text-pink-600 font-medium"
                                : "text-mute hover:text-pink-500"
                            }`}
                            aria-label={isInWishlist(item.id) ? "Remove from wishlist" : "Add to wishlist"}
                          >
                            <Heart
                              className={`size-3.5 transition-all ${
                                isInWishlist(item.id) ? "fill-pink-500 text-pink-500 scale-110" : ""
                              }`}
                            />
                            <span>{isInWishlist(item.id) ? "Wishlisted" : "Wishlist"}</span>
                          </button>

                          <button
                            onClick={() => remove(item.id)}
                            className="text-danger font-medium hover:underline cursor-pointer flex items-center gap-1"
                          >
                            <Trash2 className="size-3.5" />
                            <span>Remove</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Delivery destination */}
            <div className="rounded-card border border-line bg-canvas p-3.5 md:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="size-9 rounded-control bg-well text-heritage flex items-center justify-center shrink-0">
                  <MapPin className="size-4" />
                </div>
                <div>
                  {pinInfo ? (
                    <>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[12px] text-mute">Delivery destination:</span>
                        <span className="text-[12px] font-semibold text-ink">
                          {pinInfo.pincode} ({pinInfo.city}, {pinInfo.state})
                        </span>
                      </div>
                      <p className="text-[12px] text-stock mt-0.5 font-medium">
                        {pinInfo.deliveryType} to {pinInfo.city}, {pinInfo.state}{" "}
                        {pinInfo.eta === "Tomorrow" ? (
                          <>by <strong>Tomorrow</strong></>
                        ) : (
                          <>in <strong>{pinInfo.eta}</strong></>
                        )}
                      </p>
                    </>
                  ) : (
                    <>
                      <span className="text-[12px] font-semibold text-ink block">
                        Check delivery estimate by PIN code
                      </span>
                      <p className={`text-[12px] mt-0.5 ${pinError ? "text-danger font-medium" : "text-mute"}`}>
                        {pinError || "Enter your 6-digit PIN code to verify delivery estimate."}
                      </p>
                    </>
                  )}
                </div>
              </div>
              <form onSubmit={handleVerifyPin} className="flex items-center gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={pinCode}
                  onChange={(e) => {
                    setPinCode(e.target.value.replace(/\D/g, ""));
                    if (pinError) setPinError(null);
                  }}
                  className="field h-9 w-28 text-[12px] text-center"
                  placeholder="PIN code"
                />
                <button
                  type="submit"
                  disabled={isCheckingPin}
                  className="btn-secondary h-9 px-3 text-[12px] cursor-pointer disabled:opacity-50"
                >
                  {isCheckingPin ? "Checking..." : pinInfo ? "Update" : "Verify"}
                </button>
              </form>
            </div>

            {/* Recommended for your cart (dynamic) */}
            <div className="rounded-card border border-line bg-canvas p-3.5 md:p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-line pb-2.5">
                <div>
                  <h3 className="text-[15px] font-bold text-ink">Maintenance Consumables</h3>
                  <p className="text-[12px] text-mute">
                    {recBikeName
                      ? `Recommended for ${recBikeName}`
                      : "Recommended with your current service items"}
                  </p>
                </div>
                <span className="rounded bg-well px-2 py-0.5 text-[11px] text-mute hidden sm:inline">
                  {recBikeName ? `${recBikeName} Spares` : "Recommended for your cart"}
                </span>
              </div>

              {isLoadingRecs ? (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="p-3.5 bg-well/40 border border-line rounded-card h-28 animate-pulse" />
                  ))}
                </div>
              ) : recommendations.length === 0 ? (
                <p className="text-[12px] text-mute py-4 text-center">
                  No additional recommendations available.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                  {recommendations.map((p) => (
                    <div
                      key={p.id}
                      className="card card-hover p-3 bg-canvas flex flex-col justify-between"
                    >
                      <div>
                        {p.oem && (
                          <span className="text-[10px] text-mute block font-mono">OEM #{p.oem}</span>
                        )}
                        <Link
                          href={`/parts/${p.id}`}
                          className="card-title text-[13px] font-semibold text-ink mt-1 leading-snug line-clamp-2 block"
                        >
                          {p.name}
                        </Link>
                        <p className="text-[11px] text-mute mt-1 line-clamp-2 leading-tight">
                          {p.fits || p.description || p.sub || "Genuine Royal Enfield OEM component"}
                        </p>
                      </div>

                      <div className="mt-3 pt-2.5 border-t border-line/60 flex items-center justify-between">
                        <span className="text-[13px] font-bold text-ink">{inr(p.price)}</span>
                        <button
                          onClick={() => {
                            add({ id: p.id, name: p.name, price: p.price, img: p.img, oem: p.oem });
                            showToast(`Added ${p.name} to cart`);
                          }}
                          disabled={isInCart(p.id)}
                          className={`h-7 px-2.5 text-[11px] gap-1 cursor-pointer inline-flex items-center justify-center rounded-control transition-colors ${
                            isInCart(p.id)
                              ? "bg-stock/15 text-stock font-medium border border-stock/30 cursor-default"
                              : "btn-add"
                          }`}
                        >
                          {isInCart(p.id) ? (
                            <><Check className="size-3" /> Added</>
                          ) : (
                            <><Plus className="size-3" /> Add</>
                          )}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* RIGHT COLUMN: Order Summary */}
          <div className="lg:col-span-4 sticky top-20 space-y-4">
            <div className="rounded-card border border-line bg-canvas p-4 md:p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-line pb-3">
                <h3 className="text-lg font-bold text-ink">Order Summary</h3>
                <span className="text-[12px] text-mute">INR (₹)</span>
              </div>

              {/* Price lines */}
              <div className="space-y-2 text-[12px] text-mute pt-1">
                {lines.map((item) => (
                  <div key={item.id} className="flex justify-between">
                    <span className="truncate max-w-[65%]">{item.name}{item.qty > 1 ? ` ×${item.qty}` : ""}</span>
                    <span className="text-ink font-semibold shrink-0">{inr(item.price * item.qty)}</span>
                  </div>
                ))}
                <div className="flex justify-between text-[11px] border-t border-line/60 pt-2 mt-1">
                  <span>GST (18% inclusive):</span>
                  <span className="text-ink">₹{gstAmount}</span>
                </div>
              </div>

              {/* Total */}
              <div className="pt-3 border-t border-line space-y-1">
                <div className="flex items-baseline justify-between">
                  <span className="text-[14px] font-semibold text-ink">Total Payable:</span>
                  <span className="text-2xl font-bold text-ink">{inr(grandTotal)}</span>
                </div>
                <p className="text-[11px] text-mute text-right">All taxes and duties included</p>
              </div>

              {/* B2B Toggle */}
              <div className="rounded-control border border-line bg-well p-3 flex items-center justify-between">
                <div>
                  <span className="text-[12px] font-semibold text-ink block">Need B2B Tax Invoice?</span>
                  <span className="text-[11px] text-mute">Claim GST input credit</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setNeedB2bInvoice(!needB2bInvoice);
                    showToast(needB2bInvoice ? "B2B invoice disabled" : "GSTIN prompt enabled");
                  }}
                  className={`w-9 h-5 rounded-full transition-colors relative cursor-pointer ${
                    needB2bInvoice ? "bg-heritage" : "bg-line"
                  }`}
                >
                  <span
                    className={`size-3.5 rounded-full bg-white absolute top-0.5 transition-transform ${
                      needB2bInvoice ? "left-5" : "left-1"
                    }`}
                  />
                </button>
              </div>

              {/* Checkout CTA */}
              <button
                onClick={() => alert(`Proceeding to Razorpay Secure Gateway for ${inr(grandTotal)}`)}
                disabled={lines.length === 0}
                className="btn-primary w-full h-12 text-[14px] font-semibold shadow-md gap-2 cursor-pointer disabled:opacity-50"
              >
                <span>Proceed to Checkout</span>
                <ArrowRight className="size-4" />
              </button>

              {/* Trust badges */}
              <div className="space-y-2 pt-2 border-t border-line/60 text-[12px] text-mute">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="size-4 text-stock shrink-0" />
                  <span>100% Genuine OEM Spares Guarantee</span>
                </div>
                <div className="flex items-center gap-2">
                  <RefreshCw className="size-4 text-heritage shrink-0" />
                  <span>10-day easy returns on fitment issues</span>
                </div>
                <div className="flex items-center gap-2">
                  <Lock className="size-4 text-link shrink-0" />
                  <span>Encrypted Razorpay checkout</span>
                </div>
              </div>

              {/* Help desk */}
              <div className="rounded-control border border-line bg-well p-3.5 flex items-center justify-between gap-3">
                <div>
                  <span className="text-[12px] font-semibold text-ink block">Need Fitment Help?</span>
                  <span className="text-[11px] text-mute">Speak with our technician</span>
                </div>
                <button
                  onClick={() => alert("Connecting to Royal Spares Workshop Help Desk: 1800-420-7727")}
                  className="btn-secondary h-8 px-3 text-[11px] gap-1 shrink-0 cursor-pointer"
                >
                  <PhoneCall className="size-3" /> Call desk
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <BikeModelSwitchModal
        isOpen={isBikeModalOpen}
        onClose={() => setIsBikeModalOpen(false)}
        currentSlug="classic-350"
      />
    </div>
  );
}
