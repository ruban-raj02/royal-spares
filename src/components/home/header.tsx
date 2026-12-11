"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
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
  Clock,
  ArrowUpRight,
} from "lucide-react";

import { useCart } from "@/components/cart";
import { inr, bikes, Part } from "@/lib/data";
import { resolveProductImage } from "@/lib/product-images";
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
  { name: "Guides", href: "/guides", prefix: "/guides" },
];

const quickLinkIcons = [Bike, Package, Search, ScanLine, Package];

const RECENT_SEARCHES_KEY = "royalspares_recent_searches";
const POPULAR_SEARCHES = [
  "Chain Sprocket Kit",
  "Front Brake Pad",
  "Oil Filter",
  "Clutch Cable",
];

const normalize = (value: string) =>
  value.toLowerCase().replace(/[^a-z0-9]/g, "");

function scoreAndMatchParts(
  items: Part[],
  rawQuery: string,
  activeBikeName?: string
): Part[] {
  const q = rawQuery.trim().toLowerCase();
  const compactQ = normalize(rawQuery);
  if (!q) return [];

  const tokens = q.split(/\s+/).filter(Boolean);
  const bikeLower = activeBikeName?.toLowerCase();

  const scored: { part: Part; score: number }[] = [];

  for (const p of items) {
    const nameLower = p.name.toLowerCase();
    const oemLower = p.oem.toLowerCase();
    const compactOem = normalize(p.oem);
    const fitsLower = p.fits.toLowerCase();

    let score = 0;

    // 1. OEM matching (highest priority)
    if (oemLower === q || (compactQ.length > 0 && compactOem === compactQ)) {
      score += 100;
    } else if (
      oemLower.startsWith(q) ||
      (compactQ.length > 0 && compactOem.startsWith(compactQ))
    ) {
      score += 80;
    } else if (
      oemLower.includes(q) ||
      (compactQ.length > 0 && compactOem.includes(compactQ))
    ) {
      score += 65;
    }

    // 2. Part name (p.name) matching: exact, phrase, or multi-word token match
    if (nameLower === q) {
      score += 90;
    } else if (nameLower.startsWith(q)) {
      score += 70;
    } else if (nameLower.includes(q)) {
      score += 55;
    } else if (
      tokens.length > 1 &&
      tokens.every((t) => nameLower.includes(t))
    ) {
      score += 45;
    }

    if (score === 0) continue;

    // 3. Slight boost when part fits currently selected bike
    if (bikeLower && fitsLower.includes(bikeLower)) {
      score += 10;
    }

    scored.push({ part: p, score });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.map((entry) => entry.part);
}

export function Logo() {
  return (
    <Link href="/" className="flex items-center group shrink-0">
      <Image
        src="/images/royal-spares-logo-2.png"
        alt="RoyalSpares.in – Genuine Royal Enfield spare parts"
        width={1322}
        height={518}
        priority
        sizes="(min-width: 1024px) 133px, 107px"
        style={{ height: "auto" }}
        className="w-[107px] max-w-none shrink-0 object-contain lg:w-[133px] dark:invert dark:hue-rotate-180"
      />
    </Link>
  );
}

export function Header() {
  const pathname = usePathname();
  const router = useRouter();
  // Cart popup removed: only the item count is needed now
  const { count } = useCart();

  const [mounted, setMounted] = useState(false);
  const [query, setQuery] = useState("");
  const [isFocused, setIsFocused] = useState(false);
  const [isMobileSearchFocused, setIsMobileSearchFocused] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);

  const [isBikeModalOpen, setIsBikeModalOpen] = useState(false);
  const [activeBikeSlug, setActiveBikeSlug] = useState("classic-350");

  const [mobileCollapsed, setMobileCollapsed] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isQuickLinksOpen, setIsQuickLinksOpen] = useState(false);

  const [currentUser, setCurrentUser] = useState<{
    id: string;
    email?: string;
    user_metadata?: { full_name?: string };
  } | null>(null);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [searchResults, setSearchResults] = useState<Part[]>([]);
  const [totalMatches, setTotalMatches] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const mobileSearchRef = useRef<HTMLDivElement>(null);
  const quickLinksRef = useRef<HTMLDivElement>(null);
  const lastScrollY = useRef(0);

  const activeBike = bikes.find((b) => b.slug === activeBikeSlug);

  // Load recent searches from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem(RECENT_SEARCHES_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setRecentSearches(parsed.slice(0, 4));
        }
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const saveRecentSearch = useCallback((term: string) => {
    const clean = term.trim();
    if (!clean) return;

    setRecentSearches((prev) => {
      const next = [
        clean,
        ...prev.filter((item) => item.toLowerCase() !== clean.toLowerCase()),
      ].slice(0, 4);

      try {
        localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const clearRecentSearches = () => {
    setRecentSearches([]);
    try {
      localStorage.removeItem(RECENT_SEARCHES_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  // Account deletion toast
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const isDeleted = params.get("deleted") === "true";
    const flash = sessionStorage.getItem("royalspares_flash_toast");

    if (isDeleted || flash === "Account deleted") {
      setToastMessage("Account deleted");

      sessionStorage.removeItem("royalspares_flash_toast");

      window.history.replaceState({}, document.title, window.location.pathname);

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

      const { data: authListener } = supabase.auth.onAuthStateChange(
        (_event, session) => {
          setCurrentUser(session?.user ?? null);
        }
      );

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
      window.removeEventListener("bike-change", syncBike as EventListener);
    };
  }, [pathname]);

  const activeNavItems = navItems.map((item) =>
    item.prefix === "/bikes"
      ? { ...item, href: `/bikes/${activeBikeSlug}` }
      : item
  );

  // Close mobile menu on route change
  useEffect(() => {
    setIsMobileMenuOpen(false);
    setIsMobileSearchFocused(false);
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
      setIsScrolled(y > 12);

      if (y > THRESHOLD && y > lastScrollY.current) {
        setMobileCollapsed(true);
      } else if (y < lastScrollY.current) {
        setMobileCollapsed(false);
      }

      lastScrollY.current = y;
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll, {
      passive: true,
    });

    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  // Search parts from API only (by OEM, name, subtitle, description)
  useEffect(() => {
    const trimmed = query.trim();
    setHighlightedIndex(-1);

    if (!trimmed) {
      setSearchResults([]);
      setTotalMatches(0);
      setIsSearching(false);
      return;
    }

    const controller = new AbortController();
    setIsSearching(true);

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/parts?q=${encodeURIComponent(
            trimmed
          )}&limit=15&format=part`,
          { signal: controller.signal }
        );
        const json = await res.json();

        const apiItems: Part[] = (Array.isArray(json?.data) ? json.data : []).map(
          (item: Part) => ({
            ...item,
            img: resolveProductImage(item.name, item.img),
          })
        );
        const ranked = scoreAndMatchParts(
          apiItems,
          trimmed,
          activeBike?.name
        );
        const rankedIds = new Set(ranked.map((p) => p.id));
        const ordered = [
          ...ranked,
          ...apiItems.filter((p) => !rankedIds.has(p.id)),
        ];

        setTotalMatches(typeof json?.total === "number" ? json.total : ordered.length);
        setSearchResults(ordered.slice(0, 6));
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        setTotalMatches(0);
        setSearchResults([]);
      } finally {
        if (!controller.signal.aborted) {
          setIsSearching(false);
        }
      }
    }, 150);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, activeBike?.name]);

  // Close desktop search dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsFocused(false);
        setHighlightedIndex(-1);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  // Close mobile search dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        mobileSearchRef.current &&
        !mobileSearchRef.current.contains(e.target as Node)
      ) {
        setIsMobileSearchFocused(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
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
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      setIsFocused(false);
      setHighlightedIndex(-1);
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!isFocused) setIsFocused(true);
      if (searchResults.length === 0) return;
      setHighlightedIndex((prev) =>
        prev < searchResults.length - 1 ? prev + 1 : 0
      );
      return;
    }

    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (searchResults.length === 0) return;
      setHighlightedIndex((prev) =>
        prev > 0 ? prev - 1 : searchResults.length - 1
      );
      return;
    }

    if (e.key === "Enter" && query.trim()) {
      e.preventDefault();
      saveRecentSearch(query);

      if (highlightedIndex >= 0 && searchResults[highlightedIndex]) {
        const selected = searchResults[highlightedIndex];
        setIsFocused(false);
        setQuery("");
        router.push(`/parts/${selected.id}`);
        return;
      }

      setIsFocused(false);
      router.push(`/parts?q=${encodeURIComponent(query.trim())}`);
    }
  };

  const fitsActiveBike = (part: Part) => {
    if (!activeBike?.name) return false;
    return part.fits.toLowerCase().includes(activeBike.name.toLowerCase());
  };

  return (
    <>
      {/* Toast */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-control bg-ink text-white px-4 py-2.5 text-xs font-semibold shadow-xl border border-line/40 animate-in fade-in slide-in-from-bottom-2 duration-200">
          <CheckCircle2 className="size-4 text-stock" />
          <span>{toastMessage}</span>
        </div>
      )}

      <header
        className={`sticky top-0 z-40 border-b bg-[#F3F0E7] backdrop-blur-2xl backdrop-saturate-150 transition-all duration-300 ${
          isScrolled
            ? "border-line/80 bg-offset/75 shadow-[0_8px_24px_-18px_rgba(0,0,0,0.16)]"
            : "border-ink/[0.06] bg-offset/35"
        }`}
      >
        {/* SINGLE HEADER ROW */}
        <div className="shell relative flex h-14 items-center gap-4 lg:h-16 lg:gap-8">
          {/* Hamburger - Mobile only, LEFT */}
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="grid size-9 shrink-0 place-items-center text-ink md:hidden cursor-pointer rounded-lg hover:bg-well transition-colors"
            aria-label={isMobileMenuOpen ? "Close menu" : "Open menu"}
          >
            <div className="w-4 h-3.5 flex flex-col justify-between">
              <span
                className={`h-0.5 w-full bg-ink rounded-full transition-all duration-300 ${
                  isMobileMenuOpen ? "rotate-45 translate-y-[6px]" : ""
                }`}
              />

              <span
                className={`h-0.5 w-full bg-ink rounded-full transition-all duration-300 ${
                  isMobileMenuOpen ? "opacity-0" : ""
                }`}
              />

              <span
                className={`h-0.5 w-full bg-ink rounded-full transition-all duration-300 ${
                  isMobileMenuOpen ? "-rotate-45 -translate-y-[6px]" : ""
                }`}
              />
            </div>
          </button>

          {/* Logo - centered on mobile, normal flow on desktop */}
          <div className="absolute left-1/2 -translate-x-1/2 md:static md:translate-x-0 md:left-auto">
            <Logo />
          </div>

          {/* Desktop Search */}
          <div
            ref={containerRef}
            className="relative mx-auto hidden max-w-xl flex-1 md:block"
          >
            <div className="relative">
              <Search
                className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-mute"
                aria-hidden
              />

              <input
                aria-label="Search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setIsFocused(true);
                }}
                onFocus={() => setIsFocused(true)}
                onKeyDown={handleSearchKeyDown}
                className="h-10 w-full rounded-[10px] border border-line/70 bg-canvas/60 pl-9 pr-8 text-[13px] backdrop-blur-md outline-none placeholder:text-mute hover:bg-canvas/80 focus:border-ink focus:bg-canvas/95 transition-colors"
                placeholder="Search parts, bike model or OEM number (e.g. 888464, Oil Filter)…"
              />

              {query && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    setQuery("");
                    setHighlightedIndex(-1);
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-mute hover:text-ink cursor-pointer"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>

            {/* Desktop Search Dropdown: Empty Query (Recent + Popular) */}
            {isFocused && !query.trim() && (
              <div className="absolute top-12 inset-x-0 rounded-card border border-line bg-canvas shadow-xl p-3 z-50 animate-in fade-in zoom-in-95 duration-150 space-y-3">
                {recentSearches.length > 0 && (
                  <div>
                    <div className="flex items-center justify-between px-1 pb-1.5">
                      <span className="text-[11px] font-medium text-mute">
                        Recently Searched
                      </span>
                      <button
                        type="button"
                        onClick={clearRecentSearches}
                        className="text-[11px] font-medium text-heritage hover:underline cursor-pointer"
                      >
                        Clear All
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {recentSearches.map((term) => (
                        <button
                          key={term}
                          type="button"
                          onClick={() => setQuery(term)}
                          className="inline-flex items-center gap-1.5 rounded-control border border-line bg-well px-2.5 py-1 text-[12px] text-ink hover:border-ink transition-colors cursor-pointer"
                        >
                          <Clock className="size-3 text-mute" />
                          <span>{term}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <div className="px-1 pb-1.5 text-[11px] font-medium text-mute">
                    Popular Genuine Parts
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {POPULAR_SEARCHES.map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => setQuery(term)}
                        className="rounded-control border border-line bg-canvas px-2.5 py-1 text-[12px] text-ink hover:bg-well transition-colors cursor-pointer"
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Desktop Search Dropdown: Active Query */}
            {isFocused && query.trim() && (
              <div className="absolute top-12 inset-x-0 rounded-card border border-line bg-canvas shadow-xl p-2 z-50 animate-in fade-in zoom-in-95 duration-150">
                {isSearching && searchResults.length === 0 ? (
                  <div className="px-3 py-4 text-center text-[12px] text-mute">
                    Searching OEM &amp; part names…
                  </div>
                ) : searchResults.length > 0 ? (
                  <>
                    <div className="flex items-center justify-between px-2 py-1 text-[11px] font-medium text-mute">
                      <span>
                        Matching Genuine Parts ({totalMatches})
                      </span>
                      <span>↑↓ Navigate · Enter</span>
                    </div>

                    <ul className="space-y-1 mt-1">
                      {searchResults.map((p, idx) => {
                        const isHighlighted = idx === highlightedIndex;
                        const compatible = fitsActiveBike(p);

                        return (
                          <li key={p.id}>
                            <Link
                              href={`/parts/${p.id}`}
                              onMouseEnter={() => setHighlightedIndex(idx)}
                              onClick={() => {
                                saveRecentSearch(query);
                                setIsFocused(false);
                                setQuery("");
                              }}
                              className={`flex items-center justify-between p-2 rounded-control transition-colors text-left ${
                                isHighlighted ? "bg-well" : "hover:bg-well"
                              }`}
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
                                    <Package
                                      className="size-4 text-heritage"
                                      strokeWidth={2.8}
                                    />
                                  )}
                                </div>

                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <p className="text-[13px] font-medium text-ink truncate">
                                      {p.name}
                                    </p>

                                    {compatible && activeBike && (
                                      <span className="shrink-0 rounded bg-stock/10 px-1.5 py-0.5 text-[10px] font-medium text-stock">
                                        Fits {activeBike.name}
                                      </span>
                                    )}
                                  </div>

                                  <p className="text-[11px] text-mute truncate">
                                    OEM #{p.oem} · {p.fits}
                                  </p>
                                </div>
                              </div>

                              <div className="text-right shrink-0 pl-2">
                                <p className="font-price text-[13px] font-bold text-ink">
                                  {inr(p.price)}
                                </p>
                              </div>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>

                    {totalMatches > searchResults.length && (
                      <div className="mt-1.5 border-t border-line pt-1.5">
                        <Link
                          href={`/parts?q=${encodeURIComponent(query.trim())}`}
                          onClick={() => {
                            saveRecentSearch(query);
                            setIsFocused(false);
                          }}
                          className="flex items-center justify-between rounded-control px-2.5 py-1.5 text-[12px] font-medium text-heritage hover:bg-well transition-colors"
                        >
                          <span>
                            View all {totalMatches} matching parts
                          </span>
                          <ArrowUpRight className="size-3.5" />
                        </Link>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="px-3 py-4 text-center space-y-1">
                    <p className="text-[13px] font-medium text-ink">
                      No matching OEM or part name for &ldquo;{query.trim()}
                      &rdquo;
                    </p>
                    <p className="text-[11px] text-mute">
                      Try an OEM number (e.g. 570547/C) or shorter part keyword
                    </p>
                  </div>
                )}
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
              onClick={() => setIsQuickLinksOpen(!isQuickLinksOpen)}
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
              type="button"
              onClick={() => setIsBikeModalOpen(true)}
              className="hidden md:flex items-center gap-1.5 rounded-control border border-line/70 bg-canvas/60 px-3 py-1.5 text-[12px] font-medium text-ink backdrop-blur-md hover:border-ink hover:bg-canvas/85 transition-colors cursor-pointer"
            >
              <Bike
                className="size-3.5 text-heritage"
                strokeWidth={2.8}
              />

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
                    ? currentUser.user_metadata.full_name
                        .slice(0, 2)
                        .toUpperCase()
                    : currentUser.email?.slice(0, 2).toUpperCase() || "RE"}
                </div>

                <span className="max-w-[100px] truncate">
                  {currentUser.user_metadata?.full_name?.split(" ")[0] ||
                    "Garage"}
                </span>
              </Link>
            ) : (
              <Link
                href="/login"
                className="hidden items-center gap-1.5 rounded-control border border-line/70 bg-canvas/60 hover:bg-canvas/85 px-3 py-1.5 text-[12px] font-medium text-ink backdrop-blur-md transition-colors lg:flex"
              >
                <User className="size-3.5 text-mute" />
                <span>Sign In</span>
              </Link>
            )}

            {/* Shopping Bag -> goes straight to /cart */}
            <Link
              href="/cart"
              aria-label={`Bag, ${count} items`}
              className="relative grid size-10 place-items-center cursor-pointer text-ink hover:text-heritage transition-colors"
            >
              <ShoppingBag className="size-5" />

              {mounted && count > 0 && (
                <span className="absolute right-1 top-1 grid size-4 place-items-center rounded-full bg-heritage text-[10px] font-medium text-white">
                  {count}
                </span>
              )}
            </Link>

            {/* Mobile Account */}
            {currentUser ? (
              <Link
                href="/account"
                aria-label="Account"
                className="grid size-8 place-items-center rounded-full bg-heritage text-[11px] font-medium text-white lg:hidden"
              >
                {currentUser.user_metadata?.full_name
                  ? currentUser.user_metadata.full_name
                      .slice(0, 2)
                      .toUpperCase()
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
          </div>
        </div>

        {/* MOBILE SEARCH */}
        <div ref={mobileSearchRef} className="md:hidden">
          <div
            className={`overflow-hidden transition-all duration-300 ease-in-out ${
              mobileCollapsed ? "max-h-0 opacity-0" : "max-h-12 opacity-100"
            }`}
          >
            {/* Delivery strip */}
          </div>

          <div className="shell py-2">
            <div className="relative">
              <Search
                className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-mute"
                aria-hidden
              />

              <input
                aria-label="Search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setIsMobileSearchFocused(true);
                }}
                onFocus={() => setIsMobileSearchFocused(true)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && query.trim()) {
                    e.preventDefault();
                    saveRecentSearch(query);
                    setIsMobileSearchFocused(false);
                    router.push(`/parts?q=${encodeURIComponent(query.trim())}`);
                  }
                }}
                className="h-10 w-full rounded-control border border-line/70 bg-canvas/65 pl-9 pr-10 text-sm backdrop-blur-md outline-none placeholder:text-mute focus:border-ink focus:bg-canvas/95 transition-colors"
                placeholder="Search parts, bike model or OEM…"
              />

              {query ? (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-mute hover:text-ink"
                >
                  <X className="size-4" />
                </button>
              ) : (
                <ScanLine
                  className="absolute right-3 top-1/2 size-5 -translate-y-1/2 text-mute"
                  aria-hidden
                />
              )}
            </div>

            {/* Mobile Empty Query Quick Chips (Recently Searched + Clear All + Popular) */}
            {isMobileSearchFocused && !query.trim() && (
              <div className="mt-2 rounded-card border border-line bg-canvas shadow-lg p-3 space-y-3">
                {recentSearches.length > 0 && (
                  <div>
                    <div className="flex items-center justify-between pb-1.5">
                      <span className="text-[11px] font-medium text-mute">
                        Recently Searched
                      </span>
                      <button
                        type="button"
                        onClick={clearRecentSearches}
                        className="text-[11px] font-medium text-heritage hover:underline cursor-pointer"
                      >
                        Clear All
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {recentSearches.map((term) => (
                        <button
                          key={term}
                          type="button"
                          onClick={() => setQuery(term)}
                          className="inline-flex items-center gap-1 rounded-control border border-line bg-well px-2.5 py-1 text-[12px] text-ink"
                        >
                          <Clock className="size-3 text-mute" />
                          <span>{term}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <div className="pb-1.5 text-[11px] font-medium text-mute">
                    Popular Genuine Parts
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {POPULAR_SEARCHES.map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => setQuery(term)}
                        className="rounded-control border border-line bg-canvas px-2.5 py-1 text-[12px] text-ink"
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Mobile Search Results with Part Image (like Desktop) */}
            {query.trim() && isMobileSearchFocused && (
              <div className="mt-2 rounded-card border border-line bg-canvas shadow-lg p-2">
                {isSearching && searchResults.length === 0 ? (
                  <p className="py-3 text-center text-[12px] text-mute">
                    Searching OEM &amp; part names…
                  </p>
                ) : searchResults.length > 0 ? (
                  <>
                    <div className="px-2 py-1 text-[11px] font-medium text-mute">
                      Matching Genuine Parts ({totalMatches})
                    </div>

                    <ul className="space-y-1 mt-1">
                      {searchResults.slice(0, 4).map((p) => {
                        const compatible = fitsActiveBike(p);

                        return (
                          <li key={p.id}>
                            <Link
                              href={`/parts/${p.id}`}
                              onClick={() => {
                                saveRecentSearch(query);
                                setIsMobileSearchFocused(false);
                                setQuery("");
                              }}
                              className="flex items-center justify-between p-2 rounded-control hover:bg-well transition-colors text-left"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className="size-10 rounded-md bg-white border border-line overflow-hidden p-0.5 shrink-0 flex items-center justify-center">
                                  {p.img ? (
                                    <img
                                      src={p.img}
                                      alt={p.name}
                                      className="h-full w-full object-contain"
                                    />
                                  ) : (
                                    <Package
                                      className="size-4 text-heritage"
                                      strokeWidth={2.8}
                                    />
                                  )}
                                </div>

                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <p className="text-[13px] font-medium text-ink truncate">
                                      {p.name}
                                    </p>

                                    {compatible && activeBike && (
                                      <span className="shrink-0 rounded bg-stock/10 px-1.5 py-0.5 text-[10px] font-medium text-stock">
                                        Fits {activeBike.name}
                                      </span>
                                    )}
                                  </div>

                                  <p className="text-[11px] text-mute truncate">
                                    OEM #{p.oem} · {p.fits}
                                  </p>
                                </div>
                              </div>

                              <div className="text-right shrink-0 pl-2">
                                <p className="font-price text-[13px] font-bold text-ink">
                                  {inr(p.price)}
                                </p>
                              </div>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>

                    {totalMatches > 4 && (
                      <Link
                        href={`/parts?q=${encodeURIComponent(query.trim())}`}
                        onClick={() => {
                          saveRecentSearch(query);
                          setIsMobileSearchFocused(false);
                        }}
                        className="mt-1.5 flex items-center justify-between px-2.5 py-2 border-t border-line text-[12px] font-medium text-heritage"
                      >
                        <span>View all {totalMatches} matching parts</span>
                        <ArrowUpRight className="size-3.5" />
                      </Link>
                    )}
                  </>
                ) : (
                  <p className="py-3 text-center text-[12px] text-mute">
                    No matching OEM or part name for &ldquo;{query.trim()}
                    &rdquo;
                  </p>
                )}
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
                <Search
                  className="size-5 text-heritage"
                  strokeWidth={2.8}
                />
                Search Parts
              </span>

              <ChevronRight className="size-4 text-mute" />
            </Link>

            {/* Shopping Bag -> goes straight to /cart */}
            <Link
              href="/cart"
              onClick={() => setIsMobileMenuOpen(false)}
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
            </Link>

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
                    {currentUser.user_metadata?.full_name ||
                      "Account & Garage"}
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