"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  MapPin,
  MessageCircle,
  Phone,
  Truck,
} from "lucide-react";
import { Photo } from "./photo";
import { resolveProductImage } from "@/lib/product-images";
import {
  PinDeliveryInfo,
  checkDeliveryPincode,
  getSavedDeliveryPin,
} from "@/lib/pincode-client";

/* ------------------------------------------------------------------ */
/* Featured parts.                                                     */
/* IMPORTANT: use EFI / J-series compatible parts here (oil filter     */
/* kit, brake pads, LED headlamp...). Replace these IDs with the real  */
/* IDs from your catalogue. Legacy-only parts (carburettor, UCE) are   */
/* also filtered out automatically below.                              */
/* ------------------------------------------------------------------ */
const HERO_PART_IDS = ["p4640", "p2237", "p2118", "p722", "p4509", "p2236"];
const ROTATE_MS = 6000;
/* Full circle (r=46) starting at the bottom-left, same start point as the original sweep arc */
const RING_PATH = "M17.47 82.53A46 46 0 1 1 82.53 82.53A46 46 0 0 1 17.47 82.53";
const FALLBACK_IMG = "/images/clutch-rotor.webp";

const LEGACY_ONLY_RE = /carbur|\bUCE\b|cast[\s-]?iron|legacy/i;

type HeroPart = {
  id: string;
  name: string;
  oem: string;
  img: string;
  sub: string;
  price: number;
  mrp: number;
};

const WORKER_API_BASE =
  process.env.NEXT_PUBLIC_WORKER_API_URL || "https://royal-spares.rubanraj112002.workers.dev";

/* Same endpoint and field mapping as the product pages: GET /products/:id */
async function fetchHeroPart(id: string): Promise<HeroPart | null> {
  const res = await fetch(`${WORKER_API_BASE}/products/${encodeURIComponent(id)}`);
  if (!res.ok) return null;
  const p = await res.json();
  if (!p?.id) return null;
  const price = p.pricing?.price ?? p.price_inr ?? 0;
  const mrp = p.pricing?.mrp ?? p.mrp_inr ?? price;
  return {
    id: p.id,
    name: p.name,
    oem: p.oem_ref ?? "",
    img: resolveProductImage(p.name, p.images?.[0] ?? "") || FALLBACK_IMG,
    sub: p.fitment?.headline || p.category?.bike || "",
    price,
    mrp,
  };
}

async function fetchHeroParts(): Promise<HeroPart[]> {
  const results = await Promise.allSettled(HERO_PART_IDS.map(fetchHeroPart));
  // keep the configured order, drop any that failed
  return results.flatMap((r) => (r.status === "fulfilled" && r.value ? [r.value] : []));
}

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

/* Reveal delay helper: sets the --d custom property used by .hero-rise / .hero-line */
const delay = (ms: number) => ({ "--d": `${ms}ms` } as React.CSSProperties);

