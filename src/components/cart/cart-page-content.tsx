"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, usePathname } from "next/navigation";
import {
  Trash2,
  Plus,
  Minus,
  Check,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  ArrowRight,
  RefreshCw,
  PhoneCall,
  Lock,
  Bike,
  Heart,
  MapPin,
  Truck,
  X,
} from "lucide-react";
import {
  useCart,
  useShippingQuote,
  FreeShippingBar,
  FREE_SHIPPING_MIN,
  DEFAULT_WEIGHT_G,
  MAX_QTY,
  type CartLine,
  type ShippingQuote,
} from "@/components/cart";
import { inr, Part } from "@/lib/data";
import { resolveProductImage } from "@/lib/product-images";
import { PartOemBadge } from "@/components/ui/part-oem-badge";
import { useWishlist } from "@/components/wishlist";
import {
  PinDeliveryInfo,
  checkDeliveryPincode,
  getSavedDeliveryPin,
} from "@/lib/pincode-client";

const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const GST_RATE_PCT = 18;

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

/* ------------------------------------------------------------------ */
/* Small pieces                                                        */
/* ------------------------------------------------------------------ */

function DeliveryCharge({
  free,
  quote,
  onEnterPin,
}: {
  free: boolean;
  quote: ShippingQuote;
  onEnterPin: () => void;
}) {
  if (free) return <span className="font-medium text-stock">Free</span>;
  if (quote.status === "loading") return <span>Calculating…</span>;
  if (quote.status === "ready") {
    return (
      <span className="font-price font-bold text-ink">
        {inr(quote.charge)}
        {quote.estimated && <span className="ml-1 font-normal text-mute">(estimate)</span>}
      </span>
    );
  }
  if (quote.status === "error") return <span className="text-danger">Unavailable</span>;
  return (
    <button
      type="button"
      onClick={onEnterPin}
      className="cursor-pointer text-heritage underline underline-offset-4"
    >
      Enter PIN code
    </button>
  );
}

