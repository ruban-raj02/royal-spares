"use client";
import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  ReactNode,
} from "react";
import { Heart } from "lucide-react";
import { useRouter, usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

// ─── Types ───────────────────────────────────────────────────────────────────

interface WishlistContextValue {
  wishlistIds: Set<string>;
  isInWishlist: (productId: string) => boolean;
  toggleWishlist: (productId: string) => Promise<void>;
  count: number;
  isLoading: boolean;
  currentUser: { id: string } | null;
}

// ─── Context ─────────────────────────────────────────────────────────────────

const WishlistContext = createContext<WishlistContextValue>({
  wishlistIds: new Set(),
  isInWishlist: () => false,
  toggleWishlist: async () => {},
  count: 0,
  isLoading: false,
  currentUser: null,
});

// ─── Provider ────────────────────────────────────────────────────────────────

export function WishlistProvider({ children }: { children: ReactNode }) {
  const [wishlistIds, setWishlistIds] = useState<Set<string>>(new Set());
  const [currentUser, setCurrentUser] = useState<{ id: string } | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const fetchWishlist = useCallback(async (userId: string) => {
    setIsLoading(true);
    try {
      const supabase = createClient();
      const { data } = await supabase
        .from("wishlist")
        .select("product_id")
        .eq("user_id", userId);
      if (data) {
        setWishlistIds(new Set(data.map((row) => row.product_id as string)));
      }
    } catch {
      // silently ignore fetch errors
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const supabase = createClient();

    // Get initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        setCurrentUser({ id: session.user.id });
        fetchWishlist(session.user.id);
      }
    });

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        setCurrentUser({ id: session.user.id });
        fetchWishlist(session.user.id);
      } else {
        setCurrentUser(null);
        setWishlistIds(new Set());
      }
    });

    return () => subscription.unsubscribe();
  }, [fetchWishlist]);

  const toggleWishlist = useCallback(async (productId: string) => {
    if (!currentUser) return; // redirect handled in WishlistButton

    const supabase = createClient();
    const isAlreadyIn = wishlistIds.has(productId);

    // Optimistic update
    setWishlistIds((prev) => {
      const next = new Set(prev);
      if (isAlreadyIn) {
        next.delete(productId);
      } else {
        next.add(productId);
      }
      return next;
    });

    try {
      if (isAlreadyIn) {
        await supabase.from("wishlist").delete().eq("product_id", productId);
      } else {
        await supabase
          .from("wishlist")
          .insert({ user_id: currentUser.id, product_id: productId });
      }
      // Notify account dashboard if open
      window.dispatchEvent(new CustomEvent("wishlist-change"));
    } catch {
      // Revert optimistic update on error
      setWishlistIds((prev) => {
        const next = new Set(prev);
        if (isAlreadyIn) {
          next.add(productId);
        } else {
          next.delete(productId);
        }
        return next;
      });
    }
  }, [currentUser, wishlistIds]);

  return (
    <WishlistContext.Provider
      value={{
        wishlistIds,
        isInWishlist: (id) => wishlistIds.has(id),
        toggleWishlist,
        count: wishlistIds.size,
        isLoading,
        currentUser,
      }}
    >
      {children}
    </WishlistContext.Provider>
  );
}

// ─── Hook ────────────────────────────────────────────────────────────────────

export function useWishlist() {
  return useContext(WishlistContext);
}

// ─── WishlistButton Component ─────────────────────────────────────────────────

interface WishlistButtonProps {
  productId: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function WishlistButton({ productId, size = "md", className }: WishlistButtonProps) {
  const { isInWishlist, toggleWishlist, currentUser } = useWishlist();
  const router = useRouter();
  const pathname = usePathname();

  const isActive = isInWishlist(productId);

  const handleClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!currentUser) {
      router.push(`/login?mode=signup&next=${encodeURIComponent(pathname)}`);
      return;
    }

    await toggleWishlist(productId);
  };

  const iconSize =
    size === "sm" ? "size-3.5" : size === "lg" ? "size-5" : "size-4";

              if (size === "lg") {
    return (
      <button
        onClick={handleClick}
        aria-label={isActive ? "Remove from wishlist" : "Save to wishlist"}
        className={`inline-flex items-center justify-center gap-2 cursor-pointer transition-colors font-medium text-[13px] border rounded-control
          ${isActive
            ? "border-gray-400 bg-gray-100 text-gray-800 hover:bg-gray-200"
            : "border-gray-300 bg-canvas text-gray-700 hover:text-gray-900 hover:border-gray-400 hover:bg-gray-50"
          } ${className ?? ""}`}
      >
        <Heart
          className={`${iconSize} transition-colors ${isActive ? "fill-gray-700 text-gray-700" : "text-gray-500"}`}
        />
        <span>{isActive ? "Saved to Wishlist" : "Save to Wishlist"}</span>
      </button>
    );
  }

  return (
    <button
      onClick={handleClick}
      aria-label={isActive ? "Remove from wishlist" : "Save to wishlist"}
      className={`relative z-20 inline-flex items-center justify-center cursor-pointer transition-colors rounded-full
        ${size === "sm" ? "size-6" : "size-8"}
        ${isActive
          ? "text-gray-600"
          : "text-gray-400 hover:text-gray-600"
        } ${className ?? ""}`}
    >
      <Heart
        className={`${iconSize} transition-all ${isActive ? "fill-gray-600 text-gray-600 scale-110" : ""}`}
      />
    </button>
  );
}