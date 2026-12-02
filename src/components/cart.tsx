"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  X,
  Plus,
  Minus,
  Trash2,
  ArrowRight,
  ShieldCheck,
  ShoppingBag,
  Truck,
  MapPin,
  Check,
  CheckCircle2,
  ExternalLink,
} from "lucide-react";
import { inr } from "@/lib/data";
import { PartOemBadge } from "@/components/ui/part-oem-badge";
import {
  PinDeliveryInfo,
  checkDeliveryPincode,
  getSavedDeliveryPin,
} from "@/lib/pincode-client";

export type CartLine = {
  id: string;
  name: string;
  price: number;
  qty: number;
  img?: string;
  oem?: string;
  subtext?: string;
};

type Ctx = {
  lines: CartLine[];
  count: number;
  subtotal: number;
  last: CartLine | null;
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  add: (p: Omit<CartLine, "qty">, qty?: number) => void;
  remove: (id: string) => void;
  updateQty: (id: string, qty: number) => void;
  clearCart: () => void;
  isInCart: (id?: string) => boolean;
  getItemQty: (id?: string) => number;
};

const CartCtx = createContext<Ctx | null>(null);

const STORAGE_KEY = "royalspares_cart_v1";

const defaultInitialLines: CartLine[] = [];

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [last, setLast] = useState<CartLine | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isHydrated, setIsHydrated] = useState(false);

  // Hydrate cart from localStorage on client mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored !== null) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          // Filter out legacy mock products (p1, p3) or malformed items
          const valid = parsed.filter(
            (item): item is CartLine =>
              Boolean(item) &&
              typeof item === "object" &&
              typeof item.id === "string" &&
              item.id.trim().length > 0 &&
              !(item.id === "p1" && item.name?.includes("Reborn Chain Sprocket")) &&
              !(item.id === "p3" && item.name?.includes("Sherpa 450 Oil Filter")) &&
              typeof item.name === "string" &&
              item.name.trim().length > 0 &&
              typeof item.price === "number" &&
              !isNaN(item.price) &&
              isFinite(item.price) &&
              item.price >= 0 &&
              typeof item.qty === "number" &&
              !isNaN(item.qty) &&
              item.qty > 0
          );
          setLines(valid);
          if (valid.length > 0) {
            setLast(valid[valid.length - 1]);
          } else {
            setLast(null);
            localStorage.removeItem(STORAGE_KEY);
          }
        }
      }
    } catch (e) {
      console.error("Cart hydration failed:", e);
    }
    setIsHydrated(true);
  }, []);

  // Persist cart to localStorage whenever lines change after initial hydration
  useEffect(() => {
    if (!isHydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
    } catch (e) {
      console.error("Failed to persist cart:", e);
    }
  }, [lines, isHydrated]);

  // Synchronize cart across multiple open tabs/windows
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) {
            setLines(parsed);
            if (parsed.length > 0) {
              setLast(parsed[parsed.length - 1]);
            } else {
              setLast(null);
            }
          }
        } catch {
          // ignore parsing error from other tabs
        }
      }
    };

    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, []);

  const add = useCallback((p: Omit<CartLine, "qty">, qty: number = 1) => {
    if (!p || typeof p !== "object") return;
    const safeId = typeof p.id === "string" ? p.id.trim() : "";
    const safeName = typeof p.name === "string" ? p.name.trim() : "";
    const safePrice =
      typeof p.price === "number" && !isNaN(p.price) && isFinite(p.price)
        ? Math.max(0, p.price)
        : 0;

    // Validate ID and Name: only genuine items are accepted
    if (!safeId || !safeName) {
      console.warn("Invalid product passed to cart add:", p);
      return;
    }

    const safeQty =
      typeof qty === "number" && !isNaN(qty) && isFinite(qty)
        ? Math.min(99, Math.max(1, Math.floor(qty)))
        : 1;

    const validatedItem: Omit<CartLine, "qty"> = {
      id: safeId,
      name: safeName,
      price: safePrice,
      img: typeof p.img === "string" && p.img.trim().length > 0 ? p.img.trim() : undefined,
      oem: typeof p.oem === "string" && p.oem.trim().length > 0 ? p.oem.trim() : undefined,
      subtext: typeof p.subtext === "string" && p.subtext.trim().length > 0 ? p.subtext.trim() : undefined,
    };

    setLines((prev) => {
      const hit = prev.find((l) => l.id === safeId);
      let next: CartLine[];
      if (hit) {
        next = prev.map((l) =>
          l.id === safeId ? { ...l, qty: Math.min(99, l.qty + safeQty) } : l
        );
      } else {
        next = [...prev, { ...validatedItem, qty: safeQty }];
      }
      const item = next.find((l) => l.id === safeId) ?? null;
      setLast(item);
      return next;
    });
    setIsOpen(true);
  }, []);

  const remove = useCallback((id: string) => {
    setLines((prev) => {
      const next = prev.filter((l) => l.id !== id);
      setLast((curr) => (curr?.id === id ? next[next.length - 1] ?? null : curr));
      return next;
    });
  }, []);

  const updateQty = useCallback((id: string, qty: number) => {
    if (!id) return;
    const cleanQty = typeof qty === "number" && !isNaN(qty) && isFinite(qty) ? Math.floor(qty) : 0;
    setLines((prev) => {
      if (cleanQty <= 0) {
        const next = prev.filter((l) => l.id !== id);
        setLast((curr) => (curr?.id === id ? next[next.length - 1] ?? null : curr));
        return next;
      }
      return prev.map((l) => (l.id === id ? { ...l, qty: Math.min(99, cleanQty) } : l));
    });
  }, []);

  const clearCart = useCallback(() => {
    setLines([]);
    setLast(null);
  }, []);

  const isInCart = useCallback(
    (id?: string) => {
      if (!id) return false;
      return lines.some((l) => l.id === id);
    },
    [lines]
  );

  const getItemQty = useCallback(
    (id?: string) => {
      if (!id) return 0;
      const found = lines.find((l) => l.id === id);
      return found ? found.qty : 0;
    },
    [lines]
  );

  const subtotal = useMemo(() => lines.reduce((s, l) => s + l.price * l.qty, 0), [lines]);
  const count = useMemo(() => lines.reduce((s, l) => s + l.qty, 0), [lines]);

  const value = useMemo(
    () => ({
      lines,
      count,
      subtotal,
      last,
      isOpen,
      setIsOpen,
      add,
      remove,
      updateQty,
      clearCart,
      isInCart,
      getItemQty,
    }),
    [lines, count, subtotal, last, isOpen, add, remove, updateQty, clearCart, isInCart, getItemQty]
  );

  return (
    <CartCtx.Provider value={value}>
      {children}
      <CartDrawer />
    </CartCtx.Provider>
  );
}