function CartRow({
  item,
  wishlisted,
  onWishlist,
  onRemove,
  onQty,
}: {
  item: CartLine;
  wishlisted: boolean;
  onWishlist: () => void;
  onRemove: (item: CartLine) => void;
  onQty: (id: string, qty: number) => void;
}) {
  const hasMrp = typeof item.mrp === "number" && item.mrp > item.price;
  const imgSrc = resolveProductImage(item.name, item.img || "");
  return (
    <li className="rounded-card border border-line bg-canvas p-3 sm:p-4">
      <div className="flex gap-3 sm:gap-4">
        <Link
          href={`/parts/${item.id}`}
          className="grid size-24 shrink-0 place-items-center overflow-hidden rounded-card border border-line/70 bg-white sm:size-28"
        >
          {imgSrc ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img src={imgSrc} alt={item.name} className="h-full w-full scale-[1.12] object-contain" />
          ) : (
            <PartOemBadge oem={item.oem} size="sm" />
          )}
        </Link>

        <div className="min-w-0 flex-1">
          {item.oem && <span className="part-ref inline-block max-w-full truncate align-top text-[11px]">OEM #{item.oem}</span>}
          <Link href={`/parts/${item.id}`} className="block">
            <h3 className="line-clamp-2 text-[14px] font-medium leading-snug text-ink transition-colors hover:text-heritage sm:text-[16px]">
              {item.name}
            </h3>
          </Link>
          <p className="mt-1 line-clamp-2 text-[12px] leading-snug text-mute">
            {item.subtext || "Genuine Royal Enfield OEM replacement part."}
          </p>
          <p className="mt-2 hidden items-center gap-1.5 text-[11.5px] text-mute sm:flex">
            <Truck className="size-3.5 text-stock" strokeWidth={1.5} aria-hidden />
            Dispatches within 24 hours
          </p>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-line/60 pt-3">
        <div className="flex items-center rounded-control border border-line bg-canvas">
          <button
            type="button"
            onClick={() => (item.qty <= 1 ? onRemove(item) : onQty(item.id, item.qty - 1))}
            className="grid size-9 cursor-pointer place-items-center rounded-l-control text-mute transition-colors hover:bg-well hover:text-ink"
            aria-label={item.qty <= 1 ? `Remove ${item.name}` : "Decrease quantity"}
          >
            {item.qty <= 1 ? <Trash2 className="size-3.5" /> : <Minus className="size-3.5" />}
          </button>
          <span className="w-8 text-center text-[13px] font-medium tabular-nums text-ink" aria-live="polite">
            {item.qty}
          </span>
          <button
            type="button"
            onClick={() => onQty(item.id, item.qty + 1)}
            disabled={item.qty >= MAX_QTY}
            className="grid size-9 cursor-pointer place-items-center rounded-r-control text-mute transition-colors hover:bg-well hover:text-ink disabled:cursor-not-allowed disabled:opacity-35"
            aria-label="Increase quantity"
          >
            <Plus className="size-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-1 text-[12px]">
          <button
              type="button"
              onClick={onWishlist}
              aria-pressed={wishlisted}
              aria-label={wishlisted ? "Remove from wishlist" : "Save to wishlist"}
              className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-control px-2 transition-colors hover:bg-well ${
                wishlisted ? "text-gray-600" : "text-gray-400 hover:text-gray-600"
              }`}
            >
              <Heart className={`size-4 ${wishlisted ? "fill-current" : ""}`} />
              <span className="hidden sm:inline">{wishlisted ? "Saved" : "Save"}</span>
          </button>
          <button
            type="button"
            onClick={() => onRemove(item)}
            aria-label={`Remove ${item.name}`}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-control px-2 text-mute transition-colors hover:bg-well hover:text-danger"
          >
            <Trash2 className="size-4" />
            <span className="hidden sm:inline">Remove</span>
          </button>
        </div>

        <div className="text-right">
          {hasMrp && (
            <span className="block font-price text-[11.5px] font-bold text-mute line-through">
              {inr((item.mrp as number) * item.qty)}
            </span>
          )}
          <span className="block font-price text-[18px] font-bold leading-5 text-ink sm:text-[20px]">
            {inr(item.price * item.qty)}
          </span>
          {item.qty > 1 && (
            <span className="block text-[11px] text-mute">
              <span className="font-price font-bold">{inr(item.price)}</span> each
            </span>
          )}
        </div>
      </div>
    </li>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

type Toast = {
  msg: string;
  tone: "ok" | "error";
  action?: { label: string; run: () => void };
};

export function CartPageContent() {
  const router = useRouter();
  const pathname = usePathname();
  const { lines, subtotal, count, remove, updateQty, add, isInCart } = useCart();
  const { isInWishlist, toggleWishlist, currentUser } = useWishlist();

  const [pinCode, setPinCode] = useState("");
  const [pinInfo, setPinInfo] = useState<PinDeliveryInfo | null>(null);
  const [pinError, setPinError] = useState<string | null>(null);
  const [isCheckingPin, setIsCheckingPin] = useState(false);
  const pinInputRef = useRef<HTMLInputElement>(null);

  const [needB2bInvoice, setNeedB2bInvoice] = useState(false);
  const [gstin, setGstin] = useState("");
  const [gstinError, setGstinError] = useState<string | null>(null);

  const [toast, setToast] = useState<Toast | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback(
    (msg: string, opts?: { tone?: Toast["tone"]; action?: Toast["action"]; ms?: number }) => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
      setToast({ msg, tone: opts?.tone ?? "ok", action: opts?.action });
      toastTimer.current = setTimeout(() => setToast(null), opts?.ms ?? 5000);
    },
    []
  );
  const closeToast = useCallback(() => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(null);
  }, []);
  useEffect(
    () => () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    },
    []
  );

  // Saved PIN + sync with other PIN widgets
  useEffect(() => {
    const saved = getSavedDeliveryPin();
    if (saved) {
      setPinCode(saved.pincode);
      setPinInfo(saved);
    }
    const onPinChange = (e: Event) => {
      const detail = (e as CustomEvent<PinDeliveryInfo>).detail;
      if (detail) {
        setPinCode(detail.pincode);
        setPinInfo(detail);
        setPinError(null);
      }
    };
    window.addEventListener("pincode-change", onPinChange);
    return () => window.removeEventListener("pincode-change", onPinChange);
  }, []);

  /* ---------------- Totals and Delhivery shipping ---------------- */

  const grams = useMemo(
    () => lines.reduce((s, l) => s + (l.weightG ?? DEFAULT_WEIGHT_G) * l.qty, 0),
    [lines]
  );
  const savings = useMemo(
    () => lines.reduce((s, l) => s + (l.mrp && l.mrp > l.price ? (l.mrp - l.price) * l.qty : 0), 0),
    [lines]
  );
  const freeShipping = subtotal >= FREE_SHIPPING_MIN;
  const quote = useShippingQuote({
    pincode: pinInfo?.pincode ?? null,
    grams,
    enabled: lines.length > 0 && !freeShipping,
  });
  const shipping: number | null = freeShipping ? 0 : quote.status === "ready" ? quote.charge : null;
  const total = subtotal + (shipping ?? 0);
  // Prices are GST-inclusive, so the tax portion is rate / (100 + rate) of the price
  const gstIncluded = Math.round((subtotal * GST_RATE_PCT) / (100 + GST_RATE_PCT));

  /* ---------------- Handlers ---------------- */

  const focusPin = () => {
    pinInputRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    pinInputRef.current?.focus();
  };

  const handlePinChange = (v: string) => {
    setPinCode(v);
    if (pinError) setPinError(null);
    // A verified PIN no longer applies once it is edited
    if (pinInfo && v !== pinInfo.pincode) setPinInfo(null);
  };

  const handleVerifyPin = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (pinCode.length !== 6) {
      setPinInfo(null);
      setPinError("Enter a valid 6-digit PIN code");
      return;
    }
    setIsCheckingPin(true);
    setPinError(null);
    const { data, error } = await checkDeliveryPincode(pinCode);
    setIsCheckingPin(false);
    if (error || !data) {
      setPinInfo(null);
      setPinError(error || "Please enter a valid 6-digit Indian PIN code");
    } else {
      setPinInfo(data);
    }
  };

  const handleRemove = (item: CartLine) => {
    remove(item.id);
    const { qty, ...rest } = item;
    showToast(`${item.name} removed`, {
      ms: 6000,
      action: { label: "Undo", run: () => add(rest, qty, { openDrawer: false }) },
    });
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

  const handleCheckout = () => {
    if (lines.length === 0) return;
    if (!pinInfo) {
      setPinError("Verify your delivery PIN code to continue");
      focusPin();
      return;
    }
    if (needB2bInvoice && !GSTIN_RE.test(gstin)) {
      setGstinError("Enter a valid 15-character GSTIN");
      return;
    }
    if (quote.status === "loading") {
      showToast("Still calculating delivery. Try again in a moment.", { tone: "error" });
      return;
    }
    if (shipping === null) {
      showToast(quote.status === "error" ? quote.message : "Verify your PIN code to see the delivery charge", {
        tone: "error",
      });
      return;
    }
    // TODO: create the order on the server, recompute delivery there from the PIN and
    // cart weight, then open Razorpay with that server-side amount.
    showToast(`Proceeding to secure payment for ${inr(total)}`);
  };

  /* ---------------- Recommendations ---------------- */

  const [recommendations, setRecommendations] = useState<Part[]>([]);
  const [recBikeName, setRecBikeName] = useState<string | null>(null);
  const [isLoadingRecs, setIsLoadingRecs] = useState(true);

  const linesRef = useRef(lines);
  linesRef.current = lines;
  // Refetch only when the set of items changes, not on every quantity tap
  const cartSig = useMemo(() => lines.map((l) => l.id).sort().join(","), [lines]);

  useEffect(() => {
    let cancelled = false;

    async function loadRecs() {
      const current = linesRef.current;
      const detectedBikes = new Map<string, string>();
      for (const line of current) {
        const text = `${line.name} ${line.subtext || ""}`;
        for (const rule of BIKE_RULES) {
          if (rule.pattern.test(text)) detectedBikes.set(rule.slug, rule.name);
        }
      }
      const cartIds = new Set(current.map((l) => l.id));

      try {
        if (detectedBikes.size === 1) {
          const [slug, bikeName] = Array.from(detectedBikes.entries())[0];
          const res = await fetch(`/api/parts?bike=${slug}&limit=20&format=part`);
          if (!res.ok) throw new Error(`Parts API ${res.status}`);
          const json = await res.json();
          const parts: Part[] = json.data || [];
          if (!cancelled) {
            setRecBikeName(bikeName);
            setRecommendations(parts.filter((p) => !cartIds.has(p.id)).slice(0, 3));
          }
        } else {
          const res = await fetch(`/api/parts?limit=100&format=part`);
          if (!res.ok) throw new Error(`Parts API ${res.status}`);
          const json = await res.json();
          const all: Part[] = json.data || [];
          const general = all.filter((p) => !cartIds.has(p.id) && isUniversalOrGeneralPart(p));
          const backfill = all.filter((p) => !cartIds.has(p.id) && !general.some((g) => g.id === p.id));
          if (!cancelled) {
            setRecBikeName(null);
            setRecommendations([...general, ...backfill].slice(0, 3));
          }
        }
      } catch (err) {
        console.error("Failed to load cart recommendations:", err);
        if (!cancelled) setRecommendations([]);
      } finally {
        if (!cancelled) setIsLoadingRecs(false);
      }
    }

    loadRecs();
    return () => {
      cancelled = true;
    };
  }, [cartSig]);

  /* ---------------- Render ---------------- */

  const hasItems = lines.length > 0;
  const totalLabel = shipping === null ? "Total before delivery" : "Total payable";

  return (
    <div className="min-h-screen bg-offset pb-28 text-ink lg:pb-16">
      {toast && (
        <div
          role="status"
          className="fixed inset-x-4 top-20 z-50 flex items-center gap-2.5 rounded-card border border-line bg-white px-4 py-2.5 text-[13px] text-black shadow-xl animate-in fade-in slide-in-from-top-2 motion-reduce:animate-none sm:inset-x-auto sm:right-4 sm:max-w-sm"
        >
          <button
            type="button"
            onClick={closeToast}
            aria-label="Close notification"
            className="absolute -left-2 -top-2 grid size-5 cursor-pointer place-items-center rounded-full border border-line bg-white text-black shadow-sm transition-colors hover:bg-well"
          >
            <X className="size-3" strokeWidth={2} />
          </button>

          {toast.tone === "error" ? (
            <AlertCircle className="size-4 shrink-0 text-danger" aria-hidden />
          ) : (
            <CheckCircle2 className="size-4 shrink-0 text-stock" aria-hidden />
          )}
          <span className="min-w-0 flex-1">{toast.msg}</span>
          {toast.action && (
            <button
              type="button"
              onClick={() => {
                toast.action?.run();
                closeToast();
              }}
              className="shrink-0 cursor-pointer font-medium text-black underline underline-offset-4"
            >
              {toast.action.label}
            </button>
          )}
        </div>
      )}

      <div className="shell pt-4 md:pt-5">
        {/* Title */}
        <div className="flex flex-col justify-between gap-2 border-b border-line pb-4 md:flex-row md:items-end">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="font-[family-name:var(--font-heading)] text-[28px] leading-tight tracking-[-0.02em] md:text-[34px]">
                Shopping bag
              </h1>
              {hasItems && (
                <span className="rounded-full border border-line bg-well px-2.5 py-0.5 text-[11.5px] font-medium text-mute">
                  {count} {count === 1 ? "part" : "parts"}
                </span>
              )}
            </div>
            <p className="mt-1 text-[13px] text-mute">
              Review your parts, confirm where they&rsquo;re going, then check out.
            </p>
          </div>
          {hasItems && (
            <Link href="/parts" className="link-action text-[13px]">
              Continue shopping
            </Link>
          )}
        </div>

        <div className="mt-5 grid grid-cols-1 items-start gap-5 lg:grid-cols-12 lg:gap-6">
          {/* LEFT COLUMN */}
          <div className={`space-y-4 ${hasItems ? "lg:col-span-8" : "lg:col-span-12"}`}>
            {!hasItems ? (
              <div className="rounded-card border border-line bg-canvas px-6 py-14 text-center">
                <Image
                  src="/images/logo.webp"
                  alt="RoyalSpares.in – Genuine Royal Enfield spare parts"
                  width={453}
                  height={229}
                  className="mx-auto mb-4 h-14 w-auto object-contain opacity-85 dark:invert"
                />
                <h2 className="font-[family-name:var(--font-heading)] text-[22px] text-ink">
                  Your bag is empty
                </h2>
                <p className="mx-auto mt-1 max-w-sm text-[13px] text-mute">
                  Search by OEM part number or pick your motorcycle to add genuine factory parts.
                </p>
                <Link href="/parts" className="btn-primary mt-5 inline-flex h-11 gap-1.5 px-6 text-[13px]">
                  Browse spare parts <ArrowRight className="size-4" />
                </Link>
              </div>
            ) : (
              <>
                <FreeShippingBar subtotal={subtotal} />

                <ul className="space-y-3">
                  {lines.map((item) => (
                    <CartRow
                      key={item.id}
                      item={item}
                      wishlisted={isInWishlist(item.id)}
                      onWishlist={() => handleWishlistClick(item.id, item.name)}
                      onRemove={handleRemove}
                      onQty={updateQty}
                    />
                  ))}
                </ul>

                {/* Delivery destination */}
                <div className="flex flex-col justify-between gap-3 rounded-card border border-line bg-canvas p-3.5 sm:flex-row sm:items-center md:p-4">
                  <div className="flex items-start gap-3">
                    <div className="grid size-9 shrink-0 place-items-center rounded-control bg-well text-heritage">
                      <MapPin className="size-4" strokeWidth={1.5} />
                    </div>
                    <div className="min-w-0" aria-live="polite">
                      {pinInfo ? (
                        <>
                          <p className="text-[13px] font-medium text-ink">
                            Delivering to {pinInfo.pincode}, {pinInfo.city}, {pinInfo.state}
                          </p>
                          <p className="mt-0.5 text-[12px] font-medium text-stock">
                            {pinInfo.deliveryType}{" "}
                            {pinInfo.eta === "Tomorrow" ? (
                              <>by <strong>Tomorrow</strong></>
                            ) : (
                              <>in <strong>{pinInfo.eta}</strong></>
                            )}
                          </p>
                        </>
                      ) : (
                        <>
                          <p className="text-[13px] font-medium text-ink">Where should we deliver?</p>
                          <p className={`mt-0.5 text-[12px] ${pinError ? "font-medium text-danger" : "text-mute"}`}>
                            {pinError || "Enter your 6-digit PIN code to see delivery time and charge."}
                          </p>
                        </>
                      )}
                    </div>
                  </div>
                  <form onSubmit={handleVerifyPin} className="flex items-center gap-2">
                    <label htmlFor="cart-page-pin" className="sr-only">
                      Delivery PIN code
                    </label>
                    <input
                      ref={pinInputRef}
                      id="cart-page-pin"
                      type="text"
                      inputMode="numeric"
                      autoComplete="postal-code"
                      maxLength={6}
                      value={pinCode}
                      onChange={(e) => handlePinChange(e.target.value.replace(/\D/g, ""))}
                      aria-invalid={!!pinError}
                      className="field h-10 w-32 text-center text-[13px]"
                      placeholder="PIN code"
                    />
                    <button
                      type="submit"
                      disabled={isCheckingPin}
                      className="btn-secondary h-10 cursor-pointer px-4 text-[13px] disabled:opacity-50"
                    >
                      {isCheckingPin ? "Checking…" : pinInfo ? "Update" : "Check"}
                    </button>
                  </form>
                </div>
              </>
            )}

            {/* Recommendations */}
            <section className="space-y-3 rounded-card border border-line bg-canvas p-3.5 md:p-4" aria-labelledby="recs-title">
              <div className="border-b border-line pb-2.5">
                <h2 id="recs-title" className="font-[family-name:var(--font-heading)] text-[18px] text-ink">
                  You may also need
                </h2>
                <p className="text-[12px] text-mute">
                  {recBikeName ? `Popular for ${recBikeName}` : "Service items that go with most orders"}
                </p>
              </div>

              {isLoadingRecs ? (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="h-28 animate-pulse rounded-card border border-line bg-well/40" />
                  ))}
                </div>
              ) : recommendations.length === 0 ? (
                <p className="py-4 text-center text-[12px] text-mute">No additional recommendations right now.</p>
              ) : (
                <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
                  {recommendations.map((p) => (
                    <div key={p.id} className="card card-hover flex flex-col justify-between bg-canvas p-3">
                      <div>
                        {p.oem && <span className="part-ref inline-block max-w-full truncate align-top text-[11px]">OEM #{p.oem}</span>}
                        <Link
                          href={`/parts/${p.id}`}
                          className="card-title mt-1 line-clamp-2 block text-[13px] font-medium leading-snug text-ink"
                        >
                          {p.name}
                        </Link>
                        <p className="mt-1 line-clamp-2 text-[11.5px] leading-tight text-mute">
                          {p.fits || p.description || p.sub || "Genuine Royal Enfield OEM component"}
                        </p>
                      </div>

                      <div className="mt-3 flex items-center justify-between border-t border-line/60 pt-2.5">
                        <span className="font-price text-[16px] font-bold text-ink">
                          {inr(p.price)}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            add({ id: p.id, name: p.name, price: p.price, img: p.img, oem: p.oem }, 1, {
                              openDrawer: false,
                            });
                            showToast(`Added ${p.name} to your bag`);
                          }}
                          disabled={isInCart(p.id)}
                          className={`inline-flex h-8 cursor-pointer items-center justify-center gap-1 rounded-control px-3 text-[12px] transition-colors ${
                            isInCart(p.id)
                              ? "cursor-default border border-stock/30 bg-stock/15 font-medium text-stock"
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
            </section>
          </div>

          {/* RIGHT COLUMN: Order summary */}
          {hasItems && (
            <aside className="space-y-4 lg:sticky lg:top-20 lg:col-span-4" aria-label="Order summary">
              <div className="space-y-4 rounded-panel border border-line bg-canvas p-4">
                <h2 className="border-b border-line pb-3 font-[family-name:var(--font-heading)] text-[20px] text-ink">
                  Order summary
                </h2>

                <dl className="space-y-2 text-[13px]">
                  <div className="flex justify-between text-mute">
                    <dt>
                      Subtotal ({count} {count === 1 ? "part" : "parts"})
                    </dt>
                    <dd className="font-price font-bold text-ink">{inr(subtotal)}</dd>
                  </div>
                  {savings > 0 && (
                    <div className="flex justify-between text-stock">
                      <dt>You save</dt>
                      <dd className="font-price font-bold">{inr(savings)}</dd>
                    </div>
                  )}
                  <div className="flex justify-between text-mute">
                    <dt>Delivery</dt>
                    <dd>
                      <DeliveryCharge free={freeShipping} quote={quote} onEnterPin={focusPin} />
                    </dd>
                  </div>
                  {quote.status === "error" && !freeShipping && (
                    <p className="text-right text-[11.5px] text-danger">{quote.message}</p>
                  )}
                  <div className="flex justify-between text-[12px] text-mute">
                    <dt>GST included ({GST_RATE_PCT}%)</dt>
                    <dd className="font-price font-bold">{inr(gstIncluded)}</dd>
                  </div>

                  <div className="flex items-baseline justify-between border-t border-line pt-3 text-ink">
                    <dt className="text-[14px] font-medium">{totalLabel}</dt>
                    <dd className="text-right">
                      <span className="font-price text-[28px] font-bold leading-8">
                        {inr(total)}
                      </span>
                      <span className="block text-[11px] text-mute">Prices include GST</span>
                    </dd>
                  </div>
                </dl>

                {/* B2B invoice */}
                <div className="rounded-control border border-line bg-well p-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <span id="b2b-label" className="block text-[12.5px] font-medium text-ink">
                        Need a GST tax invoice?
                      </span>
                      <span className="text-[11.5px] text-mute">Claim input tax credit</span>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={needB2bInvoice}
                      aria-labelledby="b2b-label"
                      onClick={() => {
                        setNeedB2bInvoice((v) => !v);
                        setGstinError(null);
                      }}
                      className={`relative h-6 w-10 shrink-0 cursor-pointer rounded-full transition-colors ${
                        needB2bInvoice ? "bg-heritage" : "bg-line"
                      }`}
                    >
                      <span
                        className={`absolute top-1 size-4 rounded-full bg-white transition-all ${
                          needB2bInvoice ? "left-5" : "left-1"
                        }`}
                      />
                    </button>
                  </div>
                  {needB2bInvoice && (
                    <div className="mt-3">
                      <label htmlFor="gstin" className="sr-only">
                        GSTIN
                      </label>
                      <input
                        id="gstin"
                        type="text"
                        maxLength={15}
                        value={gstin}
                        onChange={(e) => {
                          setGstin(e.target.value.toUpperCase().replace(/[^0-9A-Z]/g, ""));
                          if (gstinError) setGstinError(null);
                        }}
                        aria-invalid={!!gstinError}
                        className="field h-10 w-full text-[13px] tracking-wide"
                        placeholder="15-character GSTIN"
                      />
                      {gstinError && <p className="mt-1.5 text-[12px] text-danger">{gstinError}</p>}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleCheckout}
                  className="btn-primary h-12 w-full cursor-pointer justify-center gap-2 text-[14px] font-medium"
                >
                  Proceed to checkout <ArrowRight className="size-4" />
                </button>

                <ul className="space-y-2 border-t border-line/60 pt-3 text-[12px] text-mute">
                  <li className="flex items-center gap-2">
                    <ShieldCheck className="size-4 shrink-0 text-stock" strokeWidth={1.5} />
                    100% genuine OEM spares guarantee
                  </li>
                  <li className="flex items-center gap-2">
                    <RefreshCw className="size-4 shrink-0 text-heritage" strokeWidth={1.5} />
                    10-day easy returns on fitment issues
                  </li>
                  <li className="flex items-center gap-2">
                    <Lock className="size-4 shrink-0 text-link" strokeWidth={1.5} />
                    Encrypted Razorpay checkout
                  </li>
                </ul>

                <div className="flex items-center justify-between gap-3 rounded-control border border-line bg-well p-3.5">
                  <div>
                    <span className="block text-[12.5px] font-medium text-ink">Need fitment help?</span>
                    <span className="text-[11.5px] text-mute">Speak with our technician</span>
                  </div>
                  <a
                    href="tel:18004207727"
                    className="btn-secondary h-9 shrink-0 cursor-pointer gap-1.5 px-3 text-[12px]"
                  >
                    <PhoneCall className="size-3.5" /> Call desk
                  </a>
                </div>
              </div>
            </aside>
          )}
        </div>
      </div>

      {/* Mobile checkout bar */}
      {hasItems && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-canvas/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur lg:hidden">
          <div className="flex items-center gap-4">
            <div className="min-w-0">
              <p className="text-[11px] text-mute">{totalLabel}</p>
              <p className="font-price text-[22px] font-bold leading-6 text-ink">
                {inr(total)}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCheckout}
              className="btn-primary h-12 flex-1 cursor-pointer justify-center gap-1.5 text-[14px] font-medium"
            >
              Checkout <ArrowRight className="size-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}