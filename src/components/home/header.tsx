
"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Search,
  ShoppingBag,
  User,
  ScanLine,
  X,
  Bike,
  ChevronDown,
  House,
  ChevronRight,
  LogOut,
  Package,
  CheckCircle2,
} from "lucide-react";

import { useCart } from "@/components/cart";
import { parts, inr, bikes, Part } from "@/lib/data";
import { BikeModelSwitchModal } from "@/components/bike/bike-model-switch-modal";
import { createClient } from "@/lib/supabase/client";

interface NavItem {
  name: string;
  href: string;
  prefix?: string;
}

const navItems: NavItem[] = [
  { name: "Shop by bike", href: "/bikes/classic-350", prefix: "/bikes" },
  { name: "Spare parts", href: "/parts", prefix: "/parts" },
  {
    name: "Categories",
    href: "/categories/brakes-hydraulics",
    prefix: "/categories",
  },
  { name: "OEM part finder", href: "/#finder", prefix: "/#finder" },
  { name: "Guides", href: "/guides", prefix: "/guides" },
];

const quickLinkIcons = [Bike, Package, Search, ScanLine, Package];

export function Logo() {
  return (
    <Link
      href="/"
      className="flex items-baseline gap-1 text-lg font-semibold tracking-tight group shrink-0"
    >
      royalspares
      <span className="text-sm font-normal text-mute">.in</span>
      <span className="ml-1 hidden rounded border border-line px-1 text-[10px] font-medium text-mute lg:inline group-hover:border-ink">
        RE
      </span>
    </Link>
  );
}