/* Icon wrapper: fixed box + overflow-visible so icons are never clipped */
function IconBox({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex size-[18px] shrink-0 items-center justify-center overflow-visible text-heritage [&>svg]:size-[18px] [&>svg]:overflow-visible">
      {children}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Banner backdrop.                                                    */
/* Mobile: dedicated image covering the banner zone.                   */
/* Desktop: wider image pulled left so the bike sits left of the       */
/* medallion. A solid canvas fade on the left keeps copy high-contrast */
/* and hides any watermark baked into the artwork.                     */
/* ------------------------------------------------------------------ */

function HeroBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      {/* Mobile / tablet banner (hidden from lg up) */}
      <div className="absolute inset-0 lg:hidden">
        <Image
          src="/images/mobile-banner-v2.png"
          alt=""
          fill
          sizes="100vw"
          className="object-cover object-center"
        />
      </div>

      {/* Desktop banner (hidden below lg) */}
      <div className="absolute inset-0 hidden lg:left-auto lg:right-0 lg:block lg:w-[136%]">
        <Image
          src="/images/hero-banner-v4.png"
          alt=""
          fill
          sizes="140vw"
          className="object-cover lg:object-[50%_35%]"
        />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

export function Hero() {
  const sectionRef = useRef<HTMLElement>(null);

  // PIN code checker (same logic as the cart drawer)
  const [pin, setPin] = useState("");
  const [pinInfo, setPinInfo] = useState<PinDeliveryInfo | null>(null);
  const [pinError, setPinError] = useState<string | null>(null);
  const [checkingPin, setCheckingPin] = useState(false);

  // Featured parts from the API, rotating every ROTATE_MS
  const [allParts, setAllParts] = useState<HeroPart[]>([]);
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchHeroParts()
      .then((list) => !cancelled && setAllParts(list))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  /* Hide legacy-only parts (carburettor, UCE) so the hero never shows a part that doesn't fit current EFI bikes */
  const parts = useMemo(
    () => allParts.filter((p) => !LEGACY_ONLY_RE.test(`${p.name} ${p.sub}`)),
    [allParts]
  );

  useEffect(() => {
    setActive(0);
  }, [parts.length]);

  /* The ring animation drives the rotation: when it finishes, go to the next part. */
  const advance = () => setActive((i) => (i + 1) % Math.max(parts.length, 1));

  const part = parts[active % Math.max(parts.length, 1)];

  /* Tell the header whether the hero is on screen, so it can show the
     compact "My Garage" pill only after the hero has scrolled away.
     Header usage:
       useEffect(() => {
         const on = (e: Event) => setShowGarage(!(e as CustomEvent<boolean>).detail);
         window.addEventListener("hero-visibility", on);
         return () => window.removeEventListener("hero-visibility", on);
       }, []);                                                          */
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      ([entry]) => {
        window.dispatchEvent(new CustomEvent("hero-visibility", { detail: entry.isIntersecting }));
      },
      { threshold: 0.15 }
    );
    io.observe(el);
    return () => {
      io.disconnect();
      window.dispatchEvent(new CustomEvent("hero-visibility", { detail: false }));
    };
  }, []);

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

  const handlePinSubmit = async (e: React.FormEvent) => {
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

  const partHref = part ? `/parts/${part.id}` : "/parts";

  return (
    <section ref={sectionRef} className="relative isolate overflow-hidden bg-canvas">
      <style>{`
        @keyframes hero-settle {
          from { opacity: 0; transform: translateY(10px) scale(1.03); }
          to { opacity: 1; transform: none; }
        }
        .hero-settle { animation: hero-settle 1.4s cubic-bezier(.2,.7,.2,1) both; }

        @keyframes hero-rise {
          from { opacity: 0; transform: translateY(14px); filter: blur(4px); }
          to { opacity: 1; transform: none; filter: blur(0); }
        }
        .hero-rise {
          animation: hero-rise 0.9s cubic-bezier(.2,.7,.2,1) both;
          animation-delay: var(--d, 0ms);
        }

        @keyframes hero-line {
          from { transform: scaleX(0); }
          to { transform: scaleX(1); }
        }
        .hero-line {
          transform-origin: left;
          animation: hero-line 0.8s cubic-bezier(.2,.7,.2,1) both;
          animation-delay: var(--d, 0ms);
        }

        @keyframes hero-ring {
          from { stroke-dashoffset: 100; }
          to { stroke-dashoffset: 0; }
        }
        .hero-ring {
          stroke-dasharray: 100;
          stroke-dashoffset: 100;
          animation: hero-ring ${ROTATE_MS}ms linear both;
        }
        .hero-ring[data-paused="true"] { animation-play-state: paused; }

        @media (prefers-reduced-motion: reduce) {
          .hero-settle, .hero-rise, .hero-line { animation: none; }
        }
      `}</style>

      {/* ============ Banner zone ============ */}
      <div className="relative isolate">
        <HeroBackdrop />

        <div className="shell flex flex-col pt-1 pb-4 md:pt-2 md:pb-10 lg:min-h-[calc(100svh-12rem)] lg:max-h-[820px] lg:pb-4 lg:pt-2">
          {/* Help strip: one row on mobile */}
          <div
            className="hero-rise mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-1.5 text-[12px] leading-[18px] text-mute md:mb-2 md:justify-start md:gap-x-6 md:py-1 md:text-left md:text-[13.5px]"
            style={delay(0)}
          >
            <p className="font-semibold text-black">
              Need help<span className="hidden md:inline"> choosing a part</span>?
            </p>
            <div className="flex items-center gap-3 md:gap-5">
              <a
                href="https://wa.me/919940043885"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-0.5 py-1.5 font-medium leading-none text-ink underline decoration-heritage decoration-1 underline-offset-4 transition-colors duration-300 hover:text-heritage md:py-0"
              >
                <IconBox>
                  <MessageCircle strokeWidth={1.75} aria-hidden />
                </IconBox>
                WhatsApp us
              </a>
              <a
                href="tel:+919940043885"
                className="inline-flex items-center gap-2 px-0.5 py-1.5 font-medium leading-none text-ink underline decoration-heritage decoration-1 underline-offset-4 transition-colors duration-300 hover:text-heritage md:py-0"
              >
                <IconBox>
                  <Phone strokeWidth={1.75} aria-hidden />
                </IconBox>
                99400 43885
              </a>
            </div>
          </div>

          <div className="grid gap-4 md:gap-8 lg:flex-1 lg:grid-cols-[1.08fr_0.92fr] lg:items-stretch lg:gap-10 lg:py-6 xl:gap-16">
            {/* Text + finder */}
            <div className="relative isolate flex min-w-0 flex-col justify-center">
              {/* Calms the background behind the copy so type stays crisp */}
              <div className="absolute -inset-x-8 -inset-y-6 -z-10 rounded-[3rem] bg-canvas/80 blur-2xl" aria-hidden />

              <span
                className="hero-line mb-3 block h-px w-12 bg-heritage md:mb-6 md:w-16"
                style={delay(100)}
                aria-hidden
              />

              {/* Value proposition eyebrow: plain spacing between items, no dots */}
              <p
                className="hero-rise mb-2 flex flex-wrap gap-x-6 gap-y-0.5 text-[12px] font-semibold tracking-[0.01em] text-ink md:mb-3 md:gap-x-8 md:text-[14px]"
                style={delay(150)}
              >
                <span>100% Genuine RE OEM Parts</span>
                <span>Pan-India Shipping</span>
                <span>GST Invoice Available</span>
              </p>

              <h1
                className="hero-rise text-ink text-balance font-[family-name:var(--font-heading)] !font-[500] !tracking-[-0.025em] !text-[30px] !leading-[1.08] md:!text-[58px] md:!leading-[1.04] lg:!text-[clamp(2.5rem,min(3.9vw,6.8vh),3.9rem)]"
                style={delay(200)}
              >
                Genuine Royal Enfield <em className="font-normal italic text-heritage">OEM Spare Parts</em>
              </h1>

              <p
                className="hero-rise mt-2.5 max-w-[46ch] text-[13.5px] leading-[1.55] text-ink/75 md:mt-7 md:text-[17px] md:leading-[1.7] lg:mt-[clamp(1.25rem,3vh,1.75rem)] lg:text-[16.5px]"
                style={delay(350)}
              >
                Exact-fit parts for Classic, Bullet, Meteor, Himalayan &amp; 650 Twins—shipped across India with GST billing.
              </p>

              <div
                className="hero-rise mt-4 md:mt-7 lg:mt-[clamp(1.75rem,4.5vh,2.75rem)]"
                style={delay(500)}
              >
                <Link
                  href="/parts"
                  className="btn-primary !h-12 w-auto min-w-[170px] justify-center !px-6 !text-[13.5px] sm:min-w-[200px] md:!h-11 md:!text-[14px]"
                >
                  Explore parts <ArrowRight className="size-4" aria-hidden />
                </Link>
              </div>

              {/* Delivery PIN check, directly below the Explore parts button */}
              <div className="hero-rise mt-3 max-w-[420px] md:mt-4" style={delay(600)}>
                <label htmlFor="hero-pin" className="sr-only">
                  Delivery PIN code
                </label>
                <form onSubmit={handlePinSubmit} className="flex items-center gap-2 sm:gap-3">
                  <div className="relative min-w-0 flex-1">
                    <MapPin
                      className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-mute"
                      strokeWidth={1.5}
                      aria-hidden
                    />
                    <input
                      id="hero-pin"
                      type="text"
                      inputMode="numeric"
                      autoComplete="postal-code"
                      maxLength={6}
                      value={pin}
                      onChange={(e) => {
                        setPin(e.target.value.replace(/\D/g, ""));
                        if (pinError) setPinError(null);
                      }}
                      placeholder="Enter 6-digit PIN code"
                      aria-invalid={!!pinError}
                      aria-describedby="hero-pin-status"
                      className="field h-11 w-full pl-9 text-[16px] md:h-10 md:text-[13.5px]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={checkingPin}
                    className="btn-secondary h-11 shrink-0 px-4 text-[13px] disabled:opacity-50 md:h-10"
                  >
                    {checkingPin ? "Checking…" : "Check"}
                  </button>
                </form>

                <p
                  id="hero-pin-status"
                  aria-live="polite"
                  className={`mt-2 flex min-h-[16px] items-start gap-1.5 text-[12px] leading-[16px] font-semibold ${
                    pinError ? "text-danger" : "text-stock"
                  }`}
                >
                  {pinError ? (
                    pinError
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
                    <span className="text-mute">Check delivery time for your PIN code</span>
                  )}
                </p>
              </div>
            </div>

            {/* Product medallion (centered on mobile, pushed right on desktop so the bike shows on its left) */}
            <div className="relative h-[330px] sm:h-[440px] md:h-[500px] lg:h-auto lg:min-h-[460px]">
              {/* Gauge rings with a brass sweep */}
              <svg
                viewBox="0 0 100 100"
                className="absolute left-1/2 top-[43%] aspect-square h-[88%] -translate-x-1/2 -translate-y-1/2 text-heritage lg:left-[66%] lg:top-[46%] lg:h-[88%]"
                fill="none"
                aria-hidden
              >
                <defs>
                  <linearGradient id="gauge-sweep" gradientUnits="userSpaceOnUse" x1="15" y1="85" x2="88" y2="30">
                    <stop offset="0" stopColor="currentColor" stopOpacity="1" />
                    <stop offset="1" stopColor="currentColor" stopOpacity="0.6" />
                  </linearGradient>
                </defs>
                <g className="text-line" stroke="currentColor" strokeWidth="0.3">
                  <circle cx="50" cy="50" r="48.5" />
                  <circle cx="50" cy="50" r="41" />
                  <circle cx="50" cy="50" r="28" />
                </g>
                {/* The existing green ring is the progress ring: it draws around over ROTATE_MS,
                    then the next part appears and it restarts. */}
                <path d={RING_PATH} stroke="currentColor" strokeOpacity="0.15" strokeWidth="1.2" />
                {part && parts.length > 1 ? (
                  <path
                    key={`ring-${part.id}-${active}`}
                    className="hero-ring"
                    data-paused={paused}
                    onAnimationEnd={advance}
                    d={RING_PATH}
                    pathLength={100}
                    stroke="url(#gauge-sweep)"
                    strokeWidth="1.2"
                    strokeLinecap="round"
                  />
                ) : (
                  <path d="M17.47 82.53A46 46 0 1 1 82.53 82.53" stroke="url(#gauge-sweep)" strokeWidth="1.2" strokeLinecap="round" />
                )}
                <circle cx="17.47" cy="82.53" r="1.5" fill="currentColor" />
                <circle cx="82.53" cy="82.53" r="1" fill="currentColor" opacity="0.35" />
              </svg>

              {/* Medallion */}
              <div className="absolute left-1/2 top-[43%] aspect-square h-[70%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-gradient-to-b from-canvas to-well shadow-[inset_0_2px_28px_rgba(255,255,255,0.7),0_60px_90px_-40px_rgba(0,0,0,0.5)] lg:left-[66%] lg:top-[46%] lg:h-[70%]">
                {part && (
                  <div
                    key={part.id}
                    className="hero-settle absolute inset-[5%] overflow-hidden rounded-full bg-white shadow-[0_0_0_1px_rgba(0,0,0,0.06),0_18px_36px_-14px_rgba(0,0,0,0.35)]"
                  >
                    <Photo
                      src={part.img}
                      alt={part.name}
                      fit="cover"
                      priority
                      className="h-full w-full !rounded-full"
                    />
                  </div>
                )}
              </div>

              {part && (
                <p
                  key={`oem-${part.id}`}
                  className="hero-rise font-[family-name:var(--font-heading)] absolute left-0 top-0 text-[12.5px] italic text-mute md:left-3 md:top-2 md:text-[14px] lg:left-auto lg:right-3"
                >
                  OEM. <span className="not-italic text-ink">{part.oem}</span>
                </p>
              )}

              {/* Floating plaque with its own CTA.
                  The card is a <div> (not a Link) so the button can live inside it validly. */}
              <div
                onMouseEnter={() => setPaused(true)}
                onMouseLeave={() => setPaused(false)}
                onFocusCapture={() => setPaused(true)}
                onBlurCapture={() => setPaused(false)}
                className="absolute inset-x-0 bottom-0 mx-auto max-w-[470px] rounded-[18px] bg-canvas/90 px-4 py-3 shadow-[0_1px_0_rgba(255,255,255,0.7)_inset,0_34px_60px_-30px_rgba(0,0,0,0.55)] backdrop-blur-xl sm:px-6 md:rounded-[28px] md:py-4 lg:left-auto lg:right-0 lg:mx-0"
              >
                {part ? (
                  <>
                    <div className="flex items-center justify-between gap-3 md:gap-5">
                      <Link
                        href={partHref}
                        key={`t-${part.id}`}
                        aria-label={`View ${part.name}`}
                        className="hero-rise min-w-0 focus-visible:outline-none"
                      >
                        <p className="font-[family-name:var(--font-heading)] line-clamp-2 text-[15px] leading-5 text-ink sm:text-[18px] sm:leading-6 md:line-clamp-1">
                          {part.name}
                        </p>
                        {part.sub && (
                          <p className="mt-0.5 line-clamp-1 text-[11.5px] leading-[15px] text-mute md:text-[12px] md:leading-normal">
                            {part.sub}
                          </p>
                        )}
                      </Link>
                      <p key={`p-${part.id}`} className="hero-rise shrink-0 text-right">
                        {part.mrp > part.price && (
                          <span className="block font-price text-[11.5px] font-bold text-mute line-through">
                            {inr(part.mrp)}
                          </span>
                        )}
                        <span className="block font-price text-[20px] font-bold leading-6 text-ink md:text-[22px]">
                          {inr(part.price)}
                        </span>
                        {part.mrp > part.price && (
                          <span className="block text-[11.5px] text-stock">
                            You save <span className="font-price font-bold">{inr(part.mrp - part.price)}</span>
                          </span>
                        )}
                      </p>
                    </div>

                    <Link
                      href={partHref}
                      className="btn-primary mt-3 !h-10 !w-full justify-center !text-[13.5px]"
                    >
                      View part <ArrowRight className="size-4" aria-hidden />
                    </Link>
                  </>
                ) : (
                  /* loading placeholder, same footprint as the real plaque */
                  <div className="w-full animate-pulse space-y-2 py-1" aria-hidden>
                    <div className="h-4 w-3/5 rounded bg-well" />
                    <div className="h-3 w-4/5 rounded bg-well" />
                    <div className="h-10 w-full rounded bg-well" />
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}