"use client";

import { useState, useEffect, useRef, useCallback } from "react";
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
  ShieldCheck,
  CheckCircle2,
  ChevronRight,
  Star,
  FileText,
  Lock,
  Bell,
  Bike,
  LogOut,
  Edit3,
  Plus,
  X,
  Search,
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
      <div className="min-h-[65vh] flex flex-col items-center justify-center p-6 text-center bg-offset">
        <div className="size-10 rounded-full border-2 border-heritage border-t-transparent animate-spin mb-4" />
        <p className="text-[14px] font-semibold text-ink">Loading Rider Account...</p>
        <p className="text-[12px] text-mute mt-1">Retrieving profile, order records, and wishlist from database</p>
      </div>
    );
  }

  // 2. Auth Guard: If user is not logged in, show the login page
  if (!currentUser) {
    return (
      <div className="min-h-[75vh] bg-offset text-ink py-8 md:py-12">
        <div className="shell max-w-md mx-auto mb-6 text-center">
          <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-heritage bg-heritage/10 px-3 py-1 rounded-full mb-2">
            Rider Authentication Required
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Sign In to Your Account</h1>
          <p className="text-[13px] text-mute mt-1">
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

  return (
    <div className="min-h-screen bg-offset text-ink pb-24 md:pb-20 lg:pb-16">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-20 right-4 z-[80] rounded-card bg-ink text-white px-4 py-2.5 shadow-xl text-xs flex items-center gap-2 animate-in fade-in slide-in-from-top-2">
          <CheckCircle2 className="size-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: MOBILE ORDERS MODAL / DRAWER */}
      {/* ======================================================== */}
      {activeMobileModal === "orders" && (
        <div className="fixed inset-0 z-[70] overflow-y-auto" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm" onClick={() => setActiveMobileModal(null)} />
          <div className="flex min-h-full items-end sm:items-center justify-center p-0 sm:p-4">
            <div className="relative w-full max-w-lg rounded-t-[24px] sm:rounded-panel border border-line bg-canvas p-5 sm:p-6 shadow-2xl max-h-[85vh] flex flex-col">
              <div className="w-12 h-1.5 rounded-full bg-line mx-auto mb-2 sm:hidden" />
              <div className="flex items-center justify-between border-b border-line pb-3">
                <div className="flex items-center gap-2">
                  <Package className="size-5 text-heritage" />
                  <h3 className="text-[16px] font-bold text-ink">Your Orders &amp; History</h3>
                </div>
                <button
                  onClick={() => setActiveMobileModal(null)}
                  className="grid size-8 place-items-center rounded-control hover:bg-well text-mute hover:text-ink cursor-pointer"
                >
                  <X className="size-4" />
                </button>
              </div>

              <div className="mt-4 flex-1 overflow-y-auto space-y-4 pr-1">
                {orders.length === 0 ? (
                  <div className="py-12 text-center text-mute text-xs">
                    <Package className="mx-auto size-8 text-mute/40 mb-2" />
                    <p className="font-semibold text-ink text-[13px]">No order history available</p>
                    <p className="mt-1">You haven&apos;t placed any orders yet.</p>
                  </div>
                ) : (
                  orders.map((ord) => {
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

                    return (
                      <div key={ord.id} className="rounded-card border border-line bg-well/70 p-3.5 space-y-3">
                        <div className="flex items-center justify-between border-b border-line/60 pb-2 text-[12px]">
                          <span className="font-bold text-ink">#{ordId}</span>
                          <span className="text-mute">{ordDate}</span>
                        </div>

                        {items.length > 0 && (
                          <div className="space-y-2">
                            {items.map((item, idx) => (
                              <div key={item.id || idx} className="flex items-center gap-2.5">
                                <div className="size-11 rounded-md bg-canvas border border-line p-1 flex items-center justify-center shrink-0">
                                  {item.img ? (
                                    /* eslint-disable-next-line @next/next/no-img-element */
                                    <img src={item.img} alt={item.name} className="h-full w-full object-contain" />
                                  ) : (
                                    <PartOemBadge oem={item.oem || "OEM"} size="sm" />
                                  )}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="text-[12px] font-semibold text-ink truncate">{item.name}</p>
                                  <p className="text-[11px] text-mute font-mono">
                                    OEM #{item.oem || "OEM"} · Qty: {item.qty || 1} · {inr(item.price || 0)}
                                  </p>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="pt-2 border-t border-line/60 flex items-center justify-between">
                          <span className="text-[13px] font-bold text-ink">Total: {inr(ordTotal)}</span>
                          <div className="flex items-center gap-2">
                            {items[0] && (
                              <button
                                onClick={() => handleBuyAgain(items[0])}
                                className="btn-primary h-7 px-3 text-[11px] gap-1 cursor-pointer"
                              >
                                <RotateCcw className="size-3" /> Reorder
                              </button>
                            )}
                            <button
                              onClick={() => {
                                setActiveMobileModal(null);
                                setSelectedOrder(ord);
                              }}
                              className="btn-secondary h-7 px-2.5 text-[11px] cursor-pointer"
                            >
                              Details
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: WISHLIST MODAL / DRAWER */}
      {/* ======================================================== */}
      {activeMobileModal === "wishlist" && (
        <div className="fixed inset-0 z-[70] overflow-y-auto" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm" onClick={() => setActiveMobileModal(null)} />
          <div className="flex min-h-full items-end sm:items-center justify-center p-0 sm:p-4">
            <div className="relative w-full max-w-lg rounded-t-[24px] sm:rounded-panel border border-line bg-canvas p-5 sm:p-6 shadow-2xl max-h-[85vh] flex flex-col">
              <div className="w-12 h-1.5 rounded-full bg-line mx-auto mb-2 sm:hidden" />
              <div className="flex items-center justify-between border-b border-line pb-3">
                <div className="flex items-center gap-2">
                  <Heart className="size-5 text-heritage" />
                  <h3 className="text-[16px] font-bold text-ink">Saved Wishlist ({wishlist.length})</h3>
                </div>
                <button
                  onClick={() => setActiveMobileModal(null)}
                  className="grid size-8 place-items-center rounded-control hover:bg-well text-mute hover:text-ink cursor-pointer"
                >
                  <X className="size-4" />
                </button>
              </div>

              <div className="mt-4 flex-1 overflow-y-auto space-y-3 pr-1">
                {isLoadingWishlist ? (
                  <div className="py-12 text-center text-mute text-xs">
                    <Loader2 className="mx-auto size-6 animate-spin text-heritage mb-2" />
                    <p>Loading saved wishlist from database...</p>
                  </div>
                ) : wishlist.length === 0 ? (
                  <div className="py-12 text-center text-mute text-[13px]">
                    <Heart className="mx-auto size-8 text-mute/50 mb-2" />
                    <p className="font-semibold text-ink">Your wishlist is empty</p>
                    <p className="text-[12px] text-mute mt-1">Explore motorcycle spares and save items for your garage.</p>
                    <Link
                      href="/categories"
                      onClick={() => setActiveMobileModal(null)}
                      className="btn-primary h-8 px-4 text-[12px] mt-4 inline-flex items-center gap-1.5"
                    >
                      Browse Spares
                    </Link>
                  </div>
                ) : (
                  wishlist.map((item) => {
                    const prod = Array.isArray(item.products) ? item.products[0] : item.products;
                    const name = prod?.name || "Genuine OEM Part";
                    const oem = prod?.oem_ref || item.product_id;
                    const price = prod?.pricing?.price ?? prod?.price_inr ?? 0;
                    const mrp = prod?.pricing?.mrp ?? prod?.mrp_inr ?? price;
                    const discountPct =
                      prod?.pricing?.discountPercentage ??
                      (mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0);
                    const img = Array.isArray(prod?.images) && prod.images.length > 0 ? prod.images[0] : "";
                    const fitLabel = formatShortFitText(
                      prod?.fitment?.headline || prod?.category?.bike,
                      name
                    );

                    return (
                      <article
                        key={item.id || item.product_id}
                        className="rounded-card border border-line bg-canvas overflow-hidden shadow-sm flex items-stretch"
                      >
                        {/* Left Side: Full-height Image */}
                        <Link
                          href={`/parts/${item.product_id}`}
                          onClick={() => setActiveMobileModal(null)}
                          className="relative w-28 shrink-0 bg-well/40 border-r border-line/60 p-2.5 flex items-center justify-center overflow-hidden"
                        >
                          {img ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={img}
                              alt={name}
                              className="h-full w-full max-h-36 object-contain"
                            />
                          ) : (
                            <PartOemBadge oem={oem} name={name} />
                          )}
                        </Link>

                        {/* Right Side: 1. OEM, 2. Name, 3. Fits, 4. Price, 5. Remove & Move to Bag */}
                        <div className="flex-1 min-w-0 p-3 flex flex-col justify-between gap-1.5">
                          <div className="space-y-1">
                            {/* 1. OEM */}
                            <div className="flex items-center justify-between gap-1.5">
                              <Link
                                href={`/parts/${item.product_id}`}
                                onClick={() => setActiveMobileModal(null)}
                                className="part-ref text-[10px] truncate hover:underline"
                              >
                                OEM #{oem}
                              </Link>
                            </div>

                            {/* 2. Name */}
                            <Link
                              href={`/parts/${item.product_id}`}
                              onClick={() => setActiveMobileModal(null)}
                              className="block"
                            >
                              <h4 className="text-[13px] font-semibold text-ink line-clamp-2 leading-snug">
                                {name}
                              </h4>
                            </Link>

                            {/* 3. Fits */}
                            <p className="text-[11px] text-stock font-medium flex items-center gap-1 truncate">
                              <Check className="size-3 shrink-0" />
                              <span className="truncate">{fitLabel}</span>
                            </p>

                            {/* 4. Price */}
                            <div className="pt-0.5 flex items-baseline flex-wrap gap-1.5">
                              <span className="text-[16px] font-bold text-ink">{inr(price)}</span>
                              {mrp > price && (
                                <span className="font-mono text-[11px] text-mute line-through">
                                  {inr(mrp)}
                                </span>
                              )}
                              {discountPct > 0 && (
                                <span className="rounded bg-stock/10 px-1 py-0.5 font-mono text-[10px] font-semibold text-stock">
                                  {discountPct}% OFF
                                </span>
                              )}
                            </div>
                          </div>

                          {/* 5. Remove & Move to Bag */}
                          <div className="pt-1.5 mt-0.5 border-t border-line/60 flex items-center justify-between gap-2">
                            <button
                              onClick={() => handleRemoveWishlist(item.product_id)}
                              className="text-[11px] text-danger font-medium hover:underline cursor-pointer inline-flex items-center gap-1"
                            >
                              <Trash2 className="size-3" />
                              <span>Remove</span>
                            </button>

                            <button
                              onClick={() => handleAddWishlistToCart(item)}
                              className="btn-primary h-8 px-3 text-[12px] font-semibold shrink-0 gap-1 cursor-pointer"
                            >
                              <ShoppingBag className="size-3" />
                              <span>Add</span>
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: ADDRESSES MODAL / DRAWER */}
      {/* ======================================================== */}
      {activeMobileModal === "addresses" && (
        <div className="fixed inset-0 z-[70] overflow-y-auto" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm" onClick={() => setActiveMobileModal(null)} />
          <div className="flex min-h-full items-end sm:items-center justify-center p-0 sm:p-4">
            <div className="relative w-full max-w-lg rounded-t-[24px] sm:rounded-panel border border-line bg-canvas p-5 sm:p-6 shadow-2xl max-h-[85vh] flex flex-col">
              <div className="w-12 h-1.5 rounded-full bg-line mx-auto mb-2 sm:hidden" />
              <div className="flex items-center justify-between border-b border-line pb-3">
                <div className="flex items-center gap-2">
                  <MapPin className="size-5 text-heritage" />
                  <h3 className="text-[16px] font-bold text-ink">Saved Delivery Addresses</h3>
                </div>
                <button
                  onClick={() => setActiveMobileModal(null)}
                  className="grid size-8 place-items-center rounded-control hover:bg-well text-mute hover:text-ink cursor-pointer"
                >
                  <X className="size-4" />
                </button>
              </div>

              <div className="mt-4 flex-1 overflow-y-auto space-y-3 pr-1">
                {addresses.length === 0 ? (
                  <div className="py-8 text-center text-mute text-xs">
                    <MapPin className="mx-auto size-8 text-mute/40 mb-2" />
                    <p className="font-semibold text-ink text-[13px]">No delivery addresses saved yet</p>
                    <p className="mt-1">Add a shipping address for rapid one-click spare checkouts.</p>
                  </div>
                ) : (
                  addresses.map((addr) => (
                    <div
                      key={addr.id}
                      className={`rounded-card border p-3.5 space-y-2 ${
                        addr.is_default ? "border-heritage bg-heritage/5 ring-1 ring-heritage" : "border-line bg-well/70"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[12px] font-semibold text-ink flex items-center gap-1.5">
                          {addr.label}
                          {addr.is_default && (
                            <span className="rounded bg-stock/15 text-stock px-1.5 py-0.5 text-[9px] font-semibold">
                              Default
                            </span>
                          )}
                        </span>
                        <button
                          onClick={() => handleDeleteAddress(addr.id)}
                          className="text-[12px] text-danger hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>

                      <p className="text-[13px] font-medium text-ink">{addr.recipient_name}</p>
                      <p className="text-[12px] text-mute leading-relaxed">
                        {addr.address_line1}
                        {addr.address_line2 ? `, ${addr.address_line2}` : ""}
                        {addr.landmark ? `, Near ${addr.landmark}` : ""}
                        <br />
                        {addr.city}, {addr.state} - {addr.postal_code}
                      </p>
                      <p className="text-[12px] text-ink font-medium">{addr.phone}</p>
                    </div>
                  ))
                )}
              </div>

              <div className="mt-4 pt-3 border-t border-line">
                <button
                  onClick={() => {
                    setActiveMobileModal(null);
                    setIsAddAddressOpen(true);
                  }}
                  className="btn-primary w-full h-10 text-[13px] font-semibold gap-1.5 cursor-pointer"
                >
                  <Plus className="size-4" /> Add New Address
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: HELP CENTER MODAL */}
      {/* ======================================================== */}
      {activeMobileModal === "help" && (
        <div className="fixed inset-0 z-[70] overflow-y-auto" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm" onClick={() => setActiveMobileModal(null)} />
          <div className="flex min-h-full items-end sm:items-center justify-center p-0 sm:p-4">
            <div className="relative w-full max-w-lg rounded-t-[24px] sm:rounded-panel border border-line bg-canvas p-5 sm:p-6 shadow-2xl max-h-[85vh] flex flex-col">
              <div className="w-12 h-1.5 rounded-full bg-line mx-auto mb-2 sm:hidden" />
              <div className="flex items-center justify-between border-b border-line pb-3">
                <div className="flex items-center gap-2">
                  <Headphones className="size-5 text-heritage" />
                  <h3 className="text-[16px] font-bold text-ink">RoyalSpares Rider Support</h3>
                </div>
                <button
                  onClick={() => setActiveMobileModal(null)}
                  className="grid size-8 place-items-center rounded-control hover:bg-well text-mute hover:text-ink cursor-pointer"
                >
                  <X className="size-4" />
                </button>
              </div>

              <div className="mt-4 flex-1 overflow-y-auto space-y-3 pr-1">
                <div className="rounded-card border border-stock/30 bg-stock/5 p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[13px] text-stock flex items-center gap-1.5">
                      <MessageSquare className="size-4" /> Technician Help Desk
                    </span>
                    <span className="rounded bg-stock/20 text-stock text-[9px] font-bold px-1.5 py-0.2">Online</span>
                  </div>
                  <p className="text-[12px] text-mute leading-normal">
                    Connect directly with our mechanics for chassis fitment, wiring, and OEM compatibility assistance.
                  </p>
                  <a
                    href="https://wa.me/919845018274?text=Hello%20RoyalSpares%2C%20I%20need%20part%20fitment%20help"
                    target="_blank"
                    rel="noreferrer"
                    className="btn-primary h-8 w-full text-[12px] gap-1.5 cursor-pointer justify-center"
                  >
                    <Send className="size-3" /> Chat on WhatsApp
                  </a>
                </div>

                <div className="rounded-card border border-line bg-well p-3.5 flex items-center justify-between">
                  <div>
                    <h5 className="text-[13px] font-semibold text-ink flex items-center gap-1.5">
                      <PhoneCall className="size-3.5 text-heritage" /> Direct Toll-Free Helpline
                    </h5>
                    <p className="text-[11px] text-mute">1800-420-7727 (Mon – Sat, 9 AM – 8 PM)</p>
                  </div>
                  <a
                    href="tel:18004207727"
                    className="btn-secondary h-8 px-3 text-[11px] cursor-pointer inline-flex items-center"
                  >
                    Call
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: DELETE ACCOUNT CONFIRMATION */}
      {/* ======================================================== */}
      {isDeleteAccountOpen && (
        <div className="fixed inset-0 z-[70] overflow-y-auto" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-ink/50 backdrop-blur-sm transition-opacity"
            onClick={() => {
              if (!isDeleting) setIsDeleteAccountOpen(false);
            }}
          />
          <div className="flex min-h-full items-end sm:items-center justify-center p-0 sm:p-4">
            <div className="relative w-full max-w-md rounded-t-[24px] sm:rounded-panel border border-danger/30 bg-canvas p-6 shadow-2xl space-y-4">
              <div className="w-12 h-1.5 rounded-full bg-line mx-auto mb-1 sm:hidden" />

              <div className="flex items-start gap-3 text-danger">
                <div className="size-10 rounded-full bg-danger/10 flex items-center justify-center shrink-0 mt-0.5">
                  <AlertTriangle className="size-5 text-danger" />
                </div>
                <div>
                  <h3 className="text-[17px] font-bold text-ink">
                    Delete your account permanently? This cannot be undone.
                  </h3>
                  <p className="text-[12px] text-mute mt-1">
                    Your account and associated database records will be permanently erased.
                  </p>
                </div>
              </div>

              <div className="rounded-control border border-danger/20 bg-danger/5 p-3.5 text-[12px] text-ink/90 leading-relaxed">
                Are you sure you want to permanently delete your account for <strong>{userProfile.email || currentUser?.email}</strong>? All your data across profile, orders, and wishlist will be permanently removed.
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setIsDeleteAccountOpen(false)}
                  className="btn-secondary h-10 px-4 text-[13px] cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={handleDeleteAccount}
                  className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-control bg-danger text-white text-[13px] font-semibold hover:opacity-90 transition-opacity cursor-pointer shadow-sm disabled:opacity-50"
                >
                  {isDeleting ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      <span>Deleting account...</span>
                    </>
                  ) : (
                    <>
                      <Trash2 className="size-4" />
                      <span>Delete Account Permanently</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: EDIT PROFILE */}
      {/* ======================================================== */}
      {isEditProfileOpen && (
        <div className="fixed inset-0 z-[70] overflow-y-auto" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm" onClick={() => setIsEditProfileOpen(false)} />
          <div className="flex min-h-full items-center justify-center p-4">
            <div className="relative w-full max-w-md rounded-panel border border-line bg-canvas p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-line pb-3">
                <h3 className="text-[16px] font-bold text-ink">Edit Rider Profile</h3>
                <button
                  onClick={() => setIsEditProfileOpen(false)}
                  className="grid size-8 place-items-center rounded-control hover:bg-well text-mute hover:text-ink cursor-pointer"
                >
                  <X className="size-4" />
                </button>
              </div>

              <form onSubmit={handleSaveProfile} className="mt-4 space-y-4">
                <div>
                  <label className="text-[12px] text-mute font-medium block mb-1">Full Name</label>
                  <input
                    type="text"
                    value={userProfile.name}
                    onChange={(e) => setUserProfile({ ...userProfile, name: e.target.value })}
                    className="field h-10 text-[13px]"
                    required
                  />
                </div>

                <div>
                  <label className="text-[12px] text-mute font-medium block mb-1">Email Address</label>
                  <input
                    type="email"
                    value={userProfile.email}
                    disabled
                    className="field h-10 text-[13px] bg-well text-mute cursor-not-allowed"
                  />
                  <p className="text-[11px] text-mute mt-1">Verified login email tied to your database record.</p>
                </div>

                <div>
                  <label className="text-[12px] text-mute font-medium block mb-1">Phone Number</label>
                  <input
                    type="tel"
                    value={userProfile.phone}
                    placeholder="+91 98765 43210"
                    onChange={(e) => setUserProfile({ ...userProfile, phone: e.target.value })}
                    className="field h-10 text-[13px]"
                  />
                </div>

                <div className="pt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsEditProfileOpen(false)}
                    className="btn-secondary h-9 px-4 text-[13px] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn-primary h-9 px-4 text-[13px] cursor-pointer">
                    Save to Database
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: ADD NEW ADDRESS */}
      {/* ======================================================== */}
      {isAddAddressOpen && (
        <div className="fixed inset-0 z-[70] overflow-y-auto" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm" onClick={() => setIsAddAddressOpen(false)} />
          <div className="flex min-h-full items-center justify-center p-4">
            <div className="relative w-full max-w-md rounded-panel border border-line bg-canvas p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-line pb-3">
                <h3 className="text-[16px] font-bold text-ink">Add Delivery Address</h3>
                <button
                  onClick={() => setIsAddAddressOpen(false)}
                  className="grid size-8 place-items-center rounded-control hover:bg-well text-mute hover:text-ink cursor-pointer"
                >
                  <X className="size-4" />
                </button>
              </div>

              <form onSubmit={handleSaveAddress} className="mt-4 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[12px] text-mute font-medium block mb-1">Address Label</label>
                    <input
                      type="text"
                      value={newAddress.label}
                      placeholder="Home / Workshop / Garage"
                      onChange={(e) => setNewAddress({ ...newAddress, label: e.target.value })}
                      className="field h-9 text-[13px]"
                      required
                    />
                  </div>
                  <div>
                    <label className="text-[12px] text-mute font-medium block mb-1">Contact Phone</label>
                    <input
                      type="tel"
                      value={newAddress.phone}
                      placeholder={userProfile.phone || "+91 98765 43210"}
                      onChange={(e) => setNewAddress({ ...newAddress, phone: e.target.value })}
                      className="field h-9 text-[13px]"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[12px] text-mute font-medium block mb-1">Recipient Name</label>
                  <input
                    type="text"
                    value={newAddress.recipient_name}
                    placeholder={userProfile.name || "Recipient Full Name"}
                    onChange={(e) => setNewAddress({ ...newAddress, recipient_name: e.target.value })}
                    className="field h-9 text-[13px]"
                    required
                  />
                </div>

                <div>
                  <label className="text-[12px] text-mute font-medium block mb-1">Address Line 1 (House No., Street)</label>
                  <input
                    type="text"
                    value={newAddress.address_line1}
                    placeholder="e.g. Flat 302, Green Glen Layout"
                    onChange={(e) => setNewAddress({ ...newAddress, address_line1: e.target.value })}
                    className="field h-9 text-[13px]"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[12px] text-mute font-medium block mb-1">Address Line 2 (Optional)</label>
                    <input
                      type="text"
                      value={newAddress.address_line2}
                      placeholder="Area, Sector"
                      onChange={(e) => setNewAddress({ ...newAddress, address_line2: e.target.value })}
                      className="field h-9 text-[13px]"
                    />
                  </div>
                  <div>
                    <label className="text-[12px] text-mute font-medium block mb-1">Landmark (Optional)</label>
                    <input
                      type="text"
                      value={newAddress.landmark}
                      placeholder="e.g. Near Water Tank"
                      onChange={(e) => setNewAddress({ ...newAddress, landmark: e.target.value })}
                      className="field h-9 text-[13px]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="text-[12px] text-mute font-medium block mb-1">City</label>
                    <input
                      type="text"
                      value={newAddress.city}
                      placeholder="Bengaluru"
                      onChange={(e) => setNewAddress({ ...newAddress, city: e.target.value })}
                      className="field h-9 text-[13px]"
                      required
                    />
                  </div>
                  <div>
                    <label className="text-[12px] text-mute font-medium block mb-1">State</label>
                    <input
                      type="text"
                      value={newAddress.state}
                      placeholder="Karnataka"
                      onChange={(e) => setNewAddress({ ...newAddress, state: e.target.value })}
                      className="field h-9 text-[13px]"
                      required
                    />
                  </div>
                  <div>
                    <label className="text-[12px] text-mute font-medium block mb-1">PIN Code</label>
                    <input
                      type="text"
                      value={newAddress.postal_code}
                      placeholder="560001"
                      onChange={(e) => setNewAddress({ ...newAddress, postal_code: e.target.value })}
                      className="field h-9 text-[13px]"
                      required
                    />
                  </div>
                </div>

                <div className="pt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsAddAddressOpen(false)}
                    className="btn-secondary h-9 px-4 text-[13px] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn-primary h-9 px-4 text-[13px] cursor-pointer">
                    Save Address
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: ORDER DETAILS */}
      {/* ======================================================== */}
      {selectedOrder && (
        <div className="fixed inset-0 z-[70] overflow-y-auto" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm" onClick={() => setSelectedOrder(null)} />
          <div className="flex min-h-full items-center justify-center p-4">
            <div className="relative w-full max-w-lg rounded-panel border border-line bg-canvas p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-line pb-3">
                <div>
                  <span className="text-[11px] font-semibold text-mute">Order Details</span>
                  <h3 className="text-[16px] font-bold text-ink">
                    Order #{selectedOrder.order_number || selectedOrder.orderNumber || selectedOrder.id.slice(0, 8).toUpperCase()}
                  </h3>
                  <p className="text-[12px] text-mute">
                    {selectedOrder.created_at
                      ? new Date(selectedOrder.created_at).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })
                      : "Recent Order"}
                  </p>
                </div>
                <button
                  onClick={() => setSelectedOrder(null)}
                  className="grid size-8 place-items-center rounded-control hover:bg-well text-mute hover:text-ink cursor-pointer"
                >
                  <X className="size-4" />
                </button>
              </div>

              {/* Items List */}
              <div className="mt-4 space-y-3 max-h-[50vh] overflow-y-auto pr-1">
                {Array.isArray(selectedOrder.items) && selectedOrder.items.length > 0 ? (
                  selectedOrder.items.map((item: DbOrderItem, idx: number) => (
                    <div
                      key={item.id || idx}
                      className="flex items-center justify-between gap-3 p-3 rounded-card border border-line bg-well"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="size-12 rounded-lg bg-canvas border border-line overflow-hidden p-1 shrink-0 flex items-center justify-center">
                          {item.img ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img src={item.img} alt={item.name} className="h-full w-full object-contain" />
                          ) : (
                            <PartOemBadge oem={item.oem || "OEM"} size="sm" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-[13px] font-medium text-ink truncate">{item.name}</p>
                          <p className="text-[11px] text-mute truncate">
                            OEM #{item.oem || "OEM"} · Qty: {item.qty || 1}
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-[13px] font-bold text-ink">{inr((item.price || 0) * (item.qty || 1))}</p>
                        <button
                          onClick={() => handleBuyAgain(item)}
                          className="text-[12px] font-semibold text-heritage hover:underline cursor-pointer"
                        >
                          Buy Again
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-[13px] text-mute py-4 text-center">Items recorded in invoice.</p>
                )}
              </div>

              {/* Price Breakdown */}
              <div className="mt-4 pt-3 border-t border-line text-[12px] space-y-1 text-mute">
                <div className="flex justify-between">
                  <span>Status:</span>
                  <span className="text-ink font-semibold">{selectedOrder.status || "Confirmed"}</span>
                </div>
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span className="text-ink font-semibold">
                    {inr(selectedOrder.total_amount || selectedOrder.total || selectedOrder.totalAmount || 0)}
                  </span>
                </div>
                <div className="flex justify-between text-[14px] text-ink font-bold pt-2 border-t border-line/60">
                  <span>Total Amount:</span>
                  <span>
                    {inr(selectedOrder.total_amount || selectedOrder.total || selectedOrder.totalAmount || 0)}
                  </span>
                </div>
              </div>

              <div className="mt-5 pt-3 border-t border-line flex items-center justify-end">
                <button
                  onClick={() => setSelectedOrder(null)}
                  className="btn-primary h-9 px-5 text-[13px] cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* TOP USER PROFILE HEADER CARD (DB-DRIVEN) */}
      {/* ======================================================== */}
      <section className="shell pt-6 md:pt-8 lg:pt-10">
        <div className="rounded-card border border-line bg-canvas p-5 md:p-6 lg:p-7 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              {/* Avatar with Verified Shield */}
              <div className="relative">
                <div className="size-14 sm:size-16 rounded-full bg-heritage text-white flex items-center justify-center font-bold text-lg sm:text-xl shrink-0 shadow-inner">
                  {initials}
                </div>
                <span className="absolute bottom-0 right-0 grid size-5 place-items-center rounded-full bg-canvas border border-line text-stock shadow-sm">
                  <CheckCircle className="size-3.5 text-stock fill-stock/20" />
                </span>
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-ink">
                    {userProfile.name || "Motorcycle Rider"}
                  </h1>
                  {/* <span className="rounded bg-well border border-line px-2 py-0.5 text-[11px] font-medium text-mute">
                    {userProfile.clubTier}
                  </span> */}
                </div>

                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-mute">
                  <span>{userProfile.email}</span>
                  {userProfile.phone && (
                    <>
                      <span className="text-line hidden sm:inline">·</span>
                      <span>{userProfile.phone}</span>
                    </>
                  )}
                  {userProfile.memberSince && (
                    <>
                      <span className="text-line hidden md:inline">·</span>
                      <span className="text-[12px] text-mute/80 hidden md:inline">
                        Member since {userProfile.memberSince}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto">
              <button
                onClick={() => setIsEditProfileOpen(true)}
                className="btn-secondary h-9 text-[13px] gap-1.5 cursor-pointer"
              >
                <Edit3 className="size-3.5" />
                <span>Edit Profile</span>
              </button>
              <button
                onClick={handleSignOut}
                className="btn-secondary h-9 text-[13px] gap-1.5 cursor-pointer text-mute hover:text-ink"
                title="Sign Out"
              >
                <LogOut className="size-3.5" />
                <span className="sm:inline">Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ======================================================== */}
      {/* MOBILE-ONLY TOP QUICK TILES (< 768px) */}
      {/* ======================================================== */}
      <section className="shell mt-4 md:hidden">
        <div className="grid grid-cols-2 gap-3">
          {/* Tile 1: Orders */}
          <button
            onClick={() => setActiveMobileModal("orders")}
            className="flex items-center gap-3 rounded-card border border-line bg-canvas p-3.5 cursor-pointer hover:border-heritage active:scale-[0.98] transition-all text-left"
          >
            <div className="relative grid size-10 place-items-center rounded-xl bg-heritage/10 text-heritage shrink-0">
              <Package className="size-5" />
              {orders.length > 0 && (
                <span className="absolute -top-1 -right-1 grid size-4 place-items-center rounded-full bg-heritage text-[9px] font-bold text-white">
                  {orders.length}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <span className="text-[13px] font-semibold text-ink block">Your Orders</span>
              <span className="text-[11px] text-mute block truncate">
                {orders.length > 0 ? `${orders.length} orders` : "Order history"}
              </span>
            </div>
          </button>

          {/* Tile 2: Wishlist */}
          <button
            onClick={() => setActiveMobileModal("wishlist")}
            className="flex items-center gap-3 rounded-card border border-line bg-canvas p-3.5 cursor-pointer hover:border-heritage active:scale-[0.98] transition-all text-left"
          >
            <div className="relative grid size-10 place-items-center rounded-xl bg-pink-50 text-pink-600 shrink-0">
              <Heart className="size-5" />
              {wishlist.length > 0 && (
                <span className="absolute -top-1 -right-1 grid size-4 place-items-center rounded-full bg-pink-500 text-[9px] font-bold text-white">
                  {wishlist.length}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <span className="text-[13px] font-semibold text-ink block">Wishlist</span>
              <span className="text-[11px] text-mute block truncate">
                {wishlist.length > 0 ? `${wishlist.length} saved` : "Saved parts"}
              </span>
            </div>
          </button>

          {/* Tile 3: Addresses */}
          <button
            onClick={() => setActiveMobileModal("addresses")}
            className="flex items-center gap-3 rounded-card border border-line bg-canvas p-3.5 cursor-pointer hover:border-heritage active:scale-[0.98] transition-all text-left"
          >
            <div className="grid size-10 place-items-center rounded-xl bg-blue-50 text-blue-600 shrink-0">
              <MapPin className="size-5" />
            </div>
            <div className="min-w-0">
              <span className="text-[13px] font-semibold text-ink block">Addresses</span>
              <span className="text-[11px] text-mute block truncate">{addresses.length} saved</span>
            </div>
          </button>

          {/* Tile 4: Help */}
          <button
            onClick={() => setActiveMobileModal("help")}
            className="flex items-center gap-3 rounded-card border border-line bg-canvas p-3.5 cursor-pointer hover:border-heritage active:scale-[0.98] transition-all text-left"
          >
            <div className="grid size-10 place-items-center rounded-xl bg-amber-50 text-amber-600 shrink-0">
              <Headphones className="size-5" />
            </div>
            <div className="min-w-0">
              <span className="text-[13px] font-semibold text-ink block">Help Desk</span>
              <span className="text-[11px] text-mute block truncate">Direct support</span>
            </div>
          </button>
        </div>
      </section>

      {/* ======================================================== */}
      {/* DESKTOP & TABLET: QUICK ACCESS CARDS */}
      {/* ======================================================== */}
      <section className="shell mt-6 hidden md:block">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: Orders */}
          <div
            onClick={() => setActiveMobileModal("orders")}
            className="card card-hover p-4 bg-canvas border border-line rounded-card flex flex-col justify-between cursor-pointer"
          >
            <div>
              <div className="flex items-center justify-between">
                <div className="size-9 rounded-control bg-well flex items-center justify-center text-ink">
                  <Package className="size-4 text-heritage" />
                </div>
                <span className="rounded bg-well px-2 py-0.5 text-[10px] font-semibold text-mute">
                  {orders.length} Total
                </span>
              </div>
              <h4 className="text-[15px] font-semibold text-ink mt-3">Your Orders</h4>
              <p className="text-[12px] text-mute mt-1 leading-normal">
                View your purchase history, invoices, and reorder genuine consumables.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-line/60">
              <span className="inline-flex items-center gap-1 text-[12px] text-mute bg-well px-2 py-1 rounded">
                {orders.length > 0 ? `${orders.length} recorded orders` : "No order history available"}
              </span>
            </div>
          </div>

          {/* Card 2: Wishlist */}
          <div
            onClick={() => setActiveMobileModal("wishlist")}
            className="card card-hover p-4 bg-canvas border border-line rounded-card flex flex-col justify-between cursor-pointer"
          >
            <div>
              <div className="flex items-center justify-between">
                <div className="size-9 rounded-control bg-pink-50 flex items-center justify-center text-pink-600">
                  <Heart className="size-4" />
                </div>
                <span className="rounded bg-pink-50 text-pink-600 px-2 py-0.5 text-[10px] font-semibold">
                  {wishlist.length} Items
                </span>
              </div>
              <h4 className="text-[15px] font-semibold text-ink mt-3">Wishlist &amp; Saved Parts</h4>
              <p className="text-[12px] text-mute mt-1 leading-normal">
                Parts saved to your database wishlist for upcoming motorcycle services.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-line/60">
              <span className="inline-flex items-center gap-1 text-[12px] text-mute bg-well px-2 py-1 rounded truncate max-w-full">
                {wishlist.length > 0 ? `${wishlist.length} parts in wishlist` : "Wishlist is empty"}
              </span>
            </div>
          </div>

          {/* Card 3: Saved Addresses */}
          <div
            onClick={() => setActiveMobileModal("addresses")}
            className="card card-hover p-4 bg-canvas border border-line rounded-card flex flex-col justify-between cursor-pointer"
          >
            <div>
              <div className="flex items-center justify-between">
                <div className="size-9 rounded-control bg-blue-50 flex items-center justify-center text-blue-600">
                  <MapPin className="size-4" />
                </div>
                <span className="rounded bg-well px-2 py-0.5 text-[10px] font-semibold text-mute">
                  {addresses.length} Saved
                </span>
              </div>
              <h4 className="text-[15px] font-semibold text-ink mt-3">Delivery Addresses</h4>
              <p className="text-[12px] text-mute mt-1 leading-normal">
                Manage doorstep shipping addresses for quick spare parts deliveries.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-line/60">
              <span className="inline-flex items-center gap-1 text-[12px] text-mute bg-well px-2 py-1 rounded truncate max-w-full">
                {addresses.length > 0 ? `${addresses.length} saved addresses` : "No saved addresses"}
              </span>
            </div>
          </div>

          {/* Card 4: Help Desk */}
          <div
            onClick={() => setActiveMobileModal("help")}
            className="card card-hover p-4 bg-canvas border border-line rounded-card flex flex-col justify-between cursor-pointer"
          >
            <div>
              <div className="flex items-center justify-between">
                <div className="size-9 rounded-control bg-amber-50 flex items-center justify-center text-amber-600">
                  <Headphones className="size-4" />
                </div>
                <span className="rounded bg-stock/10 px-2 py-0.5 text-[10px] font-semibold text-stock">
                  Active
                </span>
              </div>
              <h4 className="text-[15px] font-semibold text-ink mt-3">Help &amp; Support</h4>
              <p className="text-[12px] text-mute mt-1 leading-normal">
                24x7 RoyalSpares Desk, fitment questions, and chassis verification.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-line/60">
              <span className="inline-flex items-center gap-1 text-[12px] text-mute bg-well px-2 py-1 rounded">
                <MessageSquare className="size-3 text-heritage" /> WhatsApp Desk &amp; Toll-Free
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* ======================================================== */}
      {/* REAL ORDER HISTORY (DATABASE-DRIVEN) */}
      {/* ======================================================== */}
      <section className="shell mt-8">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-lg font-bold text-ink">Order History</h3>
            <p className="text-[12px] text-mute">
              Real orders and part purchases recorded under your database profile.
            </p>
          </div>
          {orders.length > 0 && (
            <button
              onClick={() => setActiveMobileModal("orders")}
              className="link-action text-[13px] cursor-pointer"
            >
              View all ({orders.length}) <ChevronRight className="size-3.5" />
            </button>
          )}
        </div>

        {isLoadingOrders ? (
          <div className="rounded-card border border-line bg-canvas p-10 text-center">
            <Loader2 className="mx-auto size-7 animate-spin text-heritage mb-2" />
            <p className="text-[13px] text-mute">Querying database order records...</p>
          </div>
        ) : orders.length === 0 ? (
          <div className="rounded-card border border-line bg-canvas p-10 sm:p-12 text-center shadow-sm">
            <div className="size-14 rounded-2xl bg-well border border-line mx-auto flex items-center justify-center text-mute mb-3">
              <Package className="size-7 text-mute/50" />
            </div>
            <h4 className="text-base font-bold text-ink">No order history available</h4>
            <p className="text-[13px] text-mute mt-1.5 max-w-sm mx-auto leading-relaxed">
              You haven&apos;t placed any spare parts orders yet. Once you place an order, its complete details and invoices
              will appear here.
            </p>
            <Link
              href="/categories"
              className="btn-primary h-9 px-4 text-[13px] mt-5 inline-flex items-center gap-1.5"
            >
              <ShoppingBag className="size-4" />
              <span>Browse Motorcycle Spares</span>
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((ord) => {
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

              return (
                <div key={ord.id} className="rounded-card border border-line bg-canvas p-5 shadow-sm space-y-4">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 border-b border-line pb-3 text-[12px]">
                    <div>
                      <span className="text-mute block text-[11px]">Order placed</span>
                      <span className="font-semibold text-ink">{ordDate}</span>
                    </div>
                    <div>
                      <span className="text-mute block text-[11px]">Total amount</span>
                      <span className="font-semibold text-ink">{inr(ordTotal)}</span>
                    </div>
                    <div>
                      <span className="text-mute block text-[11px]">Ship to</span>
                      <span className="font-semibold text-ink truncate block">
                        {ord.shipping_address || ord.shipTo || userProfile.name}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-mute block text-[11px]">Order ID</span>
                      <span className="font-bold text-ink">#{ordId}</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[13px]">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="size-4 text-stock" />
                      <span className="font-semibold text-ink">{ord.status || "Order Confirmed"}</span>
                    </div>
                  </div>

                  {items.length > 0 && (
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center pt-2">
                      <div className="md:col-span-8 space-y-2">
                        {items.map((item, idx) => (
                          <div key={item.id || idx} className="flex items-center gap-3">
                            <div className="size-12 rounded-lg bg-well border border-line p-1 shrink-0 flex items-center justify-center">
                              {item.img ? (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img src={item.img} alt={item.name} className="h-full w-full object-contain" />
                              ) : (
                                <PartOemBadge oem={item.oem || "OEM"} size="sm" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="text-[13px] font-semibold text-ink truncate">{item.name}</p>
                              <p className="text-[11px] text-mute truncate font-mono">
                                OEM #{item.oem || "OEM"} · Qty: {item.qty || 1}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="md:col-span-4 flex flex-col items-end gap-2">
                        {items[0] && (
                          <button
                            onClick={() => handleBuyAgain(items[0])}
                            className="btn-primary h-8 px-4 text-[12px] gap-1.5 w-full sm:w-auto cursor-pointer"
                          >
                            <RotateCcw className="size-3.5" />
                            <span>Buy Again</span>
                          </button>
                        )}
                        <button
                          onClick={() => setSelectedOrder(ord)}
                          className="btn-secondary h-8 px-4 text-[12px] w-full sm:w-auto cursor-pointer"
                        >
                          View Details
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

      {/* ======================================================== */}
      {/* WISHLIST SECTION (DESKTOP & TABLET - DATABASE DRIVEN) */}
      {/* ======================================================== */}
      <section className="shell mt-8 hidden md:block">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-lg font-bold text-ink">Saved Wishlist ({wishlist.length})</h3>
            <p className="text-[12px] text-mute">Spare parts saved to your personal database wishlist.</p>
          </div>
          {wishlist.length > 0 && (
            <button
              onClick={() => setActiveMobileModal("wishlist")}
              className="link-action text-[13px] cursor-pointer"
            >
              Open drawer <ChevronRight className="size-3.5" />
            </button>
          )}
        </div>

        {isLoadingWishlist ? (
          <div className="rounded-card border border-line bg-canvas p-8 text-center">
            <Loader2 className="mx-auto size-6 animate-spin text-heritage mb-2" />
            <p className="text-[12px] text-mute">Loading wishlist items from database...</p>
          </div>
        ) : wishlist.length === 0 ? (
          <div className="rounded-card border border-line bg-canvas p-8 text-center shadow-sm">
            <Heart className="mx-auto size-8 text-mute/40 mb-2" />
            <h4 className="text-sm font-semibold text-ink">Your wishlist is currently empty</h4>
            <p className="text-[12px] text-mute mt-1 max-w-sm mx-auto">
              Save parts you need for scheduled servicing or modifications.
            </p>
            <Link
              href="/categories"
              className="btn-primary h-8 px-4 text-[12px] mt-3 inline-flex items-center gap-1.5"
            >
              Explore Motorcycle Spares
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {wishlist.map((item) => {
              const prod = Array.isArray(item.products) ? item.products[0] : item.products;
              const name = prod?.name || "Genuine OEM Part";
              const oem = prod?.oem_ref || item.product_id;
              const price = prod?.pricing?.price ?? prod?.price_inr ?? 0;
              const img = Array.isArray(prod?.images) && prod.images.length > 0 ? prod.images[0] : "";

              return (
                <div
                  key={item.id || item.product_id}
                  className="rounded-card border border-line bg-canvas p-4 flex flex-col justify-between shadow-sm"
                >
                  <div className="flex items-start gap-3">
                    <div className="size-16 rounded-lg bg-well border border-line p-1 flex items-center justify-center shrink-0">
                      {img ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img src={img} alt={name} className="h-full w-full object-contain" />
                      ) : (
                        <PartOemBadge oem={oem} size="sm" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h5 className="text-[13px] font-semibold text-ink truncate">{name}</h5>
                      <p className="text-[11px] text-mute font-mono">OEM #{oem}</p>
                      <p className="text-[14px] font-bold text-ink mt-1">{inr(price)}</p>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-line flex items-center justify-between gap-2">
                    <button
                      onClick={() => handleAddWishlistToCart(item)}
                      className="btn-primary h-8 px-3 text-[11px] gap-1 cursor-pointer flex-1 justify-center"
                    >
                      <ShoppingBag className="size-3" /> Move to Bag
                    </button>
                    <button
                      onClick={() => handleRemoveWishlist(item.product_id)}
                      className="text-[11px] text-danger hover:underline cursor-pointer px-2 py-1"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ======================================================== */}
      {/* LOWER SECTION: Shipping Address & Account Preferences */}
      {/* ======================================================== */}
      <section className="shell mt-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Delivery Addresses */}
          <div className="lg:col-span-6 rounded-card border border-line bg-canvas p-5 md:p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div className="flex items-center gap-2">
                <MapPin className="size-4 text-heritage" />
                <h3 className="text-[15px] font-bold text-ink">Delivery Addresses</h3>
              </div>
              <button
                onClick={() => setIsAddAddressOpen(true)}
                className="text-heritage font-semibold hover:underline cursor-pointer flex items-center gap-1 text-[12px]"
              >
                <Plus className="size-3" /> Add New
              </button>
            </div>

            {addresses.length === 0 ? (
              <div className="rounded-control border border-line bg-well p-5 text-center text-mute text-xs">
                <MapPin className="mx-auto size-6 text-mute/50 mb-1.5" />
                <p className="font-medium text-ink">No delivery addresses saved yet</p>
                <p className="mt-0.5 text-[11px]">Add an address for streamlined spare parts checkout.</p>
                <button
                  onClick={() => setIsAddAddressOpen(true)}
                  className="btn-secondary h-8 px-3 text-[11px] mt-3 cursor-pointer inline-flex items-center gap-1"
                >
                  <Plus className="size-3" /> Add Delivery Address
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {addresses.map((addr) => (
                  <div
                    key={addr.id}
                    className="rounded-control border border-line bg-well p-4 space-y-1.5 relative group"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[12px] font-bold text-ink flex items-center gap-1.5">
                        {addr.label}
                        {addr.is_default && (
                          <span className="rounded bg-stock/15 text-stock px-1.5 py-0.5 text-[9px] font-semibold">
                            Default
                          </span>
                        )}
                      </span>
                      <button
                        onClick={() => handleDeleteAddress(addr.id)}
                        className="text-[11px] text-danger hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                    <p className="text-[13px] font-medium text-ink">{addr.recipient_name}</p>
                    <p className="text-[12px] text-mute leading-relaxed">
                      {addr.address_line1}
                      {addr.address_line2 ? `, ${addr.address_line2}` : ""}
                      {addr.landmark ? `, Near ${addr.landmark}` : ""}
                      <br />
                      {addr.city}, {addr.state} - {addr.postal_code}
                    </p>
                    <p className="text-[12px] text-ink font-semibold">{addr.phone}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right Column: Preferences & Database Deletion */}
          <div className="lg:col-span-6 rounded-card border border-line bg-canvas p-5 md:p-6 shadow-sm space-y-3">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div className="flex items-center gap-2">
                <Sliders className="size-4 text-heritage" />
                <h3 className="text-[15px] font-bold text-ink">Preferences &amp; Security</h3>
              </div>
            </div>

            <div className="divide-y divide-line/70">
              {/* WhatsApp Alerts */}
              <div className="py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="size-8 rounded-full bg-well flex items-center justify-center text-mute shrink-0">
                    <Bell className="size-4" />
                  </div>
                  <div>
                    <h5 className="text-[13px] font-semibold text-ink">WhatsApp Dispatch &amp; Order Alerts</h5>
                    <p className="text-[12px] text-mute">
                      Updates sent to {userProfile.phone || userProfile.email}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setWhatsappAlerts(!whatsappAlerts);
                    showToast(whatsappAlerts ? "WhatsApp alerts muted" : "WhatsApp alerts enabled");
                  }}
                  className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                    whatsappAlerts ? "bg-heritage" : "bg-line"
                  }`}
                >
                  <span
                    className={`size-4 rounded-full bg-white absolute top-1 transition-transform ${
                      whatsappAlerts ? "left-6" : "left-1"
                    }`}
                  />
                </button>
              </div>

              {/* Rider Garage */}
              <div
                onClick={() => router.push("/categories")}
                className="py-3 flex items-center justify-between gap-3 hover:bg-well/50 p-2 rounded-lg transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="size-8 rounded-full bg-well flex items-center justify-center text-mute shrink-0">
                    <Bike className="size-4" />
                  </div>
                  <div>
                    <h5 className="text-[13px] font-semibold text-ink">Motorcycle Garage Fitment</h5>
                    <p className="text-[12px] text-mute">Filter catalog parts by Royal Enfield model</p>
                  </div>
                </div>
                <ChevronRight className="size-4 text-mute" />
              </div>
            </div>

            {/* Session info, Delete Account & Sign out */}
            <div className="mt-4 pt-3 border-t border-line flex flex-wrap items-center justify-between gap-3 text-[12px]">
              {/* <span className="text-mute">Database ID: {currentUser.id.slice(0, 8)}...</span> */}
              <div className="flex items-center gap-4">
                <button
                  onClick={() => setIsDeleteAccountOpen(true)}
                  className="text-danger font-semibold hover:underline cursor-pointer flex items-center gap-1"
                >
                  <Trash2 className="size-3 text-danger" /> Delete Account
                </button>
                <button
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1 text-mute hover:text-ink cursor-pointer"
                >
                  <LogOut className="size-3" /> Sign Out
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ======================================================== */}
      {/* MOBILE-ONLY LOGOUT & DELETE ACCOUNT (< 768px) */}
      {/* ======================================================== */}
      <section className="shell mt-6 md:hidden space-y-3">
        <button
          onClick={handleSignOut}
          className="w-full flex items-center justify-center gap-2 rounded-control border border-line bg-canvas p-3.5 text-[13px] font-semibold text-ink hover:bg-well shadow-sm cursor-pointer transition-colors"
        >
          <LogOut className="size-4 text-mute" />
          <span>Sign Out</span>
        </button>

        <button
          onClick={() => setIsDeleteAccountOpen(true)}
          className="w-full flex items-center justify-center gap-2 rounded-control border border-danger/30 bg-danger/5 hover:bg-danger/10 p-3.5 text-[13px] font-semibold text-danger shadow-sm cursor-pointer transition-colors"
        >
          <Trash2 className="size-4 text-danger" />
          <span>Delete Account</span>
        </button>

        {/* <div className="rounded-control border border-line bg-well p-3 flex items-center justify-center gap-2 text-center text-[11px] text-mute">
          <ShieldCheck className="size-4 text-stock" />
          <span>100% Genuine OEM Spares Guarantee · Secure Payments</span>
        </div> */}
      </section>
    </div>
  );
}
