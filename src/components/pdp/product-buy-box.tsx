"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import {
  Copy,
  Check,
  ShieldCheck,
  Zap,
  ShoppingBag,
  Plus,
  Minus,
  MapPin,
  Truck,
  RotateCcw,
} from "lucide-react";
import { Part, inr } from "@/lib/data";
import { useCart } from "@/components/cart";
import { WishlistButton } from "@/components/wishlist";
import {
  PinDeliveryInfo,
  checkDeliveryPincode,
  getSavedDeliveryPin,
} from "@/lib/pincode-client";


export function ProductBuyBox({ part }: { part: Part }) {
  const { add, isInCart, getItemQty } = useCart();
  const inCart = isInCart(part.id);
  const qtyInCart = getItemQty(part.id);
  const [qty, setQty] = useState(1);
  const [copied, setCopied] = useState(false);
  const [pincode, setPincode] = useState("");
  const [pinInfo, setPinInfo] = useState<PinDeliveryInfo | null>(null);
  const [pinError, setPinError] = useState<string | null>(null);
  const [isCheckingPin, setIsCheckingPin] = useState(false);

  useEffect(() => {
    const saved = getSavedDeliveryPin();
    if (saved) {
      setPincode(saved.pincode);
      setPinInfo(saved);
    }
    const handlePinChange = (e: Event) => {
      const detail = (e as CustomEvent<PinDeliveryInfo>).detail;
      if (detail) {
        setPincode(detail.pincode);
        setPinInfo(detail);
        setPinError(null);
      }
    };
    window.addEventListener("pincode-change", handlePinChange);
    return () => window.removeEventListener("pincode-change", handlePinChange);
  }, []);

  const handleCopyOem = () => {
    navigator.clipboard.writeText(part.oem);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCheckPincode = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsCheckingPin(true);
    setPinError(null);
    const { data, error } = await checkDeliveryPincode(pincode);
    setIsCheckingPin(false);
    if (error || !data) {
      setPinInfo(null);
      setPinError(error || "Please enter a valid 6-digit Indian PIN code.");
    } else {
      setPinInfo(data);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Title block */}
      <div>
        <span className="mb-4 block h-px w-12 bg-heritage" aria-hidden />
        <button
          onClick={handleCopyOem}
          className="inline-flex cursor-pointer items-center gap-1.5 text-[12.5px] text-mute transition-colors hover:text-ink"
          title="Click to copy OEM part number"
        >
          <span>OEM #{part.oem}</span>
          {copied ? (
            <Check className="size-3 text-stock" strokeWidth={1.75} />
          ) : (
            <Copy className="size-3" strokeWidth={1.5} />
          )}
        </button>

        <h1
          className="mt-2 text-balance text-[26px] font-medium --font-fraunces leading-[1.12] tracking-[-0.02em] text-ink md:text-[32px]"
        >
          {part.name}
        </h1>
        <p className="mt-2 text-[14px] text-mute">{part.sub}</p>
        <p className="mt-3 max-w-[62ch] text-[14px] leading-[1.7] text-ink/70">{part.description}</p>
      </div>

      {/* Guaranteed fitment */}
      <p className="flex items-center gap-2 text-[13.5px] text-stock">
        <ShieldCheck className="size-4 shrink-0" strokeWidth={1.5} />
        <span className="font-medium">{part.matchedBike.name} 100% fit</span>
      </p>

      {/* Pricing */}
      <div className="border-y border-line py-4">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="font-price text-[34px] font-bold leading-none tracking-tight text-ink">
            {inr(part.price)}
          </span>
          <span className="font-price text-[15px] font-bold text-mute line-through">{inr(part.mrp)}</span>
          <span className="text-[13px] text-stock">
            {part.discountPct}% off, save <span className="font-price font-bold">{inr(part.saveAmount)}</span>
          </span>
        </div>
        <p className="mt-1.5 text-[12px] leading-5 text-mute">
          {part.taxNote}{" "}
          <span className="text-mute/80">
            (Incl. 18% GST: <span className="font-price font-bold">{inr(part.gstAmount)}</span>)
          </span>
        </p>
      </div>

      {/* Actions */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center gap-3">
          {/* Quantity */}
          <div className="flex h-12 items-center rounded-control border border-line bg-canvas px-1.5">
            <button
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              className="grid size-8 cursor-pointer place-items-center rounded text-mute transition-colors hover:bg-well hover:text-ink"
              aria-label="Decrease quantity"
            >
              <Minus className="size-4" strokeWidth={1.5} />
            </button>
            <span className="w-8 text-center text-[15px] font-medium text-ink">{qty}</span>
            <button
              onClick={() => setQty((q) => q + 1)}
              className="grid size-8 cursor-pointer place-items-center rounded text-mute transition-colors hover:bg-well hover:text-ink"
              aria-label="Increase quantity"
            >
              <Plus className="size-4" strokeWidth={1.5} />
            </button>
          </div>

          {/* Add to bag */}
          <button
            onClick={() =>
              add(
                {
                  id: part.id,
                  name: part.name,
                  price: part.price,
                  img: part.img,
                  oem: part.oem,
                  subtext: part.matchedBike?.name ? `Fits ${part.matchedBike.name}` : undefined,
                },
                qty
              )
            }
            className={`inline-flex h-12 flex-1 cursor-pointer items-center justify-center gap-2 rounded-control text-[14.5px] font-medium transition-colors ${
              inCart ? "bg-stock text-white hover:bg-stock/90" : "btn-primary"
            }`}
          >
            {inCart ? (
              <>
                <Check className="size-4" />
                <span>
                  In cart ({qtyInCart}) · Add +{qty} (<span className="font-price font-bold">{inr(part.price * qty)}</span>)
                </span>
              </>
            ) : (
              <>
                <ShoppingBag className="size-4" strokeWidth={1.5} />
                <span>
                  Add to bag · <span className="font-price font-bold">{inr(part.price * qty)}</span>
                </span>
              </>
            )}
          </button>
        </div>

        {/* Wishlist */}
        <WishlistButton productId={part.id} size="lg" className="h-11 w-full rounded-control" />

        {/* Express checkout */}
        <button
          onClick={() => {
            add(
              {
                id: part.id,
                name: part.name,
                price: part.price,
                img: part.img,
                oem: part.oem,
                subtext: part.matchedBike?.name ? `Fits ${part.matchedBike.name}` : undefined,
              },
              qty
            );
          }}
          className="btn-secondary flex h-11 w-full cursor-pointer items-center justify-center gap-2 text-[13.5px]"
        >
          <Zap className="size-4 text-heritage" strokeWidth={1.5} />
          <span>{inCart ? "Proceed to checkout" : "Express checkout (UPI / Card)"}</span>
        </button>
      </div>

      {/* Verification note */}
      <div className="space-y-1.5 border-l-2 border-heritage pl-3.5 text-[12.5px]">
        <p className="font-medium text-ink">Please verify before ordering</p>
        <p className="leading-relaxed text-mute">
          Confirm the part number/OEM, model and compatibility before ordering. Orders are subject to our
          cancellation &amp; return policy.
        </p>
        <Link
          href="/guides"
          className="inline-block text-ink underline decoration-heritage decoration-1 underline-offset-4 transition-colors hover:text-mute"
        >
          Cancellation, return &amp; warranty policy
        </Link>
      </div>

      {/* Pincode & delivery */}
      <div className="space-y-2.5 rounded-card border border-line bg-canvas p-3.5">
        <span className="flex items-center gap-1.5 text-[13px] font-medium text-ink">
          <MapPin className="size-3.5 text-heritage" strokeWidth={1.5} />
          <span>Estimated delivery</span>
        </span>

        <form onSubmit={handleCheckPincode} className="flex gap-2">
          <input
            type="text"
            inputMode="numeric"
            value={pincode}
            maxLength={6}
            onChange={(e) => {
              setPincode(e.target.value.replace(/\D/g, ""));
              if (pinError) setPinError(null);
            }}
            placeholder="Enter 6-digit PIN code"
            className="field h-10 flex-1 rounded-control pl-3 pr-3 text-[13px]"
          />
          <button
            type="submit"
            disabled={isCheckingPin}
            className="btn-secondary h-10 cursor-pointer px-4 text-[13px] disabled:opacity-50"
          >
            {isCheckingPin ? "Checking..." : "Check"}
          </button>
        </form>

        {pinError && <p className="pt-0.5 text-[12.5px] text-danger">{pinError}</p>}

        {!pinError && pinInfo ? (
          <div className="flex items-start gap-2 pt-1 text-[12.5px] text-ink/90">
            <Truck className="mt-0.5 size-4 shrink-0 text-stock" strokeWidth={1.5} />
            <div>
              <p className="font-medium text-stock">
                {pinInfo.deliveryType} to {pinInfo.city}, {pinInfo.state}{" "}
                {pinInfo.eta === "Tomorrow" ? (
                  <>
                    by <strong>Tomorrow</strong>
                  </>
                ) : (
                  <>
                    in <strong>{pinInfo.eta}</strong>
                  </>
                )}
              </p>
              <p className="mt-0.5 text-[11.5px] text-mute">
                PIN {pinInfo.pincode} verified · Tracked courier dispatch
              </p>
            </div>
          </div>
        ) : !pinError ? (
          <p className="text-[12px] text-mute">Enter your PIN code to check the delivery estimate.</p>
        ) : null}
      </div>

      {/* Trust pillars */}
      <div className="grid grid-cols-3 gap-3 border-t border-line pt-4 text-center">
        <div>
          <ShieldCheck className="mx-auto size-4 text-heritage" strokeWidth={1.5} />
          <p className="mt-1.5 text-[12px] font-medium text-ink">100% genuine</p>
          <p className="text-[11px] text-mute">OEM direct</p>
        </div>
        <div>
          <RotateCcw className="mx-auto size-4 text-heritage" strokeWidth={1.5} />
          <p className="mt-1.5 text-[12px] font-medium text-ink">Warranty cover</p>
          <p className="text-[11px] text-mute">Read policy carefully</p>
        </div>
        <div>
          <Truck className="mx-auto size-4 text-heritage" strokeWidth={1.5} />
          <p className="mt-1.5 text-[12px] font-medium text-ink">Priority delivery</p>
          <p className="text-[11px] text-mute">via Delhivery Express</p>
        </div>
      </div>
    </div>
  );
}