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
import { useRouter, usePathname } from "next/navigation";
import { Truck, Check } from "lucide-react";
import { inr } from "@/lib/data";

/* ------------------------------------------------------------------ */
/* Config                                                              */
/* ------------------------------------------------------------------ */

const STORAGE_KEY = "royalspares_cart_v1";
const CART_HREF = "/cart";
export const FREE_SHIPPING_MIN = 999;
export const MAX_QTY = 99;
/** Used for the Delhivery weight when a line has no weightG. */
export const DEFAULT_WEIGHT_G = 500;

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
  /** @deprecated The popup is gone. Always false, kept so old imports don't break. */
  isOpen: boolean;
  /** @deprecated setIsOpen(true) now navigates to /cart. */
  setIsOpen: (open: boolean) => void;
  /**
   * Adds a part, then goes to /cart (mobile and desktop).
   * Pass { openDrawer: false } to add silently and stay on the current page
   * (used by the cart page's "You may also need" items and Undo).
   */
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
  const router = useRouter();
  const pathname = usePathname();

  // Ref keeps `add` stable across route changes
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;

  const [lines, setLines] = useState<CartLine[]>([]);
  const [lastId, setLastId] = useState<string | null>(null);
  const [isHydrated, setIsHydrated] = useState(false);

  const goToCart = useCallback(() => {
    if (pathnameRef.current !== CART_HREF) router.push(CART_HREF);
  }, [router]);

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

  // Cross-tab sync. Fires only in other tabs, handles clears and validates.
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

  const add = useCallback(
    (p: Omit<CartLine, "qty">, qty: number = 1, opts?: { openDrawer?: boolean }) => {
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

      // No popup anymore: go straight to the cart page
      if (opts?.openDrawer !== false) goToCart();
    },
    [goToCart]
  );

  // Backwards compatibility for any code still calling setIsOpen(true)
  const setIsOpen = useCallback(
    (open: boolean) => {
      if (open) goToCart();
    },
    [goToCart]
  );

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
      lines,
      count,
      subtotal,
      last,
      isOpen: false,
      setIsOpen,
      add,
      remove,
      updateQty,
      clearCart,
      isInCart,
      getItemQty,
    }),
    [lines, count, subtotal, last, setIsOpen, add, remove, updateQty, clearCart, isInCart, getItemQty]
  );

  return <CartCtx.Provider value={value}>{children}</CartCtx.Provider>;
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
/* Free shipping progress bar (used on the cart page)                  */
/* ------------------------------------------------------------------ */

export function FreeShippingBar({ subtotal }: { subtotal: number }) {
  const reached = subtotal >= FREE_SHIPPING_MIN;
  const pct = Math.min(100, Math.round((subtotal / FREE_SHIPPING_MIN) * 100));
  return (
    <div className="rounded-card border border-line bg-well/50 px-3.5 py-3">
      <p className="flex items-center gap-1.5 text-[12.5px] text-ink">
        {reached ? (
          <>
            <span>Delivery is free on this order</span>
          </>
        ) : (
          <>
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
          className={`h-full rounded-full transition-[width] duration-300 ${reached ? "bg-stock" : "bg-green-600"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}