export function useCart() {
  const c = useContext(CartCtx);
  if (!c) throw new Error("useCart must be used inside CartProvider");
  return c;
}

export function CartDrawer() {
  const { lines, count, subtotal, isOpen, setIsOpen, remove, updateQty } = useCart();
  const router = useRouter();
  const [mobilePin, setMobilePin] = useState("");
  const [pinInfo, setPinInfo] = useState<PinDeliveryInfo | null>(null);
  const [pinError, setPinError] = useState<string | null>(null);
  const [isCheckingPin, setIsCheckingPin] = useState(false);

  useEffect(() => {
    const saved = getSavedDeliveryPin();
    if (saved) {
      setMobilePin(saved.pincode);
      setPinInfo(saved);
    }
    const handlePinChange = (e: Event) => {
      const detail = (e as CustomEvent<PinDeliveryInfo>).detail;
      if (detail) {
        setMobilePin(detail.pincode);
        setPinInfo(detail);
        setPinError(null);
      }
    };
    window.addEventListener("pincode-change", handlePinChange);
    return () => window.removeEventListener("pincode-change", handlePinChange);
  }, []);

  const handleVerifyMobilePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsCheckingPin(true);
    setPinError(null);
    const { data, error } = await checkDeliveryPincode(mobilePin);
    setIsCheckingPin(false);
    if (error || !data) {
      setPinInfo(null);
      setPinError(error || "Invalid PIN code");
    } else {
      setPinInfo(data);
    }
  };

  if (!isOpen) return null;

  const shippingCost = subtotal > 999 ? 0 : 50;
  const totalPayable = subtotal + shippingCost;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden" role="dialog" aria-modal="true">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-ink/40 backdrop-blur-sm transition-opacity"
        onClick={() => setIsOpen(false)}
      />

      {/* ======================================================== */}
      {/* 1. MOBILE BREAKPOINT (< 768px): Exact Bottom Sheet Drawer */}
      {/* ======================================================== */}
      <div className="md:hidden fixed inset-x-0 bottom-0 z-50 max-h-[90vh] bg-canvas rounded-t-[24px] border-t border-line shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-bottom duration-200">
        {/* Grab Handle */}
        <div className="w-12 h-1.5 rounded-full bg-line mx-auto mt-3 mb-1" />

        {/* Sheet Header */}
        <div className="flex items-center justify-between border-b border-line px-5 py-3">
          <div className="flex items-center gap-2">
            <h2 className="text-[17px] font-bold text-ink">Shopping Bag</h2>
            <span className="rounded-full bg-well border border-line px-2 py-0.5 text-[11px] font-medium text-mute">
              {count} {count === 1 ? "Part" : "Parts"}
            </span>
          </div>

          <button
            onClick={() => setIsOpen(false)}
            className="grid size-8 place-items-center rounded-full bg-well text-mute hover:text-ink transition-colors cursor-pointer"
            aria-label="Close cart"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Sheet Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2.5">
          {lines.length === 0 ? (
            <div className="py-12 text-center">
              <ShoppingBag className="mx-auto size-10 text-mute/50 mb-2" />
              <p className="text-[14px] font-semibold text-ink">Your bag is empty</p>
              <p className="text-[12px] text-mute mt-1">Browse OEM components to add genuine spares.</p>
            </div>
          ) : (
            lines.map((item) => (
              <div
                key={item.id}
                className="rounded-card border border-line bg-canvas overflow-hidden shadow-sm flex items-stretch"
              >
                {/* Left Side: Full-height Image */}
                <Link
                  href={`/parts/${item.id}`}
                  onClick={() => setIsOpen(false)}
                  className="relative w-24 shrink-0 bg-well/40 border-r border-line/60 p-2 flex items-center justify-center overflow-hidden"
                >
                  {item.img ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={item.img}
                      alt={item.name}
                      className="h-full w-full max-h-24 object-contain"
                    />
                  ) : (
                    <PartOemBadge oem={item.oem} size="sm" />
                  )}
                </Link>

                {/* Right Side: OEM, Name, Subtext, Price + Qty */}
                <div className="flex-1 min-w-0 p-2.5 flex flex-col justify-between gap-1.5">
                  <div className="space-y-0.5">
                    <div className="flex items-center justify-between gap-1">
                      {item.oem ? (
                        <span className="part-ref text-[11px] truncate">
                          OEM #{item.oem}
                        </span>
                      ) : (
                        <span />
                      )}
                      <button
                        onClick={() => remove(item.id)}
                        className="text-mute hover:text-danger p-0.5 shrink-0 cursor-pointer"
                        aria-label={`Remove ${item.name}`}
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>

                    <Link
                      href={`/parts/${item.id}`}
                      onClick={() => setIsOpen(false)}
                      className="block"
                    >
                      <h4 className="text-[14px] font-semibold text-ink line-clamp-2 leading-snug">
                        {item.name}
                      </h4>
                    </Link>

                    <p className="text-[12px] text-mute truncate">
                      {item.subtext || "Genuine Factory OEM Spares"}
                    </p>
                  </div>

                  <div className="pt-1.5 border-t border-line/60 flex items-center justify-between gap-2">
                    <span className="text-[15px] font-bold text-ink">
                      {inr(item.price * item.qty)}
                    </span>

                    <div className="flex items-center rounded-control border border-line bg-canvas">
                      <button
                        onClick={() => updateQty(item.id, item.qty - 1)}
                        className="size-7 grid place-items-center text-mute hover:text-ink cursor-pointer"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="size-3" />
                      </button>
                      <span className="w-6 text-center text-[12px] font-semibold text-ink">
                        {item.qty}
                      </span>
                      <button
                        onClick={() => updateQty(item.id, item.qty + 1)}
                        className="size-7 grid place-items-center text-mute hover:text-ink cursor-pointer"
                        aria-label="Increase quantity"
                      >
                        <Plus className="size-3" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}

          {/* Mobile PIN Code Dispatch Checker */}
          <div className="rounded-card border border-line bg-canvas p-3.5 space-y-2">
            <span className="text-[12px] font-medium text-mute block">
              Check delivery estimate by PIN code
            </span>
            <form onSubmit={handleVerifyMobilePin} className="flex items-center gap-2">
              <div className="relative flex-1">
                <MapPin className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-mute" />
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={mobilePin}
                  onChange={(e) => {
                    setMobilePin(e.target.value.replace(/\D/g, ""));
                    if (pinError) setPinError(null);
                  }}
                  className="field h-8 pl-8 text-[12px]"
                  placeholder="Enter 6-digit PIN code"
                />
              </div>
              <button
                type="submit"
                disabled={isCheckingPin}
                className="btn-secondary h-8 px-3 text-[11px] font-medium cursor-pointer disabled:opacity-50"
              >
                {isCheckingPin ? "Checking..." : "Verify"}
              </button>
            </form>

            {pinError && (
              <p className="text-[11px] text-danger mt-1 font-medium">{pinError}</p>
            )}

            {!pinError && pinInfo && (
              <p className="text-[11px] text-stock flex items-center gap-1.5 mt-1 font-medium">
                <Truck className="size-3.5 shrink-0" />
                <span>
                  {pinInfo.deliveryType} to {pinInfo.city}, {pinInfo.state}{" "}
                  {pinInfo.eta === "Tomorrow" ? (
                    <>by <strong>Tomorrow</strong></>
                  ) : (
                    <>in <strong>{pinInfo.eta}</strong></>
                  )}
                </span>
              </p>
            )}
          </div>

          {/* Price Breakdown */}
          <div className="space-y-1.5 text-[12px] text-mute border-t border-line/70 pt-3">
            <div className="flex justify-between">
              <span>Subtotal:</span>
              <span className="text-ink font-semibold">{inr(subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span>Standard Delivery:</span>
              <span>
                {shippingCost === 0 ? (
                  <span className="text-stock font-bold">FREE (Above ₹999)</span>
                ) : (
                  <span className="font-semibold">Calculated at Checkout</span>
                )}
              </span>
            </div>
            <div className="flex justify-between items-baseline pt-2 border-t border-line text-ink">
              <span className="font-sans font-semibold text-[14px]">Total Payable:</span>
              <div className="text-right">
                <span className="text-xl font-bold text-ink">{inr(totalPayable)}</span>
                <span className="block text-[10px] text-mute">Includes GST</span>
              </div>
            </div>
          </div>
        </div>

        {/* Sheet Footer Checkout Button */}
        <div className="border-t border-line p-4 bg-canvas space-y-2">
          <button
            onClick={() => {
              setIsOpen(false);
              router.push("/cart");
            }}
            disabled={lines.length === 0}
            className="btn-primary w-full h-11 text-[13px] font-semibold gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <span>Proceed to Checkout Page</span>
            <ArrowRight className="size-4" />
          </button>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 2. TABLET & DESKTOP (>= 768px): Side Drawer Slide-over */}
      {/* ======================================================== */}
      <div className="hidden md:flex fixed inset-y-0 right-0 max-w-full pl-10">
        <div className="w-screen max-w-md bg-canvas shadow-2xl flex flex-col border-l border-line">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <div className="flex items-center gap-2">
              <ShoppingBag className="size-5 text-heritage" />
              <h2 className="text-[16px] font-semibold tracking-tight">Shopping Bag ({count})</h2>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="grid size-8 place-items-center rounded-control hover:bg-well transition-colors text-mute hover:text-ink cursor-pointer"
              aria-label="Close cart"
            >
              <X className="size-4" />
            </button>
          </div>

          {/* List */}
          <div className="flex-1 overflow-y-auto p-5 space-y-3.5">
            {lines.length === 0 ? (
              <div className="py-16 text-center">
                <ShoppingBag className="mx-auto size-10 text-mute/50 mb-3" />
                <p className="text-[14px] font-medium text-ink">Your bag is empty</p>
                <p className="text-[12px] text-mute mt-1">Browse motorcycle spares and add OEM parts to bag.</p>
              </div>
            ) : (
              lines.map((item) => (
                <div key={item.id} className="flex gap-3 rounded-card border border-line bg-offset p-3">
                  <div className="size-16 shrink-0 rounded-control bg-canvas border border-line overflow-hidden grid place-items-center p-1">
                    {item.img ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={item.img}
                        alt={item.name}
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <PartOemBadge oem={item.oem} size="sm" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-1">
                      <h4 className="text-[13px] font-semibold text-ink line-clamp-1">{item.name}</h4>
                      <button
                        onClick={() => remove(item.id)}
                        className="text-mute hover:text-danger p-0.5 cursor-pointer"
                        aria-label={`Remove ${item.name}`}
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                    {item.oem && <p className="text-[10px] text-mute mt-0.5">OEM #{item.oem}</p>}
                    <div className="mt-2 flex items-center justify-between">
                      <div className="flex items-center rounded-lg border border-line bg-canvas">
                        <button
                          onClick={() => updateQty(item.id, item.qty - 1)}
                          className="grid size-6 place-items-center text-mute hover:text-ink cursor-pointer"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="size-3" />
                        </button>
                        <span className="w-6 text-center text-[12px] font-medium">{item.qty}</span>
                        <button
                          onClick={() => updateQty(item.id, item.qty + 1)}
                          className="grid size-6 place-items-center text-mute hover:text-ink cursor-pointer"
                          aria-label="Increase quantity"
                        >
                          <Plus className="size-3" />
                        </button>
                      </div>
                      <span className="font-semibold text-[14px]">{inr(item.price * item.qty)}</span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Desktop/Tablet Drawer Footer */}
          {lines.length > 0 && (
            <div className="border-t border-line bg-offset p-5 space-y-3">
              <div className="flex items-center justify-between text-[13px] text-mute">
                <span>Subtotal (Incl. GST)</span>
                <span className="font-semibold text-ink text-[16px]">{inr(subtotal)}</span>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-stock font-medium">
                <Truck className="size-3.5" />
                <span>Express dispatch via Delhivery Express Courier</span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => {
                    setIsOpen(false);
                    router.push("/cart");
                  }}
                  className="btn-secondary h-11 text-[13px] font-medium cursor-pointer"
                >
                  View Full Bag
                </button>
                <button
                  onClick={() => {
                    setIsOpen(false);
                    router.push("/cart");
                  }}
                  className="btn-primary h-11 text-[13px] font-medium gap-1 cursor-pointer"
                >
                  <span>Checkout</span>
                  <ArrowRight className="size-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
