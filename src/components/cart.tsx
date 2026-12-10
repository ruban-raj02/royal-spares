"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { X, Plus, Minus, Trash2, ArrowRight, ShoppingBag, Truck, MapPin, Check } from "lucide-react";
import { inr } from "@/lib/data";
import { resolveProductImage } from "@/lib/product-images";
import { PartOemBadge } from "@/components/ui/part-oem-badge";
import {
  PinDeliveryInfo,
  checkDeliveryPincode,
  getSavedDeliveryPin,
} from "@/lib/pincode-client";

/* ------------------------------------------------------------------ */
/* Config                                                              */
/* ------------------------------------------------------------------ */

const STORAGE_KEY = "royalspares_cart_v1";
export const FREE_SHIPPING_MIN = 999;
export const MAX_QTY = 99;
/** Used for the Delhivery weight when a line has no weightG. */
export const DEFAULT_WEIGHT_G = 500;
/** Change this if you add a dedicated /checkout route. */
const CHECKOUT_HREF = "/cart";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export type CartLine = {
  id: string;
  name: string;
  price: number;
  qty: number;
  img?: string;
  oem?: string;
  subtext?: string;
  /** Optional list price. Drives the strike-through and "You save" line. */
  mrp?: number;
  /** Optional unit weight in grams. Drives the Delhivery quote. */
  weightG?: number;
};

type Ctx = {
  lines: CartLine[];
  count: number;
  subtotal: number;
  last: CartLine | null;
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  /** Pass { openDrawer: false } when adding from a page that already shows the bag. */
  add: (p: Omit<CartLine, "qty">, qty?: number, opts?: { openDrawer?: boolean }) => void;
  remove: (id: string) => void;
  updateQty: (id: string, qty: number) => void;
  clearCart: () => void;
  isInCart: (id?: string) => boolean;
  getItemQty: (id?: string) => number;
};

const CartCtx = createContext<Ctx | null>(null);

/* ------------------------------------------------------------------ */
/* Validation (shared by hydration and cross-tab sync)                 */
/* ------------------------------------------------------------------ */

const isNum = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);

function sanitizeLines(raw: unknown): CartLine[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (item): item is CartLine =>
      Boolean(item) &&
      typeof item === "object" &&
      typeof item.id === "string" &&
      item.id.trim().length > 0 &&
      // Legacy mock products
      !(item.id === "p1" && item.name?.includes("Reborn Chain Sprocket")) &&
      !(item.id === "p3" && item.name?.includes("Sherpa 450 Oil Filter")) &&
      typeof item.name === "string" &&
      item.name.trim().length > 0 &&
      isNum(item.price) &&
      item.price >= 0 &&
      isNum(item.qty) &&
      item.qty > 0
  );
}

