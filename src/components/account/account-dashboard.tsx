"use client";

import { useState, useEffect, useCallback, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import {
  Package,
  MapPin,
  Heart,
  RotateCcw,
  Headphones,
  MessageSquare,
  CheckCircle2,
  ChevronRight,
  Bell,
  Bike,
  LogOut,
  Edit3,
  Plus,
  X,
  ShoppingBag,
  Sliders,
  CheckCircle,
  Trash2,
  AlertTriangle,
  PhoneCall,
  Send,
  Loader2,
  Check,
} from "lucide-react";
import { useCart } from "@/components/cart";
import { formatShortFitText, inr } from "@/lib/data";
import { PartOemBadge } from "@/components/ui/part-oem-badge";
import { LoginView } from "@/components/auth/login-view";

const serifStyle = { fontFamily: "var(--font-heading)" };

interface DbWishlistProduct {
  id: string;
  name: string;
  oem_ref?: string;
  price_inr?: number;
  mrp_inr?: number;
  images?: string[];
  subtitle?: string;
  description?: string;
  category?: { bike?: string } | any;
  fitment?: { headline?: string };
  pricing?: {
    price: number;
    mrp?: number;
    discountPercentage?: number;
  };
}

interface DbWishlistItem {
  id: string;
  product_id: string;
  user_id?: string;
  created_at?: string;
  products?: DbWishlistProduct | DbWishlistProduct[] | null;
}

interface DbOrderItem {
  id?: string;
  name?: string;
  spec?: string;
  oem?: string;
  qty?: number;
  price?: number;
  img?: string;
}

interface DbOrder {
  id: string;
  order_number?: string;
  orderNumber?: string;
  created_at?: string;
  placedDate?: string;
  total_amount?: number;
  total?: number;
  totalAmount?: number;
  status?: string;
  statusText?: string;
  deliverySubtext?: string;
  items?: DbOrderItem[] | any;
  shipping_address?: string;
  shipTo?: string;
}

interface AddressItem {
  id: string;
  user_id?: string;
  label: string;
  recipient_name: string;
  phone: string;
  address_line1: string;
  address_line2?: string | null;
  landmark?: string | null;
  city: string;
  state: string;
  postal_code: string;
  country?: string;
  is_default: boolean;
  created_at?: string;
  updated_at?: string;
}

/* ---------- Small presentational helpers (no logic) ---------- */

function SectionHeading({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-5 flex items-end justify-between gap-3 border-b border-line pb-4">
      <div>
        <span className="mb-3 block h-px w-12 bg-heritage" aria-hidden />
        <h2
          style={serifStyle}
          className="text-[22px] font-medium leading-tight tracking-[-0.02em] text-ink md:text-[26px]"
        >
          {title}
        </h2>
        {subtitle && <p className="mt-1.5 max-w-[62ch] text-[13.5px] leading-6 text-mute">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

function ModalShell({
  onClose,
  title,
  icon,
  children,
  footer,
}: {
  onClose: () => void;
  title: string;
  icon: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-[70] overflow-y-auto" role="dialog" aria-modal="true" aria-label={title}>
      <div className="fixed inset-0 bg-ink/40" onClick={onClose} />
      <div className="flex min-h-full items-end justify-center p-0 sm:items-center sm:p-4">
        <div className="relative flex max-h-[85vh] w-full max-w-lg flex-col rounded-t-[20px] border border-line bg-canvas p-5 shadow-2xl sm:rounded-panel sm:p-6">
          <div className="mx-auto mb-2 h-1.5 w-12 rounded-full bg-line sm:hidden" />
          <div className="flex items-center justify-between border-b border-line pb-3">
            <div className="flex items-center gap-2.5">
              {icon}
              <h3 style={serifStyle} className="text-[20px] font-medium tracking-[-0.01em] text-ink">
                {title}
              </h3>
            </div>
            <button
              onClick={onClose}
              aria-label="Close"
              className="grid size-8 cursor-pointer place-items-center rounded-control text-mute transition-colors hover:bg-well hover:text-ink"
            >
              <X className="size-4" />
            </button>
          </div>
          <div className="mt-4 flex-1 space-y-3 overflow-y-auto pr-1">{children}</div>
          {footer && <div className="mt-4 border-t border-line pt-3">{footer}</div>}
        </div>
      </div>
    </div>
  );
}

function getWishlistView(item: DbWishlistItem) {
  const prod = Array.isArray(item.products) ? item.products[0] : item.products;
  const name = prod?.name || "Genuine OEM Part";
  const oem = prod?.oem_ref || item.product_id;
  const price = prod?.pricing?.price ?? prod?.price_inr ?? 0;
  const mrp = prod?.pricing?.mrp ?? prod?.mrp_inr ?? price;
  const discountPct =
    prod?.pricing?.discountPercentage ??
    (mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0);
  const img = Array.isArray(prod?.images) && prod.images.length > 0 ? prod.images[0] : "";
  const fitLabel = formatShortFitText(prod?.fitment?.headline || prod?.category?.bike, name);
  return { name, oem, price, mrp, discountPct, img, fitLabel };
}

export function AccountDashboard() {
  const router = useRouter();
  const { add, setIsOpen, clearCart } = useCart();

  const [authLoading, setAuthLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  const [userProfile, setUserProfile] = useState({
    name: "",
    email: "",
    phone: "",
    memberSince: "",
    clubTier: "ROYAL ENFIELD OWNER",
  });

  const [orders, setOrders] = useState<DbOrder[]>([]);
  const [wishlist, setWishlist] = useState<DbWishlistItem[]>([]);
  const [addresses, setAddresses] = useState<AddressItem[]>([]);
  const [isLoadingOrders, setIsLoadingOrders] = useState(false);
  const [isLoadingWishlist, setIsLoadingWishlist] = useState(false);

  const [whatsappAlerts, setWhatsappAlerts] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<DbOrder | null>(null);
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [isAddAddressOpen, setIsAddAddressOpen] = useState(false);
  const [isDeleteAccountOpen, setIsDeleteAccountOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const [newAddress, setNewAddress] = useState({
    label: "Home",
    recipient_name: "",
    phone: "",
    address_line1: "",
    address_line2: "",
    landmark: "",
    city: "",
    state: "",
    postal_code: "",
  });

  const [activeMobileModal, setActiveMobileModal] = useState<"orders" | "wishlist" | "addresses" | "help" | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Load authenticated user, profile, orders, and wishlist from Supabase DB
  const loadUserData = useCallback(async () => {
    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        setCurrentUser(null);
        setAuthLoading(false);
        return;
      }

      setCurrentUser(user);

      // 1. Fetch Profile from Supabase DB
      const { data: profileRow, error: profileError } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();

      if (profileError) {
        console.error("Supabase profile fetch error:", profileError);
      }

      const fullName =
        profileRow?.full_name ||
        user.user_metadata?.full_name ||
        user.user_metadata?.name ||
        user.email?.split("@")[0] ||
        "Motorcycle Rider";

      const userEmail = profileRow?.email || user.email || "";
      const userPhone =
        profileRow?.phone ||
        user.user_metadata?.phone ||
        user.phone ||
        "";

      const memberDate = user.created_at
        ? new Date(user.created_at).toLocaleDateString("en-IN", {
            month: "short",
            year: "numeric",
          })
        : "Member";

      setUserProfile({
        name: fullName,
        email: userEmail,
        phone: userPhone,
        memberSince: memberDate,
        clubTier: "RE OWNER CLUB",
      });

      // Fetch Addresses from Supabase DB
      const { data: addressesData, error: addressesError } = await supabase
        .from("addresses")
        .select("*")
        .eq("user_id", user.id)
        .order("is_default", { ascending: false })
        .order("created_at", { ascending: true });

      if (addressesError) {
        console.error("Supabase addresses fetch error:", addressesError);
      } else if (addressesData) {
        setAddresses(addressesData as AddressItem[]);
      }

      // 2. Fetch Orders from Supabase DB (Real order history)
      setIsLoadingOrders(true);
      const { data: ordersData } = await supabase
        .from("orders")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (ordersData && Array.isArray(ordersData)) {
        setOrders(ordersData);
      } else {
        setOrders([]);
      }
      setIsLoadingOrders(false);

      // 3. Fetch Wishlist from Supabase DB with product details
      setIsLoadingWishlist(true);
      const { data: wishlistData } = await supabase
        .from("wishlist")
        .select("id, product_id, products(*)")
        .eq("user_id", user.id);

      if (wishlistData && Array.isArray(wishlistData)) {
        setWishlist((wishlistData as unknown) as DbWishlistItem[]);
      } else {
        setWishlist([]);
      }
      setIsLoadingWishlist(false);
      setAuthLoading(false);
    } catch (err) {
      console.error("Error fetching account data:", err);
      setAuthLoading(false);
      setIsLoadingOrders(false);
      setIsLoadingWishlist(false);
    }
  }, []);

  useEffect(() => {
    loadUserData();
  }, [loadUserData]);

  // Subscribe to auth state changes so dashboard updates immediately on sign-in / sign-out
  useEffect(() => {
    const supabase = createClient();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN") {
        loadUserData();
      } else if (event === "SIGNED_OUT") {
        setCurrentUser(null);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [loadUserData]);

  // Handle Logout
  const handleSignOut = async () => {
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } catch (err) {
      console.error("Sign out error:", err);
    }
    if (typeof window !== "undefined") {
      localStorage.removeItem("royalspares_auth_token");
      localStorage.removeItem("royalspares_user");
      document.cookie = "royalspares_token=; path=/; max-age=0; SameSite=Lax";
    }
    showToast("Signed out successfully");
    setCurrentUser(null);
    router.push("/login");
  };

  // Wishlist: Move item to cart and remove from Supabase DB wishlist
  const handleAddWishlistToCart = async (item: DbWishlistItem) => {
    if (!currentUser) return;
    const prod = Array.isArray(item.products) ? item.products[0] : item.products;
    const name = prod?.name || "Genuine OEM Part";
    const price = prod?.pricing?.price ?? prod?.price_inr ?? 0;
    const oem = prod?.oem_ref || item.product_id;
    const img = Array.isArray(prod?.images) && prod.images.length > 0 ? prod.images[0] : "";

    add({
      id: item.product_id,
      name,
      price,
      img,
      oem,
    });

    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("wishlist")
        .delete()
        .eq("product_id", item.product_id)
        .eq("user_id", currentUser.id);

      if (error) {
        console.error("Error deleting from wishlist:", error);
      } else {
        setWishlist((prev) => prev.filter((w) => w.product_id !== item.product_id));
      }
    } catch (err) {
      console.error("Error deleting from wishlist:", err);
    }

    setIsOpen(true);
    showToast(`Moved ${name} to bag`);
  };

  // Wishlist: Remove item from Supabase DB
  const handleRemoveWishlist = async (productId: string) => {
    if (!currentUser) return;
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("wishlist")
        .delete()
        .eq("product_id", productId)
        .eq("user_id", currentUser.id);

      if (error) {
        console.error("Error removing wishlist item:", error);
        showToast("Failed to remove from wishlist");
        return;
      }

      setWishlist((prev) => prev.filter((w) => w.product_id !== productId));
      showToast("Removed part from wishlist");
    } catch (err) {
      console.error("Error removing wishlist item:", err);
      showToast("Failed to remove from wishlist");
    }
  };

  // Reorder product item
  const handleBuyAgain = (item: DbOrderItem) => {
    if (!item.id || !item.name) return;
    add({
      id: item.id,
      name: item.name,
      price: item.price || 0,
      img: item.img || "",
      oem: item.oem || item.id,
    });
    setIsOpen(true);
    showToast(`Added ${item.name} to cart`);
  };

  // Save profile changes in Supabase DB
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    try {
      const supabase = createClient();
      const updated_at = new Date().toISOString();

      const { error: profileError } = await supabase
        .from("profiles")
        .update({
          full_name: userProfile.name.trim(),
          phone: userProfile.phone.trim(),
          updated_at,
        })
        .eq("id", currentUser.id);

      if (profileError) {
        console.error("Error updating profile in DB:", profileError);
        showToast(profileError.message || "Failed to update profile");
        return;
      }

      const { error: authError } = await supabase.auth.updateUser({
        data: {
          full_name: userProfile.name.trim(),
          phone: userProfile.phone.trim(),
        },
      });

      if (authError) {
        console.error("Error updating auth metadata:", authError);
      }

      setIsEditProfileOpen(false);
      showToast("Profile details updated successfully");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error updating profile";
      console.error("Error updating profile:", err);
      showToast(msg);
      return;
    }
  };

  // Add Address to Supabase DB addresses table
  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;

    try {
      const supabase = createClient();
      const insertPayload = {
        user_id: currentUser.id,
        label: newAddress.label.trim() || "Home",
        recipient_name: newAddress.recipient_name.trim() || userProfile.name,
        phone: newAddress.phone.trim() || userProfile.phone,
        address_line1: newAddress.address_line1.trim(),
        address_line2: newAddress.address_line2.trim() || null,
        landmark: newAddress.landmark.trim() || null,
        city: newAddress.city.trim(),
        state: newAddress.state.trim(),
        postal_code: newAddress.postal_code.trim(),
        is_default: addresses.length === 0,
      };

      const { data, error } = await supabase
        .from("addresses")
        .insert(insertPayload)
        .select()
        .single();

      if (error) {
        console.error("Error saving address:", error);
        showToast(error.message || "Failed to save address");
        return; // don't close modal or add to state
      }

      if (data) {
        setAddresses((prev) => [...prev, data as AddressItem]);
        setIsAddAddressOpen(false);
        setNewAddress({
          label: "Home",
          recipient_name: "",
          phone: "",
          address_line1: "",
          address_line2: "",
          landmark: "",
          city: "",
          state: "",
          postal_code: "",
        });
        showToast("Delivery address saved");
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error saving address";
      console.error("Error saving address:", err);
      showToast(msg);
      return;
    }
  };

  const handleDeleteAddress = async (id: string) => {
    if (!currentUser) return;
    try {
      const supabase = createClient();
      const target = addresses.find((a) => a.id === id);
      const isDefault = target?.is_default ?? false;

      const { error } = await supabase
        .from("addresses")
        .delete()
        .eq("id", id)
        .eq("user_id", currentUser.id);

      if (error) {
        console.error("Error removing address:", error);
        showToast(error.message || "Failed to remove address");
        return;
      }

      const remaining = addresses.filter((a) => a.id !== id);

      // if the deleted address was the default and others remain, update the first remaining to is_default = true
      if (isDefault && remaining.length > 0) {
        const nextDefaultId = remaining[0].id;
        const { error: updateError } = await supabase
          .from("addresses")
          .update({ is_default: true, updated_at: new Date().toISOString() })
          .eq("id", nextDefaultId)
          .eq("user_id", currentUser.id);

        if (updateError) {
          console.error("Error updating default address:", updateError);
        } else {
          remaining[0] = { ...remaining[0], is_default: true };
        }
      }

      setAddresses(remaining);
      showToast("Address removed");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error removing address";
      console.error("Error removing address:", err);
      showToast(msg);
      return;
    }
  };

  // Account Deletion: Call Supabase edge function 'delete-account'
  const handleDeleteAccount = useCallback(async () => {
    if (!currentUser || isDeleting) return;
    setIsDeleting(true);

    try {
      const supabase = createClient();
      const { data: { session } } = await supabase.auth.getSession();

      // Call edge function with user session
      const { data, error } = await supabase.functions.invoke("delete-account", {
        headers: session?.access_token
          ? { Authorization: `Bearer ${session.access_token}` }
          : undefined,
      });

      if (error || data?.error) {
        const errorMsg =
          error?.message ||
          (typeof data?.error === "string" ? data.error : data?.error?.message) ||
          "Failed to delete account. Please try again.";
        console.error("Supabase delete-account error:", error || data?.error);
        showToast(errorMsg);
        setIsDeleting(false);
        return; // STOP. Do NOT sign out.
      }

      // If successful: sign out
      try {
        await supabase.auth.signOut();
      } catch (signOutErr) {
        console.error("Sign out error after account deletion:", signOutErr);
      }

      // Clear local state: cart, wishlist, cached profile, localStorage items for this user
      clearCart();
      setWishlist([]);
      setCurrentUser(null);
      setUserProfile({ name: "", email: "", phone: "", memberSince: "", clubTier: "" });
      setOrders([]);
      setAddresses([]);

      if (typeof window !== "undefined") {
        localStorage.removeItem("royalspares_auth_token");
        localStorage.removeItem("royalspares_user");
        localStorage.removeItem("royalspares_cart");
        document.cookie = "royalspares_token=; path=/; max-age=0; SameSite=Lax";
        sessionStorage.setItem("royalspares_flash_toast", "Account deleted");
      }

      setIsDeleteAccountOpen(false);
      setIsDeleting(false);

      // Redirect to home page and show "Account deleted"
      router.push("/?deleted=true");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "An unexpected error occurred.";
      console.error("Delete account error:", err);
      showToast(msg);
      setIsDeleting(false);
    }
  }, [currentUser, isDeleting, clearCart, router]);

  // 1. Loading state
  if (authLoading) {
    return (
      <div className="flex min-h-[65vh] flex-col items-center justify-center bg-offset p-6 text-center">
        <div className="mb-4 size-9 animate-spin rounded-full border-2 border-heritage border-t-transparent" />
        <p style={serifStyle} className="text-[20px] font-medium text-ink">
          Loading account
        </p>
        <p className="mt-1 text-[13px] text-mute">Retrieving your profile, orders and wishlist</p>
      </div>
    );
  }

  // 2. Auth Guard: If user is not logged in, show the login page
  if (!currentUser) {
    return (
      <div className="min-h-[75vh] bg-offset py-8 text-ink md:py-12">
        <div className="shell mx-auto mb-6 max-w-md text-center">
          <span className="mx-auto mb-4 block h-px w-12 bg-heritage" aria-hidden />
          <h1
            style={serifStyle}
            className="text-[28px] font-medium leading-[1.1] tracking-[-0.02em] text-ink md:text-[32px]"
          >
            Sign in to your account
          </h1>
          <p className="mt-2 text-[14px] leading-[1.7] text-ink/70">
            Access your genuine Royal Enfield order history, saved wishlist, and delivery addresses.
          </p>
        </div>
        <LoginView />
      </div>
    );
  }

  // User initials for avatar
  const initials = userProfile.name
    ? userProfile.name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : "RE";

  const orderView = (ord: DbOrder) => {
    const ordId = ord.order_number || ord.orderNumber || ord.id.slice(0, 8).toUpperCase();
    const ordDate = ord.created_at
      ? new Date(ord.created_at).toLocaleDateString("en-IN", {
          day: "numeric",
          month: "short",
          year: "numeric",
        })
      : ord.placedDate || "Recent";
    const ordTotal = ord.total_amount || ord.total || ord.totalAmount || 0;
    const items: DbOrderItem[] = Array.isArray(ord.items) ? ord.items : [];
    return { ordId, ordDate, ordTotal, items };
  };

  const quickTileClass =
    "card card-hover flex cursor-pointer items-center gap-3 p-3.5 text-left transition-all active:scale-[0.99]";

  return (
    <div className="min-h-screen bg-offset pb-24 text-ink md:pb-20 lg:pb-16">
      {/* Toast */}
      {toastMessage && (
        <div className="fixed right-4 top-20 z-[80] flex items-center gap-2 rounded-card bg-ink px-4 py-2.5 text-[13px] text-white shadow-xl animate-in fade-in slide-in-from-top-2">
          <CheckCircle2 className="size-4 shrink-0 text-emerald-400" strokeWidth={1.5} />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* ===== MODAL: ORDERS ===== */}
      {activeMobileModal === "orders" && (
        <ModalShell
          onClose={() => setActiveMobileModal(null)}
          title="Your orders"
          icon={<Package className="size-4 text-heritage" strokeWidth={1.5} />}
        >
          {orders.length === 0 ? (
            <div className="py-12 text-center text-[13px] text-mute">
              <Package className="mx-auto mb-2 size-8 text-mute/40" strokeWidth={1.25} />
              <p style={serifStyle} className="text-[18px] font-medium text-ink">
                No order history yet
              </p>
              <p className="mt-1">You haven&apos;t placed any orders yet.</p>
            </div>
          ) : (
            orders.map((ord) => {
              const { ordId, ordDate, ordTotal, items } = orderView(ord);
              return (
                <div key={ord.id} className="card space-y-3 p-3.5">
                  <div className="flex items-center justify-between border-b border-line/70 pb-2 text-[12.5px]">
                    <span className="font-semibold text-ink">#{ordId}</span>
                    <span className="text-mute">{ordDate}</span>
                  </div>

                  {items.length > 0 && (
                    <div className="space-y-2">
                      {items.map((item, idx) => (
                        <div key={item.id || idx} className="flex items-center gap-2.5">
                          <div className="flex size-11 shrink-0 items-center justify-center rounded-control border border-line/60 bg-gradient-to-b from-canvas to-well/70 p-1">
                            {item.img ? (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img src={item.img} alt={item.name} className="h-full w-full object-contain" />
                            ) : (
                              <PartOemBadge oem={item.oem || "OEM"} size="sm" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[13px] font-medium text-ink">{item.name}</p>
                            <p className="text-[11.5px] text-mute">
                              #{item.oem || "OEM"} · Qty {item.qty || 1} · {inr(item.price || 0)}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center justify-between border-t border-line/70 pt-2.5">
                    <span className="text-[13.5px] font-semibold text-ink">Total {inr(ordTotal)}</span>
                    <div className="flex items-center gap-2">
                      {items[0] && (
                        <button
                          onClick={() => handleBuyAgain(items[0])}
                          className="btn-primary h-8 cursor-pointer gap-1 px-3 text-[12px]"
                        >
                          <RotateCcw className="size-3" /> Reorder
                        </button>
                      )}
                      <button
                        onClick={() => {
                          setActiveMobileModal(null);
                          setSelectedOrder(ord);
                        }}
                        className="btn-secondary h-8 cursor-pointer px-3 text-[12px]"
                      >
                        Details
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </ModalShell>
      )}

      {/* ===== MODAL: WISHLIST ===== */}
      {activeMobileModal === "wishlist" && (
        <ModalShell
          onClose={() => setActiveMobileModal(null)}
          title={`Saved wishlist (${wishlist.length})`}
          icon={<Heart className="size-4 text-heritage" strokeWidth={1.5} />}
        >
          {isLoadingWishlist ? (
            <div className="py-12 text-center text-[13px] text-mute">
              <Loader2 className="mx-auto mb-2 size-6 animate-spin text-heritage" />
              <p>Loading your wishlist...</p>
            </div>
          ) : wishlist.length === 0 ? (
            <div className="py-12 text-center text-[13px] text-mute">
              <Heart className="mx-auto mb-2 size-8 text-mute/50" strokeWidth={1.25} />
              <p style={serifStyle} className="text-[18px] font-medium text-ink">
                Your wishlist is empty
              </p>
              <p className="mt-1">Explore motorcycle spares and save items for your garage.</p>
              <Link
                href="/categories"
                onClick={() => setActiveMobileModal(null)}
                className="btn-primary mt-4 inline-flex h-9 items-center gap-1.5 px-4 text-[13px]"
              >
                Browse spares
              </Link>
            </div>
          ) : (
            wishlist.map((item) => {
              const { name, oem, price, mrp, discountPct, img, fitLabel } = getWishlistView(item);
              return (
                <article key={item.id || item.product_id} className="card flex items-stretch overflow-hidden">
                  <Link
                    href={`/parts/${item.product_id}`}
                    onClick={() => setActiveMobileModal(null)}
                    className="flex w-28 shrink-0 items-center justify-center overflow-hidden border-r border-line/60 bg-gradient-to-b from-canvas to-well/70 p-2.5"
                  >
                    {img ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img src={img} alt={name} className="h-full max-h-36 w-full object-contain" />
                    ) : (
                      <PartOemBadge oem={oem} name={name} />
                    )}
                  </Link>

                  <div className="flex min-w-0 flex-1 flex-col justify-between gap-2 p-3">
                    <div className="space-y-1">
                      <Link
                        href={`/parts/${item.product_id}`}
                        onClick={() => setActiveMobileModal(null)}
                        className="block truncate text-[11.5px] font-semibold text-mute hover:text-ink"
                      >
                        #{oem}
                      </Link>
                      <Link
                        href={`/parts/${item.product_id}`}
                        onClick={() => setActiveMobileModal(null)}
                        className="block"
                      >
                        <h4 className="line-clamp-2 text-[14px] font-medium leading-5 text-ink">{name}</h4>
                      </Link>
                      <p className="flex items-center gap-1 truncate text-[12px] text-stock">
                        <Check className="size-3.5 shrink-0" strokeWidth={1.75} />
                        <span className="truncate">{fitLabel}</span>
                      </p>
                      <div className="flex flex-wrap items-baseline gap-x-2 pt-0.5">
                        <span className="text-[18px] font-semibold leading-6 tracking-tight text-ink">
                          {inr(price)}
                        </span>
                        {mrp > price && (
                          <span className="text-[12px] text-mute line-through">{inr(mrp)}</span>
                        )}
                        {discountPct > 0 && <span className="text-[12px] text-stock">{discountPct}% off</span>}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-line/60 pt-2.5">
                      <button
                        onClick={() => handleRemoveWishlist(item.product_id)}
                        className="inline-flex cursor-pointer items-center gap-1 text-[12px] text-danger hover:underline"
                      >
                        <Trash2 className="size-3" />
                        <span>Remove</span>
                      </button>
                      <button
                        onClick={() => handleAddWishlistToCart(item)}
                        className="btn-add shrink-0 cursor-pointer"
                      >
                        <ShoppingBag className="size-3.5" />
                        <span>Add</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </ModalShell>
      )}

      {/* ===== MODAL: ADDRESSES ===== */}
      {activeMobileModal === "addresses" && (
        <ModalShell
          onClose={() => setActiveMobileModal(null)}
          title="Delivery addresses"
          icon={<MapPin className="size-4 text-heritage" strokeWidth={1.5} />}
          footer={
            <button
              onClick={() => {
                setActiveMobileModal(null);
                setIsAddAddressOpen(true);
              }}
              className="btn-primary h-10 w-full cursor-pointer gap-1.5 text-[13px]"
            >
              <Plus className="size-4" /> Add new address
            </button>
          }
        >
          {addresses.length === 0 ? (
            <div className="py-8 text-center text-[13px] text-mute">
              <MapPin className="mx-auto mb-2 size-8 text-mute/40" strokeWidth={1.25} />
              <p style={serifStyle} className="text-[18px] font-medium text-ink">
                No addresses saved yet
              </p>
              <p className="mt-1">Add a shipping address for one-click spare checkouts.</p>
            </div>
          ) : (
            addresses.map((addr) => (
              <div
                key={addr.id}
                className={`space-y-2 rounded-card border p-3.5 ${
                  addr.is_default ? "border-heritage ring-1 ring-heritage/30" : "border-line bg-canvas"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-[13px] font-medium text-ink">
                    {addr.label}
                    {addr.is_default && <span className="text-[11.5px] font-normal text-stock">Default</span>}
                  </span>
                  <button
                    onClick={() => handleDeleteAddress(addr.id)}
                    className="cursor-pointer text-[12px] text-danger hover:underline"
                  >
                    Remove
                  </button>
                </div>
                <p className="text-[13.5px] text-ink">{addr.recipient_name}</p>
                <p className="text-[12.5px] leading-relaxed text-mute">
                  {addr.address_line1}
                  {addr.address_line2 ? `, ${addr.address_line2}` : ""}
                  {addr.landmark ? `, Near ${addr.landmark}` : ""}
                  <br />
                  {addr.city}, {addr.state} - {addr.postal_code}
                </p>
                <p className="text-[12.5px] text-ink">{addr.phone}</p>
              </div>
            ))
          )}
        </ModalShell>
      )}

      {/* ===== MODAL: HELP ===== */}
      {activeMobileModal === "help" && (
        <ModalShell
          onClose={() => setActiveMobileModal(null)}
          title="RoyalSpares support"
          icon={<Headphones className="size-4 text-heritage" strokeWidth={1.5} />}
        >
          <div className="space-y-2.5 rounded-card border border-line bg-canvas p-4">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[14px] font-medium text-ink">
                <MessageSquare className="size-4 text-heritage" strokeWidth={1.5} /> Technician help desk
              </span>
              <span className="text-[12px] text-stock">Online</span>
            </div>
            <p className="text-[13px] leading-relaxed text-mute">
              Connect directly with our mechanics for chassis fitment, wiring, and OEM compatibility assistance.
            </p>
            <a
              href="https://wa.me/919845018274?text=Hello%20RoyalSpares%2C%20I%20need%20part%20fitment%20help"
              target="_blank"
              rel="noreferrer"
              className="btn-primary h-9 w-full cursor-pointer justify-center gap-1.5 text-[13px]"
            >
              <Send className="size-3.5" /> Chat on WhatsApp
            </a>
          </div>

          <div className="flex items-center justify-between rounded-card border border-line bg-canvas p-4">
            <div>
              <h5 className="flex items-center gap-1.5 text-[14px] font-medium text-ink">
                <PhoneCall className="size-3.5 text-heritage" strokeWidth={1.5} /> Helpline
              </h5>
              <p className="mt-0.5 text-[12px] text-mute"> 919845018274 (Mon – Sat, 9 AM – 8 PM)</p>
            </div>
            <a href="tel:+919845018274" className="btn-secondary inline-flex h-9 cursor-pointer items-center px-4 text-[13px]">
              Call
            </a>
          </div>
        </ModalShell>
      )}

      {/* ===== MODAL: DELETE ACCOUNT ===== */}
      {isDeleteAccountOpen && (
        <div className="fixed inset-0 z-[70] overflow-y-auto" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-ink/40"
            onClick={() => {
              if (!isDeleting) setIsDeleteAccountOpen(false);
            }}
          />
          <div className="flex min-h-full items-end justify-center p-0 sm:items-center sm:p-4">
            <div className="relative w-full max-w-md space-y-4 rounded-t-[20px] border border-danger/30 bg-canvas p-6 shadow-2xl sm:rounded-panel">
              <div className="mx-auto mb-1 h-1.5 w-12 rounded-full bg-line sm:hidden" />

              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-full bg-danger/10">
                  <AlertTriangle className="size-5 text-danger" strokeWidth={1.5} />
                </div>
                <div>
                  <h3 style={serifStyle} className="text-[20px] font-medium leading-snug text-ink">
                    Delete your account permanently?
                  </h3>
                  <p className="mt-1 text-[13px] text-mute">
                    This cannot be undone. Your account and associated records will be permanently erased.
                  </p>
                </div>
              </div>

              <div className="border-l-2 border-danger pl-3.5 text-[13px] leading-relaxed text-ink/90">
                Are you sure you want to permanently delete your account for{" "}
                <strong>{userProfile.email || currentUser?.email}</strong>? All your data across profile, orders, and
                wishlist will be permanently removed.
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setIsDeleteAccountOpen(false)}
                  className="btn-secondary h-10 cursor-pointer px-4 text-[13px] disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={handleDeleteAccount}
                  className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-control bg-danger px-4 text-[13px] font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                >
                  {isDeleting ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      <span>Deleting account...</span>
                    </>
                  ) : (
                    <>
                      <Trash2 className="size-4" strokeWidth={1.5} />
                      <span>Delete account permanently</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===== MODAL: EDIT PROFILE ===== */}
      {isEditProfileOpen && (
        <div className="fixed inset-0 z-[70] overflow-y-auto" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-ink/40" onClick={() => setIsEditProfileOpen(false)} />
          <div className="flex min-h-full items-center justify-center p-4">
            <div className="relative w-full max-w-md rounded-panel border border-line bg-canvas p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-line pb-3">
                <h3 style={serifStyle} className="text-[20px] font-medium tracking-[-0.01em] text-ink">
                  Edit profile
                </h3>
                <button
                  onClick={() => setIsEditProfileOpen(false)}
                  aria-label="Close"
                  className="grid size-8 cursor-pointer place-items-center rounded-control text-mute transition-colors hover:bg-well hover:text-ink"
                >
                  <X className="size-4" />
                </button>
              </div>

              <form onSubmit={handleSaveProfile} className="mt-4 space-y-4">
                <div>
                  <label className="mb-1 block text-[12.5px] text-mute">Full name</label>
                  <input
                    type="text"
                    value={userProfile.name}
                    onChange={(e) => setUserProfile({ ...userProfile, name: e.target.value })}
                    className="field h-10 text-[13px]"
                    required
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[12.5px] text-mute">Email address</label>
                  <input
                    type="email"
                    value={userProfile.email}
                    disabled
                    className="field h-10 cursor-not-allowed bg-well text-[13px] text-mute"
                  />
                  <p className="mt-1 text-[11.5px] text-mute">Verified login email tied to your account.</p>
                </div>

                <div>
                  <label className="mb-1 block text-[12.5px] text-mute">Phone number</label>
                  <input
                    type="tel"
                    value={userProfile.phone}
                    placeholder="+91 98765 43210"
                    onChange={(e) => setUserProfile({ ...userProfile, phone: e.target.value })}
                    className="field h-10 text-[13px]"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsEditProfileOpen(false)}
                    className="btn-secondary h-10 cursor-pointer px-4 text-[13px]"
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn-primary h-10 cursor-pointer px-5 text-[13px]">
                    Save
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* ===== MODAL: ADD ADDRESS ===== */}
      {isAddAddressOpen && (
        <div className="fixed inset-0 z-[70] overflow-y-auto" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-ink/40" onClick={() => setIsAddAddressOpen(false)} />
          <div className="flex min-h-full items-center justify-center p-4">
            <div className="relative w-full max-w-md rounded-panel border border-line bg-canvas p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-line pb-3">
                <h3 style={serifStyle} className="text-[20px] font-medium tracking-[-0.01em] text-ink">
                  Add delivery address
                </h3>
                <button
                  onClick={() => setIsAddAddressOpen(false)}
                  aria-label="Close"
                  className="grid size-8 cursor-pointer place-items-center rounded-control text-mute transition-colors hover:bg-well hover:text-ink"
                >
                  <X className="size-4" />
                </button>
              </div>

              <form onSubmit={handleSaveAddress} className="mt-4 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-[12.5px] text-mute">Address label</label>
                    <input
                      type="text"
                      value={newAddress.label}
                      placeholder="Home / Workshop / Garage"
                      onChange={(e) => setNewAddress({ ...newAddress, label: e.target.value })}
                      className="field h-10 text-[13px]"
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[12.5px] text-mute">Contact phone</label>
                    <input
                      type="tel"
                      value={newAddress.phone}
                      placeholder={userProfile.phone || "+91 98765 43210"}
                      onChange={(e) => setNewAddress({ ...newAddress, phone: e.target.value })}
                      className="field h-10 text-[13px]"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[12.5px] text-mute">Recipient name</label>
                  <input
                    type="text"
                    value={newAddress.recipient_name}
                    placeholder={userProfile.name || "Recipient full name"}
                    onChange={(e) => setNewAddress({ ...newAddress, recipient_name: e.target.value })}
                    className="field h-10 text-[13px]"
                    required
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[12.5px] text-mute">Address line 1 (house no., street)</label>
                  <input
                    type="text"
                    value={newAddress.address_line1}
                    placeholder="e.g. Flat 302, Green Glen Layout"
                    onChange={(e) => setNewAddress({ ...newAddress, address_line1: e.target.value })}
                    className="field h-10 text-[13px]"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-[12.5px] text-mute">Address line 2 (optional)</label>
                    <input
                      type="text"
                      value={newAddress.address_line2}
                      placeholder="Area, Sector"
                      onChange={(e) => setNewAddress({ ...newAddress, address_line2: e.target.value })}
                      className="field h-10 text-[13px]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[12.5px] text-mute">Landmark (optional)</label>
                    <input
                      type="text"
                      value={newAddress.landmark}
                      placeholder="e.g. Near Water Tank"
                      onChange={(e) => setNewAddress({ ...newAddress, landmark: e.target.value })}
                      className="field h-10 text-[13px]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="mb-1 block text-[12.5px] text-mute">City</label>
                    <input
                      type="text"
                      value={newAddress.city}
                      placeholder="Bengaluru"
                      onChange={(e) => setNewAddress({ ...newAddress, city: e.target.value })}
                      className="field h-10 text-[13px]"
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[12.5px] text-mute">State</label>
                    <input
                      type="text"
                      value={newAddress.state}
                      placeholder="Karnataka"
                      onChange={(e) => setNewAddress({ ...newAddress, state: e.target.value })}
                      className="field h-10 text-[13px]"
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[12.5px] text-mute">PIN code</label>
                    <input
                      type="text"
                      value={newAddress.postal_code}
                      placeholder="560001"
                      onChange={(e) => setNewAddress({ ...newAddress, postal_code: e.target.value })}
                      className="field h-10 text-[13px]"
                      required
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsAddAddressOpen(false)}
                    className="btn-secondary h-10 cursor-pointer px-4 text-[13px]"
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn-primary h-10 cursor-pointer px-5 text-[13px]">
                    Save address
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* ===== MODAL: ORDER DETAILS ===== */}
      {selectedOrder && (
        <div className="fixed inset-0 z-[70] overflow-y-auto" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-ink/40" onClick={() => setSelectedOrder(null)} />
          <div className="flex min-h-full items-center justify-center p-4">
            <div className="relative w-full max-w-lg rounded-panel border border-line bg-canvas p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-line pb-3">
                <div>
                  <span className="text-[12px] text-mute">Order details</span>
                  <h3 style={serifStyle} className="text-[20px] font-medium tracking-[-0.01em] text-ink">
                    Order #
                    {selectedOrder.order_number ||
                      selectedOrder.orderNumber ||
                      selectedOrder.id.slice(0, 8).toUpperCase()}
                  </h3>
                  <p className="text-[12.5px] text-mute">
                    {selectedOrder.created_at
                      ? new Date(selectedOrder.created_at).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })
                      : "Recent order"}
                  </p>
                </div>
                <button
                  onClick={() => setSelectedOrder(null)}
                  aria-label="Close"
                  className="grid size-8 cursor-pointer place-items-center rounded-control text-mute transition-colors hover:bg-well hover:text-ink"
                >
                  <X className="size-4" />
                </button>
              </div>

              {/* Items */}
              <div className="mt-4 max-h-[50vh] space-y-3 overflow-y-auto pr-1">
                {Array.isArray(selectedOrder.items) && selectedOrder.items.length > 0 ? (
                  selectedOrder.items.map((item: DbOrderItem, idx: number) => (
                    <div key={item.id || idx} className="card flex items-center justify-between gap-3 p-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-control border border-line/60 bg-gradient-to-b from-canvas to-well/70 p-1">
                          {item.img ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img src={item.img} alt={item.name} className="h-full w-full object-contain" />
                          ) : (
                            <PartOemBadge oem={item.oem || "OEM"} size="sm" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-[13.5px] font-medium text-ink">{item.name}</p>
                          <p className="truncate text-[12px] text-mute">
                            #{item.oem || "OEM"} · Qty {item.qty || 1}
                          </p>
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-[14px] font-semibold text-ink">
                          {inr((item.price || 0) * (item.qty || 1))}
                        </p>
                        <button
                          onClick={() => handleBuyAgain(item)}
                          className="cursor-pointer text-[12px] text-ink underline decoration-heritage decoration-1 underline-offset-4 hover:text-mute"
                        >
                          Buy again
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="py-4 text-center text-[13px] text-mute">Items recorded in invoice.</p>
                )}
              </div>

              {/* Breakdown */}
              <div className="mt-4 space-y-1 border-t border-line pt-3 text-[12.5px] text-mute">
                <div className="flex justify-between">
                  <span>Status</span>
                  <span className="text-ink">{selectedOrder.status || "Confirmed"}</span>
                </div>
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="text-ink">
                    {inr(selectedOrder.total_amount || selectedOrder.total || selectedOrder.totalAmount || 0)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-line/70 pt-2 text-[15px] font-semibold text-ink">
                  <span>Total amount</span>
                  <span>
                    {inr(selectedOrder.total_amount || selectedOrder.total || selectedOrder.totalAmount || 0)}
                  </span>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-end border-t border-line pt-3">
                <button
                  onClick={() => setSelectedOrder(null)}
                  className="btn-primary h-10 cursor-pointer px-5 text-[13px]"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===== PROFILE HEADER ===== */}
      <section className="shell pt-6 md:pt-8 lg:pt-10">
        <div className="border-b border-line pb-6 md:pb-7">
          <span className="mb-4 block h-px w-12 bg-heritage" aria-hidden />
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-4">
              <div className="relative shrink-0">
                <div
                  style={serifStyle}
                  className="flex size-14 items-center justify-center rounded-full bg-heritage text-[20px] text-white sm:size-16 sm:text-[22px]"
                >
                  {initials}
                </div>
                <span className="absolute bottom-0 right-0 grid size-5 place-items-center rounded-full border border-line bg-canvas">
                  <CheckCircle className="size-3.5 fill-stock/20 text-stock" strokeWidth={1.5} />
                </span>
              </div>

              <div className="min-w-0">
                <h1
                  style={serifStyle}
                  className="text-balance text-[26px] font-medium leading-[1.1] tracking-[-0.02em] text-ink md:text-[34px]"
                >
                  {userProfile.name || "Motorcycle Rider"}
                </h1>

                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13.5px] text-mute">
                  <span className="truncate">{userProfile.email}</span>
                  {userProfile.phone && (
                    <>
                      <span className="hidden text-line sm:inline">·</span>
                      <span>{userProfile.phone}</span>
                    </>
                  )}
                  {userProfile.memberSince && (
                    <>
                      <span className="hidden text-line md:inline">·</span>
                      <span className="hidden text-[12.5px] md:inline">Member since {userProfile.memberSince}</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto">
              <button
                onClick={() => setIsEditProfileOpen(true)}
                className="btn-secondary h-9 cursor-pointer gap-1.5 text-[13px]"
              >
                <Edit3 className="size-3.5" strokeWidth={1.5} />
                <span>Edit profile</span>
              </button>
              <button
                onClick={handleSignOut}
                className="btn-secondary h-9 cursor-pointer gap-1.5 text-[13px] text-mute hover:text-ink"
                title="Sign out"
              >
                <LogOut className="size-3.5" strokeWidth={1.5} />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ===== MOBILE QUICK TILES ===== */}
      <section className="shell mt-5 md:hidden">
        <div className="grid grid-cols-2 gap-3">
          <button onClick={() => setActiveMobileModal("orders")} className={quickTileClass}>
            <div className="relative grid size-10 shrink-0 place-items-center rounded-control bg-well text-heritage">
              <Package className="size-5" strokeWidth={1.5} />
              {orders.length > 0 && (
                <span className="absolute -right-1 -top-1 grid size-4 place-items-center rounded-full bg-heritage text-[10px] text-white">
                  {orders.length}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <span className="block text-[13.5px] font-medium text-ink">Your orders</span>
              <span className="block truncate text-[12px] text-mute">
                {orders.length > 0 ? `${orders.length} orders` : "Order history"}
              </span>
            </div>
          </button>

          <button onClick={() => setActiveMobileModal("wishlist")} className={quickTileClass}>
            <div className="relative grid size-10 shrink-0 place-items-center rounded-control bg-well text-heritage">
              <Heart className="size-5" strokeWidth={1.5} />
              {wishlist.length > 0 && (
                <span className="absolute -right-1 -top-1 grid size-4 place-items-center rounded-full bg-heritage text-[10px] text-white">
                  {wishlist.length}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <span className="block text-[13.5px] font-medium text-ink">Wishlist</span>
              <span className="block truncate text-[12px] text-mute">
                {wishlist.length > 0 ? `${wishlist.length} saved` : "Saved parts"}
              </span>
            </div>
          </button>

          <button onClick={() => setActiveMobileModal("addresses")} className={quickTileClass}>
            <div className="grid size-10 shrink-0 place-items-center rounded-control bg-well text-heritage">
              <MapPin className="size-5" strokeWidth={1.5} />
            </div>
            <div className="min-w-0">
              <span className="block text-[13.5px] font-medium text-ink">Addresses</span>
              <span className="block truncate text-[12px] text-mute">{addresses.length} saved</span>
            </div>
          </button>

          <button onClick={() => setActiveMobileModal("help")} className={quickTileClass}>
            <div className="grid size-10 shrink-0 place-items-center rounded-control bg-well text-heritage">
              <Headphones className="size-5" strokeWidth={1.5} />
            </div>
            <div className="min-w-0">
              <span className="block text-[13.5px] font-medium text-ink">Help desk</span>
              <span className="block truncate text-[12px] text-mute">Direct support</span>
            </div>
          </button>
        </div>
      </section>

      {/* ===== DESKTOP / TABLET QUICK ACCESS ===== */}
      <section className="shell mt-6 hidden md:block">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[
            {
              key: "orders" as const,
              icon: <Package className="size-4 text-heritage" strokeWidth={1.5} />,
              badge: `${orders.length} total`,
              title: "Your orders",
              desc: "View your purchase history, invoices, and reorder genuine consumables.",
              footer: orders.length > 0 ? `${orders.length} recorded orders` : "No order history yet",
            },
            {
              key: "wishlist" as const,
              icon: <Heart className="size-4 text-heritage" strokeWidth={1.5} />,
              badge: `${wishlist.length} items`,
              title: "Wishlist & saved parts",
              desc: "Parts saved to your wishlist for upcoming motorcycle services.",
              footer: wishlist.length > 0 ? `${wishlist.length} parts in wishlist` : "Wishlist is empty",
            },
            {
              key: "addresses" as const,
              icon: <MapPin className="size-4 text-heritage" strokeWidth={1.5} />,
              badge: `${addresses.length} saved`,
              title: "Delivery addresses",
              desc: "Manage doorstep shipping addresses for quick spare parts deliveries.",
              footer: addresses.length > 0 ? `${addresses.length} saved addresses` : "No saved addresses",
            },
            {
              key: "help" as const,
              icon: <Headphones className="size-4 text-heritage" strokeWidth={1.5} />,
              badge: "Active",
              title: "Help & support",
              desc: "24x7 RoyalSpares desk, fitment questions, and chassis verification.",
              footer: "WhatsApp desk & toll-free",
            },
          ].map((c) => (
            <div
              key={c.key}
              onClick={() => setActiveMobileModal(c.key)}
              className="card card-hover flex cursor-pointer flex-col justify-between p-4"
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="grid size-9 place-items-center rounded-control bg-well">{c.icon}</div>
                  <span className="text-[12px] text-mute">{c.badge}</span>
                </div>
                <h4 style={serifStyle} className="mt-3 text-[18px] font-medium tracking-[-0.01em] text-ink">
                  {c.title}
                </h4>
                <p className="mt-1 text-[13px] leading-6 text-mute">{c.desc}</p>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-line/70 pt-3 text-[12.5px] text-mute">
                <span className="truncate">{c.footer}</span>
                <ChevronRight className="size-3.5 shrink-0" strokeWidth={1.5} />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ===== ORDER HISTORY ===== */}
      <section className="shell mt-10">
        <SectionHeading
          title="Order history"
          subtitle="Orders and part purchases recorded under your profile."
          action={
            orders.length > 0 ? (
              <button
                onClick={() => setActiveMobileModal("orders")}
                className="link-action shrink-0 cursor-pointer text-[13px]"
              >
                View all ({orders.length}) <ChevronRight className="size-3.5" strokeWidth={1.5} />
              </button>
            ) : undefined
          }
        />

        {isLoadingOrders ? (
          <div className="rounded-panel border border-line bg-canvas p-10 text-center">
            <Loader2 className="mx-auto mb-2 size-7 animate-spin text-heritage" />
            <p className="text-[13px] text-mute">Loading your orders...</p>
          </div>
        ) : orders.length === 0 ? (
          <div className="rounded-panel border border-line bg-canvas p-10 py-14 text-center">
            <Package className="mx-auto mb-3 size-9 text-mute/50" strokeWidth={1.25} />
            <p style={serifStyle} className="text-[20px] font-medium text-ink">
              No order history yet
            </p>
            <p className="mx-auto mt-1.5 max-w-sm text-[13.5px] leading-6 text-mute">
              You haven&apos;t placed any spare parts orders yet. Once you place an order, its details and invoices will
              appear here.
            </p>
            <Link
              href="/categories"
              className="btn-primary mt-5 inline-flex h-10 items-center gap-1.5 px-5 text-[13px]"
            >
              <ShoppingBag className="size-4" strokeWidth={1.5} />
              <span>Browse motorcycle spares</span>
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((ord) => {
              const { ordId, ordDate, ordTotal, items } = orderView(ord);
              return (
                <div key={ord.id} className="card space-y-4 p-4 md:p-5">
                  <div className="grid grid-cols-2 gap-3 border-b border-line pb-3 text-[13px] md:grid-cols-4">
                    <div>
                      <span className="block text-[12px] text-mute">Order placed</span>
                      <span className="text-ink">{ordDate}</span>
                    </div>
                    <div>
                      <span className="block text-[12px] text-mute">Total amount</span>
                      <span className="font-semibold text-ink">{inr(ordTotal)}</span>
                    </div>
                    <div>
                      <span className="block text-[12px] text-mute">Ship to</span>
                      <span className="block truncate text-ink">
                        {ord.shipping_address || ord.shipTo || userProfile.name}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="block text-[12px] text-mute">Order ID</span>
                      <span className="text-ink">#{ordId}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-[13.5px]">
                    <CheckCircle2 className="size-4 text-stock" strokeWidth={1.5} />
                    <span className="text-ink">{ord.status || "Order confirmed"}</span>
                  </div>

                  {items.length > 0 && (
                    <div className="grid grid-cols-1 items-center gap-4 pt-1 md:grid-cols-12">
                      <div className="space-y-2.5 md:col-span-8">
                        {items.map((item, idx) => (
                          <div key={item.id || idx} className="flex items-center gap-3">
                            <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-control border border-line/60 bg-gradient-to-b from-canvas to-well/70 p-1">
                              {item.img ? (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img src={item.img} alt={item.name} className="h-full w-full object-contain" />
                              ) : (
                                <PartOemBadge oem={item.oem || "OEM"} size="sm" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="truncate text-[13.5px] font-medium text-ink">{item.name}</p>
                              <p className="truncate text-[12px] text-mute">
                                #{item.oem || "OEM"} · Qty {item.qty || 1}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="flex flex-col items-end gap-2 md:col-span-4">
                        {items[0] && (
                          <button
                            onClick={() => handleBuyAgain(items[0])}
                            className="btn-primary h-9 w-full cursor-pointer gap-1.5 px-4 text-[13px] sm:w-auto"
                          >
                            <RotateCcw className="size-3.5" strokeWidth={1.5} />
                            <span>Buy again</span>
                          </button>
                        )}
                        <button
                          onClick={() => setSelectedOrder(ord)}
                          className="btn-secondary h-9 w-full cursor-pointer px-4 text-[13px] sm:w-auto"
                        >
                          View details
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ===== WISHLIST (DESKTOP & TABLET) ===== */}
      <section className="shell mt-10 hidden md:block">
        <SectionHeading
          title={`Saved wishlist (${wishlist.length})`}
          subtitle="Spare parts saved to your personal wishlist."
          action={
            wishlist.length > 0 ? (
              <button
                onClick={() => setActiveMobileModal("wishlist")}
                className="link-action shrink-0 cursor-pointer text-[13px]"
              >
                Open list <ChevronRight className="size-3.5" strokeWidth={1.5} />
              </button>
            ) : undefined
          }
        />

        {isLoadingWishlist ? (
          <div className="rounded-panel border border-line bg-canvas p-8 text-center">
            <Loader2 className="mx-auto mb-2 size-6 animate-spin text-heritage" />
            <p className="text-[13px] text-mute">Loading your wishlist...</p>
          </div>
        ) : wishlist.length === 0 ? (
          <div className="rounded-panel border border-line bg-canvas p-8 py-14 text-center">
            <Heart className="mx-auto mb-3 size-9 text-mute/50" strokeWidth={1.25} />
            <p style={serifStyle} className="text-[20px] font-medium text-ink">
              Your wishlist is empty
            </p>
            <p className="mx-auto mt-1.5 max-w-sm text-[13.5px] leading-6 text-mute">
              Save parts you need for scheduled servicing or modifications.
            </p>
            <Link
              href="/categories"
              className="btn-primary mt-5 inline-flex h-10 items-center gap-1.5 px-5 text-[13px]"
            >
              Explore motorcycle spares
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {wishlist.map((item) => {
              const { name, oem, price, mrp, discountPct, img, fitLabel } = getWishlistView(item);
              return (
                <article key={item.id || item.product_id} className="card card-hover group flex flex-col p-3">
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      href={`/parts/${item.product_id}`}
                      className="min-w-0 truncate text-[12px] font-semibold text-mute transition-colors hover:text-ink"
                    >
                      #{oem}
                    </Link>
                    <button
                      onClick={() => handleRemoveWishlist(item.product_id)}
                      aria-label={`Remove ${name} from wishlist`}
                      title="Remove from wishlist"
                      className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-control text-mute transition-colors hover:bg-well hover:text-danger"
                    >
                      <Trash2 className="size-3.5" strokeWidth={1.5} />
                    </button>
                  </div>

                  <Link
                    href={`/parts/${item.product_id}`}
                    className="mt-2.5 flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-control bg-gradient-to-b from-canvas to-well/70 p-2"
                  >
                    {img ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img src={img} alt={name} className="h-full w-full object-contain" />
                    ) : (
                      <PartOemBadge oem={oem} name={name} />
                    )}
                  </Link>

                  <Link href={`/parts/${item.product_id}`} className="mt-3 block">
                    <h3 className="line-clamp-2 min-h-[2.5rem] text-[14px] font-medium leading-5 text-ink">
                      {name}
                    </h3>
                  </Link>

                  <p className="mt-1.5 flex items-center gap-1 truncate text-[12px] text-stock">
                    <Check className="size-3.5 shrink-0" strokeWidth={1.75} />
                    <span className="truncate">{fitLabel}</span>
                  </p>

                  <div className="mt-auto border-t border-line/70 pt-3">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <span className="text-[19px] font-semibold leading-6 tracking-tight text-ink">
                        {inr(price)}
                      </span>
                      {mrp > price && <span className="text-[12px] text-mute line-through">{inr(mrp)}</span>}
                      {discountPct > 0 && <span className="text-[12px] text-stock">{discountPct}% off</span>}
                    </div>

                    <button
                      onClick={() => handleAddWishlistToCart(item)}
                      className="btn-primary mt-2.5 inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 text-[13px]"
                    >
                      <ShoppingBag className="size-3.5" strokeWidth={1.5} />
                      <span>Move to bag</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* ===== ADDRESSES & PREFERENCES ===== */}
      <section className="shell mt-10">
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Addresses */}
          <div className="space-y-4 rounded-panel border border-line bg-canvas p-5 md:p-6 lg:col-span-6">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div className="flex items-center gap-2.5">
                <MapPin className="size-4 text-heritage" strokeWidth={1.5} />
                <h3 style={serifStyle} className="text-[20px] font-medium tracking-[-0.01em] text-ink">
                  Delivery addresses
                </h3>
              </div>
              <button
                onClick={() => setIsAddAddressOpen(true)}
                className="flex cursor-pointer items-center gap-1 text-[13px] text-ink underline decoration-heritage decoration-1 underline-offset-4 transition-colors hover:text-mute"
              >
                <Plus className="size-3" /> Add new
              </button>
            </div>

            {addresses.length === 0 ? (
              <div className="py-6 text-center text-[13px] text-mute">
                <MapPin className="mx-auto mb-1.5 size-7 text-mute/50" strokeWidth={1.25} />
                <p style={serifStyle} className="text-[18px] font-medium text-ink">
                  No addresses saved yet
                </p>
                <p className="mt-0.5">Add an address for streamlined spare parts checkout.</p>
                <button
                  onClick={() => setIsAddAddressOpen(true)}
                  className="btn-secondary mt-3 inline-flex h-9 cursor-pointer items-center gap-1 px-4 text-[13px]"
                >
                  <Plus className="size-3.5" /> Add delivery address
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {addresses.map((addr) => (
                  <div
                    key={addr.id}
                    className={`space-y-1.5 rounded-card border p-4 ${
                      addr.is_default ? "border-heritage/50" : "border-line"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-[13.5px] font-medium text-ink">
                        {addr.label}
                        {addr.is_default && <span className="text-[12px] font-normal text-stock">Default</span>}
                      </span>
                      <button
                        onClick={() => handleDeleteAddress(addr.id)}
                        className="cursor-pointer text-[12px] text-danger hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                    <p className="text-[13.5px] text-ink">{addr.recipient_name}</p>
                    <p className="text-[12.5px] leading-relaxed text-mute">
                      {addr.address_line1}
                      {addr.address_line2 ? `, ${addr.address_line2}` : ""}
                      {addr.landmark ? `, Near ${addr.landmark}` : ""}
                      <br />
                      {addr.city}, {addr.state} - {addr.postal_code}
                    </p>
                    <p className="text-[12.5px] text-ink">{addr.phone}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Preferences & security */}
          <div className="space-y-3 rounded-panel border border-line bg-canvas p-5 md:p-6 lg:col-span-6">
            <div className="flex items-center gap-2.5 border-b border-line pb-3">
              <Sliders className="size-4 text-heritage" strokeWidth={1.5} />
              <h3 style={serifStyle} className="text-[20px] font-medium tracking-[-0.01em] text-ink">
                Preferences &amp; security
              </h3>
            </div>

            <div className="divide-y divide-line/70">
              {/* WhatsApp alerts */}
              <div className="flex items-center justify-between gap-3 py-3.5">
                <div className="flex items-center gap-3">
                  <div className="grid size-8 shrink-0 place-items-center rounded-full bg-well text-mute">
                    <Bell className="size-4" strokeWidth={1.5} />
                  </div>
                  <div>
                    <h5 className="text-[14px] font-medium text-ink">WhatsApp dispatch &amp; order alerts</h5>
                    <p className="text-[12.5px] text-mute">
                      Updates sent to {userProfile.phone || userProfile.email}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setWhatsappAlerts(!whatsappAlerts);
                    showToast(whatsappAlerts ? "WhatsApp alerts muted" : "WhatsApp alerts enabled");
                  }}
                  aria-pressed={whatsappAlerts}
                  aria-label="Toggle WhatsApp alerts"
                  className={`relative h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors ${
                    whatsappAlerts ? "bg-heritage" : "bg-line"
                  }`}
                >
                  <span
                    className={`absolute top-1 size-4 rounded-full bg-white transition-transform ${
                      whatsappAlerts ? "left-6" : "left-1"
                    }`}
                  />
                </button>
              </div>

              {/* Garage */}
              <div
                onClick={() => router.push("/categories")}
                className="-mx-2 flex cursor-pointer items-center justify-between gap-3 rounded-control px-2 py-3.5 transition-colors hover:bg-well/60"
              >
                <div className="flex items-center gap-3">
                  <div className="grid size-8 shrink-0 place-items-center rounded-full bg-well text-mute">
                    <Bike className="size-4" strokeWidth={1.5} />
                  </div>
                  <div>
                    <h5 className="text-[14px] font-medium text-ink">Motorcycle garage fitment</h5>
                    <p className="text-[12.5px] text-mute">Filter catalog parts by Royal Enfield model</p>
                  </div>
                </div>
                <ChevronRight className="size-4 text-mute" strokeWidth={1.5} />
              </div>
            </div>

            {/* Delete & sign out */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3 text-[13px]">
              <div className="flex items-center gap-4">
                <button
                  onClick={() => setIsDeleteAccountOpen(true)}
                  className="flex cursor-pointer items-center gap-1 text-danger hover:underline"
                >
                  <Trash2 className="size-3.5" strokeWidth={1.5} /> Delete account
                </button>
                <button
                  onClick={handleSignOut}
                  className="inline-flex cursor-pointer items-center gap-1 text-mute transition-colors hover:text-ink"
                >
                  <LogOut className="size-3.5" strokeWidth={1.5} /> Sign out
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===== MOBILE: SIGN OUT & DELETE ===== */}
      <section className="shell mt-6 space-y-3 md:hidden">
        <button
          onClick={handleSignOut}
          className="btn-secondary flex h-11 w-full cursor-pointer items-center justify-center gap-2 text-[13.5px]"
        >
          <LogOut className="size-4 text-mute" strokeWidth={1.5} />
          <span>Sign out</span>
        </button>

        <button
          onClick={() => setIsDeleteAccountOpen(true)}
          className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-control border border-danger/30 bg-danger/5 text-[13.5px] font-medium text-danger transition-colors hover:bg-danger/10"
        >
          <Trash2 className="size-4" strokeWidth={1.5} />
          <span>Delete account</span>
        </button>
      </section>
    </div>
  );
}