export function Header() {
  const pathname = usePathname();
  const { count, setIsOpen } = useCart();

  const [mounted, setMounted] = useState(false);
  const [query, setQuery] = useState("");
  const [isFocused, setIsFocused] = useState(false);

  const [isBikeModalOpen, setIsBikeModalOpen] = useState(false);
  const [activeBikeSlug, setActiveBikeSlug] = useState("classic-350");

  const [mobileCollapsed, setMobileCollapsed] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isQuickLinksOpen, setIsQuickLinksOpen] = useState(false);

  const [currentUser, setCurrentUser] = useState<{
    id: string;
    email?: string;
    user_metadata?: { full_name?: string };
  } | null>(null);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [searchResults, setSearchResults] = useState<Part[]>([]);

  const containerRef = useRef<HTMLDivElement>(null);
  const quickLinksRef = useRef<HTMLDivElement>(null);
  const lastScrollY = useRef(0);

  // Account deletion toast
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const isDeleted = params.get("deleted") === "true";
    const flash = sessionStorage.getItem("royalspares_flash_toast");

    if (isDeleted || flash === "Account deleted") {
      setToastMessage("Account deleted");

      sessionStorage.removeItem("royalspares_flash_toast");

      window.history.replaceState(
        {},
        document.title,
        window.location.pathname
      );

      const timer = setTimeout(() => {
        setToastMessage(null);
      }, 4000);

      return () => clearTimeout(timer);
    }
  }, []);

  // Supabase authentication
  useEffect(() => {
    setMounted(true);

    try {
      const supabase = createClient();

      supabase.auth.getUser().then(({ data }) => {
        if (data?.user) {
          setCurrentUser(data.user);
        }
      });

      const { data: authListener } =
        supabase.auth.onAuthStateChange((_event, session) => {
          setCurrentUser(session?.user ?? null);
        });

      return () => {
        authListener?.subscription?.unsubscribe();
      };
    } catch {
      // Supabase unavailable in static prerendering
    }
  }, []);

  // Sync active bike across routes and events
  useEffect(() => {
    const syncBike = () => {
      const match = pathname?.match(/\/bikes\/([^/?#]+)/);

      if (match && match[1]) {
        setActiveBikeSlug(match[1]);

        localStorage.setItem("royalspares_active_bike", match[1]);

        return;
      }

      const saved = localStorage.getItem("royalspares_active_bike");

      if (saved) {
        setActiveBikeSlug(saved);
      }
    };

    syncBike();

    window.addEventListener("storage", syncBike);
    window.addEventListener("bike-change", syncBike as EventListener);

    return () => {
      window.removeEventListener("storage", syncBike);
      window.removeEventListener(
        "bike-change",
        syncBike as EventListener
      );
    };
  }, [pathname]);

  const activeBike = bikes.find(
    (b) => b.slug === activeBikeSlug
  );

  const activeNavItems = navItems.map((item) =>
    item.prefix === "/bikes"
      ? { ...item, href: `/bikes/${activeBikeSlug}` }
      : item
  );

  // Close mobile menu on route change
  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [pathname]);

  // Close Quick Links on route change
  useEffect(() => {
    setIsQuickLinksOpen(false);
  }, [pathname]);

  // Prevent background page scroll while mobile menu is open
  useEffect(() => {
    if (!isMobileMenuOpen) return;

    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = prev;
    };
  }, [isMobileMenuOpen]);

  // Collapse mobile extras on scroll
  useEffect(() => {
    const THRESHOLD = 40;

    const handleScroll = () => {
      const y = window.scrollY;

      if (y > THRESHOLD && y > lastScrollY.current) {
        setMobileCollapsed(true);
      } else if (y < lastScrollY.current) {
        setMobileCollapsed(false);
      }

      lastScrollY.current = y;
    };

    window.addEventListener("scroll", handleScroll, {
      passive: true,
    });

    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  // Search parts
  useEffect(() => {
    if (!query.trim()) {
      setSearchResults([]);
      return;
    }

    const timer = setTimeout(() => {
      fetch(
        `/api/parts?q=${encodeURIComponent(
          query.trim()
        )}&limit=6&format=part`
      )
        .then((res) => res.json())
        .then((json) => {
          if (json.data && json.data.length > 0) {
            setSearchResults(json.data);
          } else {
            const local = parts.filter(
              (p) =>
                p.name.toLowerCase().includes(query.toLowerCase()) ||
                p.oem.toLowerCase().includes(query.toLowerCase()) ||
                p.fits.toLowerCase().includes(query.toLowerCase())
            );

            setSearchResults(local);
          }
        })
        .catch(() => {});
    }, 150);

    return () => clearTimeout(timer);
  }, [query]);

  // Close desktop search dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsFocused(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      document.removeEventListener(
        "mousedown",
        handleClickOutside
      );
    };
  }, []);

  // Close Quick Links on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        quickLinksRef.current &&
        !quickLinksRef.current.contains(e.target as Node)
      ) {
        setIsQuickLinksOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      document.removeEventListener(
        "mousedown",
        handleClickOutside
      );
    };
  }, []);

  return (
    <>
      {/* Toast */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-control bg-ink text-white px-4 py-2.5 text-xs font-semibold shadow-xl border border-line/40 animate-in fade-in slide-in-from-bottom-2 duration-200">
          <CheckCircle2 className="size-4 text-stock" />
          <span>{toastMessage}</span>
        </div>
      )}

      <header className="sticky top-0 z-40 border-b border-line bg-offset/80 backdrop-blur-xl">

        {/* SINGLE HEADER ROW */}
        <div className="shell flex h-14 items-center gap-4 lg:h-16 lg:gap-8">

          {/* Logo */}
          <Logo />

          {/* Desktop Search - Original Size and Styling */}
          <div
            ref={containerRef}
            className="relative mx-auto hidden max-w-xl flex-1 md:block"
          >
            <div className="relative">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-mute" aria-hidden />

              <input
                aria-label="Search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onFocus={() => setIsFocused(true)}
                className="h-10 w-full rounded-[10px] border border-line bg-well pl-9 pr-8 text-[13px] outline-none placeholder:text-mute focus:border-ink focus:bg-canvas transition-colors"
                placeholder="Search parts, bike model or OEM number (e.g. 570547/C, Chain Kit)…"
              />

              {query && (
                <button
                  onClick={() => setQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-mute hover:text-ink"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>

            {/* Desktop Search Dropdown Results */}
            {isFocused && searchResults.length > 0 && (
              <div className="absolute top-12 inset-x-0 rounded-card border border-line bg-canvas shadow-xl p-2 z-50 animate-in fade-in zoom-in-95 duration-150">
                <div className="px-2 py-1 text-[11px] font-medium text-mute">
                  Matching Genuine Parts ({searchResults.length})
                </div>

                <ul className="space-y-1 mt-1">
                  {searchResults.map((p) => (
                    <li key={p.id}>
                      <Link
                        href={`/parts/${p.id}`}
                        onClick={() => {
                          setIsFocused(false);
                          setQuery("");
                        }}
                        className="flex items-center justify-between p-2 rounded-control hover:bg-well transition-colors text-left"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="size-9 rounded-md bg-white border border-line overflow-hidden p-0.5 shrink-0 flex items-center justify-center">
                            {p.img ? (
                              <img
                                src={p.img}
                                alt={p.name}
                                className="h-full w-full object-contain"
                              />
                            ) : (
                              <Package className="size-4 text-heritage" strokeWidth={2.8}/>
                            )}
                          </div>

                          <div className="min-w-0">
                            <p className="text-[13px] font-medium text-ink truncate">
                              {p.name}
                            </p>

                            <p className="text-[11px] text-mute truncate">
                              OEM #{p.oem} · {p.fits}
                            </p>
                          </div>
                        </div>

                        <div className="text-right shrink-0 pl-2">
                          <p className="text-[13px] font-semibold text-ink">
                            {inr(p.price)}
                          </p>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* QUICK LINKS DROPDOWN - DESKTOP & TABLET */}
          <div
            ref={quickLinksRef}
            className="relative hidden md:block shrink-0"
          >
            <button
              type="button"
              onClick={() =>
                setIsQuickLinksOpen(!isQuickLinksOpen)
              }
              aria-expanded={isQuickLinksOpen}
              className="flex items-center gap-1.5 px-2 py-2 text-[12px] font-medium text-ink hover:text-heritage transition-colors cursor-pointer"
            >
              <span>Quick Links</span>

              <ChevronDown
                className={`size-3 text-mute transition-transform duration-200 ${
                  isQuickLinksOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {/* Dropdown */}
            {isQuickLinksOpen && (
              <div className="absolute right-0 top-full z-50 mt-2 w-60 rounded-card border border-line bg-canvas p-2 shadow-xl animate-in fade-in zoom-in-95 duration-150">

                {activeNavItems.map((item, index) => {
                  const isActive =
                    item.prefix && item.prefix !== "/#finder"
                      ? pathname?.startsWith(item.prefix)
                      : false;

                  const ItemIcon = quickLinkIcons[index];

                  return (
                    <Link
                      key={item.name}
                      href={item.href}
                      onClick={() => setIsQuickLinksOpen(false)}
                      className={`flex items-center gap-3 rounded-control px-3 py-3 text-[13px] transition-colors ${
                        isActive
                          ? "bg-heritage/5 text-heritage font-semibold"
                          : "text-ink hover:bg-well"
                      }`}
                    >
                      <ItemIcon
                        className="size-4 text-heritage"
                        strokeWidth={2.8}
                      />

                      <span>{item.name}</span>

                      <ChevronRight
                        className="ml-auto size-3.5 text-mute"
                        strokeWidth={2.8}
                      />
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          {/* RIGHT ACTION ICONS */}
          <div className="ml-auto flex items-center gap-1 sm:gap-3">

            {/* Select Bike Desktop Trigger */}
            <button
              onClick={() => setIsBikeModalOpen(true)}
              className="hidden sm:flex items-center gap-1.5 rounded-control border border-line bg-well px-3 py-1.5 text-[12px] font-medium text-ink hover:border-ink cursor-pointer"
            >
              <Bike className="size-3.5 text-heritage" strokeWidth={2.8}/>

              <span>{activeBike?.name || "Select Bike"}</span>

              <ChevronDown className="size-3 text-mute" />
            </button>

            {/* Help */}
            <Link
              href="/help"
              className="hidden px-2 text-[13px] text-mute hover:text-ink lg:block"
            >
              Help
            </Link>

            {/* Account Desktop */}
            {currentUser ? (
              <Link
                href="/account"
                className="hidden items-center gap-2 px-2 text-[13px] font-medium text-ink hover:text-heritage lg:flex"
              >
                <div className="size-6 rounded-full bg-heritage text-white text-[10px] font-bold flex items-center justify-center">
                  {currentUser.user_metadata?.full_name
                    ? currentUser.user_metadata.full_name.slice(0, 2).toUpperCase()
                    : currentUser.email?.slice(0, 2).toUpperCase() || "RE"}
                </div>

                <span className="max-w-[100px] truncate">
                  {currentUser.user_metadata?.full_name?.split(" ")[0] || "Garage"}
                </span>
              </Link>
            ) : (
              <Link
                href="/login"
                className="hidden items-center gap-1.5 rounded-control border border-line bg-canvas hover:bg-well px-3 py-1.5 text-[12px] font-medium text-ink transition-colors lg:flex"
              >
                <User className="size-3.5 text-mute" />
                <span>Sign In</span>
              </Link>
            )}

            {/* Shopping Bag */}
            <button
              onClick={() => setIsOpen(true)}
              aria-label={`Bag, ${count} items`}
              className="relative grid size-10 place-items-center cursor-pointer text-ink hover:text-heritage transition-colors"
            >
              <ShoppingBag className="size-5" />

              {count > 0 && (
                <span className="absolute right-1 top-1 grid size-4 place-items-center rounded-full bg-heritage text-[10px] font-medium text-white">
                  {count}
                </span>
              )}
            </button>

            {/* Mobile Account */}
            {currentUser ? (
              <Link
                href="/account"
                aria-label="Account"
                className="grid size-8 place-items-center rounded-full bg-heritage text-[11px] font-medium text-white lg:hidden"
              >
                {currentUser.user_metadata?.full_name
                  ? currentUser.user_metadata.full_name.slice(0, 2).toUpperCase()
                  : currentUser.email?.slice(0, 2).toUpperCase() || "RS"}
              </Link>
            ) : (
              <Link
                href="/login"
                aria-label="Sign In"
                className="grid size-8 place-items-center rounded-full border border-line bg-canvas text-[11px] font-medium text-ink lg:hidden"
              >
                <User className="size-4 text-mute" />
              </Link>
            )}

            {/* Hamburger - Mobile and Tablet */}
            <button
              onClick={() =>
                setIsMobileMenuOpen(!isMobileMenuOpen)
              }
              className="grid size-9 place-items-center text-ink md:hidden cursor-pointer rounded-lg hover:bg-well transition-colors"
              aria-label={isMobileMenuOpen ? "Close menu" : "Open menu"}
            >
              <div className="w-4 h-3.5 flex flex-col justify-between">
                <span
                  className={`h-0.5 w-full bg-ink rounded-full transition-all duration-300 ${
                    isMobileMenuOpen
                      ? "rotate-45 translate-y-[6px]"
                      : ""
                  }`}
                />

                <span
                  className={`h-0.5 w-full bg-ink rounded-full transition-all duration-300 ${
                    isMobileMenuOpen ? "opacity-0" : ""
                  }`}
                />

                <span
                  className={`h-0.5 w-full bg-ink rounded-full transition-all duration-300 ${
                    isMobileMenuOpen
                      ? "-rotate-45 -translate-y-[6px]"
                      : ""
                  }`}
                />
              </div>
            </button>
          </div>
        </div>

        {/* MOBILE SEARCH - Original Design */}
        <div className="md:hidden">
          <div
            className={`overflow-hidden transition-all duration-300 ease-in-out ${
              mobileCollapsed
                ? "max-h-0 opacity-0"
                : "max-h-12 opacity-100"
            }`}
          >
            {/* Delivery strip */}
          </div>

          <div className="shell py-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-mute" aria-hidden />

              <input
                aria-label="Search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="h-10 w-full rounded-control border border-line bg-canvas pl-9 pr-10 text-sm outline-none placeholder:text-mute focus:border-ink"
                placeholder="Search parts, bike model or OEM…"
              />

              <ScanLine className="absolute right-3 top-1/2 size-5 -translate-y-1/2 text-mute" aria-hidden />
            </div>

            {/* Mobile Search Results */}
            {query.trim() && searchResults.length > 0 && (
              <div className="mt-2 rounded-card border border-line bg-canvas shadow-lg p-2">
                {searchResults.slice(0, 3).map((p) => (
                  <Link
                    key={p.id}
                    href={`/parts/${p.id}`}
                    onClick={() => setQuery("")}
                    className="flex items-center justify-between py-2 border-b border-line/50 last:border-none"
                  >
                    <span className="text-[13px] font-medium text-ink truncate">
                      {p.name}
                    </span>

                    <span className="text-[13px] font-semibold text-ink shrink-0 ml-2">
                      {inr(p.price)}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* MOBILE MENU - Outside Header */}
      <div
        className={`fixed inset-x-0 top-14 bottom-0 z-[60] bg-canvas/95 backdrop-blur-2xl transition-all duration-300 md:hidden flex flex-col justify-between p-6 overflow-y-auto ${
          isMobileMenuOpen
            ? "opacity-100 pointer-events-auto translate-y-0"
            : "opacity-0 pointer-events-none -translate-y-4"
        }`}
      >
        <div className="space-y-6 pt-2">
          <nav className="flex flex-col space-y-3 text-[17px] font-semibold text-ink">

            {/* Home */}
            <Link
              href="/"
              onClick={() => setIsMobileMenuOpen(false)}
              className="flex items-center justify-between py-3 border-b border-line/60"
            >
              <span className="flex items-center gap-3">
                <House className="size-5 text-heritage" />
                Home
              </span>

              <ChevronRight className="size-4 text-mute" />
            </Link>

            {/* Bikes */}
            <Link
              href={`/bikes/${activeBikeSlug}`}
              onClick={() => setIsMobileMenuOpen(false)}
              className="flex items-center justify-between py-3 border-b border-line/60"
            >
              <span className="flex items-center gap-3">
                <Bike className="size-5 text-heritage" />
                {activeBike?.name || "Bikes & Models"}
              </span>

              <ChevronRight className="size-4 text-mute" />
            </Link>

            {/* Search Parts */}
            <Link
              href="/categories/brakes-hydraulics"
              onClick={() => setIsMobileMenuOpen(false)}
              className="flex items-center justify-between py-3 border-b border-line/60"
            >
              <span className="flex items-center gap-3">
                <Search className="size-5 text-heritage" strokeWidth={2.8}/>
                Search Parts
              </span>

              <ChevronRight className="size-4 text-mute" />
            </Link>

            {/* Shopping Bag */}
            <button
              onClick={() => {
                setIsMobileMenuOpen(false);
                setIsOpen(true);
              }}
              className="flex items-center justify-between py-3 border-b border-line/60 w-full text-left cursor-pointer"
            >
              <span className="flex items-center gap-3">
                <ShoppingBag className="size-5 text-heritage" />
                Shopping Bag
              </span>

              <div className="flex items-center gap-2">
                {count > 0 && (
                  <span className="rounded-full bg-heritage text-white px-2 py-0.5 text-xs font-bold">
                    {count}
                  </span>
                )}

                <ChevronRight className="size-4 text-mute" />
              </div>
            </button>

            {/* Authenticated User */}
            {currentUser ? (
              <>
                <Link
                  href="/account"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="flex items-center justify-between py-3 border-b border-line/60"
                >
                  <span className="flex items-center gap-3">
                    <User className="size-5 text-heritage" />
                    {currentUser.user_metadata?.full_name || "Account & Garage"}
                  </span>

                  <ChevronRight className="size-4 text-mute" />
                </Link>

                {/* Sign Out */}
                <button
                  type="button"
                  onClick={async () => {
                    const supabase = createClient();

                    await supabase.auth.signOut();

                    setCurrentUser(null);
                    setIsMobileMenuOpen(false);
                  }}
                  className="flex items-center justify-between py-3 border-b border-line/60 text-xs text-mute hover:text-danger w-full text-left cursor-pointer"
                >
                  <span className="flex items-center gap-3">
                    <LogOut className="size-4 text-mute" />
                    Sign Out
                  </span>
                </button>
              </>
            ) : (
              <Link
                href="/login"
                onClick={() => setIsMobileMenuOpen(false)}
                className="flex items-center justify-between py-3 border-b border-line/60 bg-heritage/5 px-3 rounded-control text-heritage font-semibold"
              >
                <span className="flex items-center gap-3">
                  <User className="size-5 text-heritage" />
                  Sign In / Register Rider Account
                </span>

                <ChevronRight className="size-4 text-heritage" />
              </Link>
            )}
          </nav>
        </div>

        {/* Mobile Menu Footer */}
        <div className="border-t border-line pt-4 text-xs text-mute flex items-center justify-between">
          <span>Royal Enfield Genuine OEM Spares</span>

          <Link
            href="/help"
            onClick={() => setIsMobileMenuOpen(false)}
            className="underline text-ink"
          >
            Help Center
          </Link>
        </div>
      </div>

      {/* Bike Model Switch Modal */}
      <BikeModelSwitchModal
        isOpen={isBikeModalOpen}
        onClose={() => setIsBikeModalOpen(false)}
        currentSlug={activeBikeSlug}
      />
    </>
  );
}

export function TrustStrip() {
  return null;
}