/* ------------------------------------------------------------------ */
/* Provider                                                            */
/* ------------------------------------------------------------------ */

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [lastId, setLastId] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isHydrated, setIsHydrated] = useState(false);

  // Hydrate from localStorage on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored !== null) {
        const valid = sanitizeLines(JSON.parse(stored));
        setLines(valid);
        if (valid.length === 0) localStorage.removeItem(STORAGE_KEY);
      }
    } catch (e) {
      console.error("Cart hydration failed:", e);
    }
    setIsHydrated(true);
  }, []);

  // Persist after hydration
  useEffect(() => {
    if (!isHydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
    } catch (e) {
      console.error("Failed to persist cart:", e);
    }
  }, [lines, isHydrated]);

  // Cross-tab sync. Fires only in other tabs, and now handles clears and validates.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      // key === null means localStorage.clear()
      if (e.key !== null && e.key !== STORAGE_KEY) return;
      if (e.newValue === null) {
        setLines([]);
        return;
      }
      try {
        setLines(sanitizeLines(JSON.parse(e.newValue)));
      } catch {
        // ignore malformed data from other tabs
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const add = useCallback((p: Omit<CartLine, "qty">, qty: number = 1, opts?: { openDrawer?: boolean }) => {
    if (!p || typeof p !== "object") return;
    const id = typeof p.id === "string" ? p.id.trim() : "";
    const name = typeof p.name === "string" ? p.name.trim() : "";
    if (!id || !name) {
      console.warn("Invalid product passed to cart add:", p);
      return;
    }
    const price = isNum(p.price) ? Math.max(0, p.price) : 0;
    const safeQty = isNum(qty) ? Math.min(MAX_QTY, Math.max(1, Math.floor(qty))) : 1;
    const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined);

    const item: Omit<CartLine, "qty"> = {
      id,
      name,
      price,
      img: text(p.img),
      oem: text(p.oem),
      subtext: text(p.subtext),
      mrp: isNum(p.mrp) && p.mrp > price ? p.mrp : undefined,
      weightG: isNum(p.weightG) && p.weightG > 0 ? Math.round(p.weightG) : undefined,
    };

    setLines((prev) =>
      prev.some((l) => l.id === id)
        ? prev.map((l) => (l.id === id ? { ...l, qty: Math.min(MAX_QTY, l.qty + safeQty) } : l))
        : [...prev, { ...item, qty: safeQty }]
    );
    setLastId(id);
    if (opts?.openDrawer !== false) setIsOpen(true);
  }, []);

  const remove = useCallback((id: string) => {
    setLines((prev) => prev.filter((l) => l.id !== id));
  }, []);

  const updateQty = useCallback((id: string, qty: number) => {
    if (!id) return;
    const clean = isNum(qty) ? Math.floor(qty) : 0;
    setLines((prev) =>
      clean <= 0
        ? prev.filter((l) => l.id !== id)
        : prev.map((l) => (l.id === id ? { ...l, qty: Math.min(MAX_QTY, clean) } : l))
    );
  }, []);

  const clearCart = useCallback(() => {
    setLines([]);
    setLastId(null);
  }, []);

  const isInCart = useCallback((id?: string) => !!id && lines.some((l) => l.id === id), [lines]);
  const getItemQty = useCallback(
    (id?: string) => (id ? lines.find((l) => l.id === id)?.qty ?? 0 : 0),
    [lines]
  );

  const subtotal = useMemo(() => lines.reduce((s, l) => s + l.price * l.qty, 0), [lines]);
  const count = useMemo(() => lines.reduce((s, l) => s + l.qty, 0), [lines]);
  // Derived, so no setState inside updaters (safe under StrictMode)
  const last = useMemo(
    () => lines.find((l) => l.id === lastId) ?? lines[lines.length - 1] ?? null,
    [lines, lastId]
  );

  const value = useMemo(
    () => ({
      lines, count, subtotal, last, isOpen, setIsOpen,
      add, remove, updateQty, clearCart, isInCart, getItemQty,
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

/* ------------------------------------------------------------------ */
/* Delhivery shipping quote (calls /api/shipping/rate, India only)      */
/* ------------------------------------------------------------------ */

export type ShippingQuote =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; charge: number; estimated: boolean }
  | { status: "error"; message: string };

export function useShippingQuote({
  pincode,
  grams,
  enabled,
}: {
  pincode: string | null;
  grams: number;
  enabled: boolean;
}): ShippingQuote {
  const [quote, setQuote] = useState<ShippingQuote>({ status: "idle" });

  useEffect(() => {
    if (!enabled || !pincode || !/^[1-9]\d{5}$/.test(pincode) || grams < 1) {
      setQuote({ status: "idle" });
      return;
    }
    const ctrl = new AbortController();
    setQuote({ status: "loading" });

    // Small debounce so rapid quantity taps make one request
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/shipping/rate?pin=${pincode}&grams=${grams}`, {
          signal: ctrl.signal,
        });
        const json = await res.json();
        if (!res.ok || !isNum(json.charge)) {
          throw new Error(json?.error || "Could not calculate delivery charge.");
        }
        setQuote({ status: "ready", charge: json.charge, estimated: Boolean(json.estimated) });
      } catch (e) {
        if (ctrl.signal.aborted) return;
        setQuote({
          status: "error",
          message: e instanceof Error ? e.message : "Could not calculate delivery charge.",
        });
      }
    }, 300);

    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [enabled, pincode, grams]);

  return quote;
}

/* ------------------------------------------------------------------ */
/* Drawer pieces                                                       */
/* ------------------------------------------------------------------ */

export function FreeShippingBar({ subtotal }: { subtotal: number }) {
  const reached = subtotal >= FREE_SHIPPING_MIN;
  const pct = Math.min(100, Math.round((subtotal / FREE_SHIPPING_MIN) * 100));
  return (
    <div className="rounded-card border border-line bg-well/50 px-3.5 py-3">
      <p className="flex items-center gap-1.5 text-[12.5px] text-ink">
        {reached ? (
          <>
            <Check className="size-3.5 text-stock" strokeWidth={2} aria-hidden />
            <span>Delivery is free on this order</span>
          </>
        ) : (
          <>
            <Truck className="size-3.5 text-heritage" strokeWidth={1.5} aria-hidden />
            <span>
              Add <strong className="font-price font-bold">{inr(FREE_SHIPPING_MIN - subtotal)}</strong> more for free delivery
            </span>
          </>
        )}
      </p>
      <div
        className="mt-2 h-1 overflow-hidden rounded-full bg-line"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={FREE_SHIPPING_MIN}
        aria-valuenow={Math.min(subtotal, FREE_SHIPPING_MIN)}
        aria-label="Progress toward free delivery"
      >
        <div
          className={`h-full rounded-full transition-[width] duration-300 ${reached ? "bg-stock" : "bg-heritage"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function CartItem({
  item,
  onNavigate,
  onRemove,
  onQty,
}: {
  item: CartLine;
  onNavigate: () => void;
  onRemove: (item: CartLine) => void;
  onQty: (id: string, qty: number) => void;
}) {
  const hasMrp = typeof item.mrp === "number" && item.mrp > item.price;
  const imgSrc = resolveProductImage(item.name, item.img || "");
  return (
    <li className="flex gap-3 rounded-card border border-line bg-canvas p-3">
      <Link
        href={`/parts/${item.id}`}
        onClick={onNavigate}
        className="grid size-22 shrink-0 place-items-center overflow-hidden rounded-control border border-line/70 bg-white"
      >
        {imgSrc ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img src={imgSrc} alt={item.name} className="h-full w-full scale-[1.12] object-contain" />
        ) : (
          <PartOemBadge oem={item.oem} size="sm" />
        )}
      </Link>

      <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
        <div className="min-w-0">
          {item.oem && <span className="part-ref inline-block max-w-full truncate align-top text-[11px]">OEM #{item.oem}</span>}
          <Link href={`/parts/${item.id}`} onClick={onNavigate} className="block">
            <h3 className="line-clamp-2 text-[14px] font-medium leading-snug text-ink">{item.name}</h3>
          </Link>
          <p className="mt-0.5 truncate text-[12px] text-mute">
            {item.subtext || "Genuine factory OEM spare"}
          </p>
        </div>

        <div className="flex items-end justify-between gap-2">
          <div className="flex items-center rounded-control border border-line bg-canvas">
            <button
              type="button"
              onClick={() => (item.qty <= 1 ? onRemove(item) : onQty(item.id, item.qty - 1))}
              className="grid size-9 cursor-pointer place-items-center text-mute transition-colors hover:text-ink"
              aria-label={item.qty <= 1 ? `Remove ${item.name}` : "Decrease quantity"}
            >
              {item.qty <= 1 ? <Trash2 className="size-3.5" /> : <Minus className="size-3.5" />}
            </button>
            <span className="w-7 text-center text-[13px] font-medium tabular-nums text-ink" aria-live="polite">
              {item.qty}
            </span>
            <button
              type="button"
              onClick={() => onQty(item.id, item.qty + 1)}
              disabled={item.qty >= MAX_QTY}
              className="grid size-9 cursor-pointer place-items-center text-mute transition-colors hover:text-ink disabled:cursor-not-allowed disabled:opacity-35"
              aria-label="Increase quantity"
            >
              <Plus className="size-3.5" />
            </button>
          </div>

          <div className="text-right">
            {hasMrp && (
              <span className="block font-price text-[11.5px] font-bold text-mute line-through">
                {inr((item.mrp as number) * item.qty)}
              </span>
            )}
            <span className="block font-price text-[17px] font-bold leading-5 text-ink">
              {inr(item.price * item.qty)}
            </span>
            {item.qty > 1 && (
              <span className="block text-[11px] text-mute">
                <span className="font-price font-bold">{inr(item.price)}</span> each
              </span>
            )}
          </div>
        </div>
      </div>
    </li>
  );
}

function PinChecker({
  pin,
  pinInfo,
  error,
  checking,
  inputRef,
  onChange,
  onSubmit,
}: {
  pin: string;
  pinInfo: PinDeliveryInfo | null;
  error: string | null;
  checking: boolean;
  inputRef: React.RefObject<HTMLInputElement | null>;
  onChange: (v: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}) {
  return (
    <div className="rounded-card border border-line bg-canvas p-3.5">
      <form onSubmit={onSubmit} className="flex items-center gap-2">
        <label htmlFor="cart-pin" className="sr-only">
          Delivery PIN code
        </label>
        <div className="relative min-w-0 flex-1">
          <MapPin
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-mute"
            strokeWidth={1.5}
            aria-hidden
          />
          <input
            ref={inputRef}
            id="cart-pin"
            type="text"
            inputMode="numeric"
            autoComplete="postal-code"
            maxLength={6}
            value={pin}
            onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))}
            placeholder="Delivery PIN code (India)"
            aria-invalid={!!error}
            aria-describedby="cart-pin-status"
            className="field h-10 w-full pl-9 text-[13.5px]"
          />
        </div>
        <button
          type="submit"
          disabled={checking}
          className="btn-secondary h-10 shrink-0 cursor-pointer px-4 text-[13px] disabled:opacity-50"
        >
          {checking ? "Checking…" : "Check"}
        </button>
      </form>

      <p
        id="cart-pin-status"
        aria-live="polite"
        className={`mt-2 flex min-h-[16px] items-start gap-1.5 text-[12px] leading-[16px] ${
          error ? "text-danger" : "text-stock"
        }`}
      >
        {error ? (
          error
        ) : pinInfo ? (
          <>
            <Truck className="mt-px size-3.5 shrink-0" aria-hidden />
            <span>
              {pinInfo.deliveryType} to {pinInfo.city}, {pinInfo.state}{" "}
              {pinInfo.eta === "Tomorrow" ? (
                <>by <strong className="font-medium">Tomorrow</strong></>
              ) : (
                <>in <strong className="font-medium">{pinInfo.eta}</strong></>
              )}
            </span>
          </>
        ) : (
          <span className="text-mute">Enter your PIN code to see delivery time and charge</span>
        )}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Drawer: bottom sheet on mobile, side panel from md up               */
/* ------------------------------------------------------------------ */

export function CartDrawer() {
  const { lines, count, subtotal, isOpen, setIsOpen, add, remove, updateQty } = useCart();
  const router = useRouter();

  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const pinInputRef = useRef<HTMLInputElement>(null);

  const [pin, setPin] = useState("");
  const [pinInfo, setPinInfo] = useState<PinDeliveryInfo | null>(null);
  const [pinError, setPinError] = useState<string | null>(null);
  const [checkingPin, setCheckingPin] = useState(false);

  const [removed, setRemoved] = useState<CartLine | null>(null);
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Saved PIN + sync with other PIN widgets (hero, product page)
  useEffect(() => {
    const saved = getSavedDeliveryPin();
    if (saved) {
      setPin(saved.pincode);
      setPinInfo(saved);
    }
    const onPinChange = (e: Event) => {
      const detail = (e as CustomEvent<PinDeliveryInfo>).detail;
      if (detail) {
        setPin(detail.pincode);
        setPinInfo(detail);
        setPinError(null);
      }
    };
    window.addEventListener("pincode-change", onPinChange);
    return () => window.removeEventListener("pincode-change", onPinChange);
  }, []);

  // Escape, focus trap, scroll lock, focus restore
  useEffect(() => {
    if (!isOpen) return;
    const prevFocus = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false);
        return;
      }
      if (e.key !== "Tab" || !panelRef.current) return;
      const focusable = panelRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled])'
      );
      if (!focusable.length) return;
      const first = focusable[0];
      const lastEl = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        lastEl.focus();
      } else if (!e.shiftKey && document.activeElement === lastEl) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    closeRef.current?.focus();

    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      prevFocus?.focus?.();
    };
  }, [isOpen, setIsOpen]);

  useEffect(
    () => () => {
      if (undoTimer.current) clearTimeout(undoTimer.current);
    },
    []
  );

  // Shipping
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
    enabled: isOpen && lines.length > 0 && !freeShipping,
  });

  if (!isOpen) return null;

  const shipping: number | null = freeShipping ? 0 : quote.status === "ready" ? quote.charge : null;
  const total = subtotal + (shipping ?? 0);

  const handlePinChange = (v: string) => {
    setPin(v);
    if (pinError) setPinError(null);
    // A verified PIN no longer applies once the user edits it
    if (pinInfo && v !== pinInfo.pincode) setPinInfo(null);
  };

  const handleVerifyPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pin.length !== 6) {
      setPinInfo(null);
      setPinError("Enter a valid 6-digit PIN code");
      return;
    }
    setCheckingPin(true);
    setPinError(null);
    const { data, error } = await checkDeliveryPincode(pin);
    setCheckingPin(false);
    if (error || !data) {
      setPinInfo(null);
      setPinError(error || "Invalid PIN code");
    } else {
      setPinInfo(data);
    }
  };

  const handleRemove = (item: CartLine) => {
    remove(item.id);
    setRemoved(item);
    if (undoTimer.current) clearTimeout(undoTimer.current);
    undoTimer.current = setTimeout(() => setRemoved(null), 6000);
  };

  const handleUndo = () => {
    if (!removed) return;
    const { qty, ...rest } = removed;
    add(rest, qty);
    setRemoved(null);
    if (undoTimer.current) clearTimeout(undoTimer.current);
  };

  const close = () => setIsOpen(false);

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      <div className="absolute inset-0 bg-ink/40 backdrop-blur-sm" onClick={close} aria-hidden />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-title"
        className="absolute inset-x-0 bottom-0 flex max-h-[90dvh] flex-col overflow-hidden rounded-t-[24px] border-t border-line bg-canvas shadow-2xl animate-in duration-200 slide-in-from-bottom motion-reduce:animate-none md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-[440px] md:rounded-none md:border-l md:border-t-0 md:slide-in-from-bottom-0 md:slide-in-from-right"
      >
        <div className="mx-auto mb-1 mt-3 h-1.5 w-12 rounded-full bg-line md:hidden" aria-hidden />

        {/* Header */}
        <div className="flex items-center justify-between border-b border-line px-5 py-3 md:py-4">
          <div className="flex items-center gap-2.5">
            <h2
              id="cart-title"
              className="font-[family-name:var(--font-heading)] text-[20px] leading-6 text-ink"
            >
              Shopping bag
            </h2>
            {count > 0 && (
              <span className="rounded-full border border-line bg-well px-2 py-0.5 text-[11px] font-medium text-mute">
                {count} {count === 1 ? "part" : "parts"}
              </span>
            )}
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={close}
            className="grid size-9 cursor-pointer place-items-center rounded-full bg-well text-mute transition-colors hover:text-ink"
            aria-label="Close bag"
          >
            <X className="size-4" />
          </button>
        </div>

        {lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-8 py-16 text-center">
            <Image
              src="/images/logo.webp"
              alt="RoyalSpares.in – Genuine Royal Enfield spare parts"
              width={453}
              height={229}
              className="mb-4 h-12 w-auto object-contain opacity-85 dark:invert"
            />
            <p className="font-[family-name:var(--font-heading)] text-[18px] text-ink">Your bag is empty</p>
            <p className="mt-1 max-w-[30ch] text-[13px] text-mute">
              Pick your motorcycle and add genuine OEM parts checked for fitment.
            </p>
            <Link href="/parts" onClick={close} className="btn-primary mt-6 h-11 gap-1.5 px-6 text-[13px]">
              Browse spare parts <ArrowRight className="size-4" />
            </Link>
          </div>
        ) : (
          <>
            {/* Scrollable body */}
            <div className="flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-4 md:px-5">
              <FreeShippingBar subtotal={subtotal} />
              <ul className="space-y-3">
                {lines.map((item) => (
                  <CartItem
                    key={item.id}
                    item={item}
                    onNavigate={close}
                    onRemove={handleRemove}
                    onQty={updateQty}
                  />
                ))}
              </ul>
              <PinChecker
                pin={pin}
                pinInfo={pinInfo}
                error={pinError}
                checking={checkingPin}
                inputRef={pinInputRef}
                onChange={handlePinChange}
                onSubmit={handleVerifyPin}
              />
            </div>

            {/* Undo bar */}
            {removed && (
              <div
                role="status"
                className="flex items-center justify-between gap-3 border-t border-line bg-well px-5 py-2.5 text-[13px]"
              >
                <span className="min-w-0 truncate text-ink">{removed.name} removed</span>
                <button
                  type="button"
                  onClick={handleUndo}
                  className="shrink-0 cursor-pointer font-medium text-heritage underline underline-offset-4"
                >
                  Undo
                </button>
              </div>
            )}

            {/* Sticky summary + checkout */}
            <div className="space-y-3 border-t border-line bg-canvas px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
              <dl className="space-y-1.5 text-[13px]">
                <div className="flex justify-between text-mute">
                  <dt>Subtotal</dt>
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
                    {freeShipping ? (
                      <span className="font-medium text-stock">Free</span>
                    ) : quote.status === "loading" ? (
                      <span>Calculating…</span>
                    ) : quote.status === "ready" ? (
                      <span className="font-price font-bold text-ink">
                        {inr(quote.charge)}
                        {quote.estimated && <span className="ml-1 font-normal text-mute">(estimate)</span>}
                      </span>
                    ) : quote.status === "error" ? (
                      <span className="text-danger">Unavailable</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => pinInputRef.current?.focus()}
                        className="cursor-pointer text-heritage underline underline-offset-4"
                      >
                        Enter PIN code
                      </button>
                    )}
                  </dd>
                </div>
                {quote.status === "error" && !freeShipping && (
                  <p className="text-right text-[11.5px] text-danger">{quote.message}</p>
                )}

                <div className="flex items-baseline justify-between border-t border-line pt-2.5 text-ink">
                  <dt className="text-[14px] font-medium">
                    {shipping === null ? "Total before delivery" : "Total payable"}
                  </dt>
                  <dd className="text-right">
                    <span className="font-price text-[24px] font-bold leading-7">
                      {inr(total)}
                    </span>
                    <span className="block text-[11px] text-mute">Prices include GST</span>
                  </dd>
                </div>
              </dl>

              <button
                type="button"
                onClick={() => {
                  close();
                  router.push(CHECKOUT_HREF);
                }}
                className="btn-primary h-12 w-full cursor-pointer justify-center gap-1.5 text-[14px] font-medium"
              >
                Review bag and checkout <ArrowRight className="size-4" />
              </button>
              <button
                type="button"
                onClick={close}
                className="w-full cursor-pointer text-center text-[13px] text-mute underline underline-offset-4 transition-colors hover:text-ink"
              >
                Continue shopping
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}