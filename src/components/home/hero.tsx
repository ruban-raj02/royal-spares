"use client";
import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ChevronDown,
  ChevronRight,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  Package,
  Truck,
} from "lucide-react";
import { Photo } from "./photo";
import { resolveProductImage } from "@/lib/product-images";
import {
  PinDeliveryInfo,
  checkDeliveryPincode,
  getSavedDeliveryPin,
} from "@/lib/pincode-client";

/* The six products featured in the hero, rotated every 6 seconds. */
const HERO_PART_IDS = ["p4640", "p2237", "p2118", "p722", "p4509", "p2236"];
const ROTATE_MS = 6000;
const FALLBACK_IMG = "/images/clutch-rotor.webp";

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

const models = [
  { label: "Classic 350", slug: "classic-350" },
  { label: "Bullet 350", slug: "bullet-350" },
  { label: "Hunter 350", slug: "hunter-350" },
  { label: "Himalayan 450", slug: "himalayan-450" },
  { label: "Interceptor 650", slug: "interceptor-650" },
  { label: "Continental GT 650", slug: "continental-gt-650" },
];

const years = ["2026", "2025", "2024", "2023", "2022", "2021", "2020", "2019", "2018"];

const groups = [
  { label: "All assemblies", assembly: "all" },
  { label: "Engine & gearbox", assembly: "engine" },
  { label: "Chassis & frame", assembly: "suspension" },
  { label: "Electrical & ECU", assembly: "electrical" },
  { label: "Brakes & wheels", assembly: "brakes" },
  { label: "Transmission & final drive", assembly: "transmission" },
];

const trust = [
  { icon: ShieldCheck, t: "100% genuine", s: "RE hologram intact" },
  { icon: Package, t: "Factory sourced", s: "Direct OEM channels" },
  { icon: Truck, t: "Express delivery", s: "Pan-India coverage" },
];

/* Reveal delay helper: sets the --d custom property used by .hero-rise / .hero-line */
const delay = (ms: number) => ({ "--d": `${ms}ms` } as React.CSSProperties);

/* ------------------------------------------------------------------ */
/* Banner backdrop.                                                    */
/* Mobile: uses its own dedicated image (mobile-hero-banner.png),      */
/* covering the banner zone.                                           */
/* Desktop: the image is drawn wider than the hero and pulled left so  */
/* the bike sits left of the product medallion and stays visible.      */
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
      <div className="absolute inset-0 hidden lg:left-auto lg:right-[10%] lg:block lg:w-[118%] lg:[mask-image:linear-gradient(to_right,#000_92%,transparent)]">
        <Image
          src="/images/hero-banner-v4.png"
          alt=""
          fill
          sizes="120vw"
          className="object-cover lg:object-[50%_35%]"
        />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function Cell({
  id,
  label,
  value,
  onChange,
  options,
  className = "",
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: string[];
  className?: string;
}) {
  return (
    <div className={`group relative min-w-0 bg-canvas transition-colors duration-300 focus-within:bg-well ${className}`}>
      <label
        htmlFor={id}
        className="pointer-events-none absolute left-3.5 top-2 text-[11px] text-mute md:left-4 md:top-3 md:text-[11.5px]"
      >
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-[54px] w-full cursor-pointer appearance-none truncate bg-transparent pb-1.5 pl-3.5 pr-9 pt-5 text-[16px] text-ink outline-none md:h-[60px] md:pb-2 md:pl-4 md:pt-6 md:text-[15px]"
      >
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-mute transition-transform duration-300 group-focus-within:rotate-180"
        strokeWidth={1.5}
        aria-hidden
      />
    </div>
  );
}

export function Hero() {
  const router = useRouter();
  const [modelIdx, setModelIdx] = useState(0);
  const [year, setYear] = useState(years[0]);
  const [groupIdx, setGroupIdx] = useState(0);

  // PIN code checker (same logic as the cart drawer)
  const [pin, setPin] = useState("");
  const [pinInfo, setPinInfo] = useState<PinDeliveryInfo | null>(null);
  const [pinError, setPinError] = useState<string | null>(null);
  const [checkingPin, setCheckingPin] = useState(false);

  // Featured parts from the API, rotating every 4s
  const [parts, setParts] = useState<HeroPart[]>([]);
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchHeroParts()
      .then((list) => !cancelled && setParts(list))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (parts.length < 2 || paused) return;
    const t = setInterval(() => setActive((i) => (i + 1) % parts.length), ROTATE_MS);
    return () => clearInterval(t);
  }, [parts.length, paused]);

  const part = parts[active % Math.max(parts.length, 1)];

  const model = models[modelIdx];
  const group = groups[groupIdx];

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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    router.push(
      group.assembly === "all"
        ? `/bikes/${model.slug}`
        : `/bikes/${model.slug}?assembly=${group.assembly}`
    );
  };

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

  return (
    <section className="relative isolate overflow-hidden bg-canvas">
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
            className="hero-rise mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-1.5 text-[12px] leading-[18px] text-mute md:mb-0 md:justify-center md:gap-x-5 md:py-1 md:text-center md:text-[13.5px]"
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
                className="inline-flex items-center gap-1.5 py-1 font-medium text-ink underline decoration-heritage decoration-1 underline-offset-4 transition-colors duration-300 hover:text-heritage md:py-0"
              >
                <MessageCircle className="size-3.5 shrink-0 text-heritage md:size-4" strokeWidth={1.75} aria-hidden />
                WhatsApp us
              </a>
              <a
                href="tel:+919940043885"
                className="inline-flex items-center gap-1.5 py-1 font-medium text-ink underline decoration-heritage decoration-1 underline-offset-4 transition-colors duration-300 hover:text-heritage md:py-0"
              >
                <Phone className="size-3.5 shrink-0 text-heritage md:size-4" strokeWidth={1.75} aria-hidden />
                99400 43885
              </a>
            </div>
          </div>

          <div className="grid gap-4 md:gap-8 lg:flex-1 lg:grid-cols-[1.08fr_0.92fr] lg:items-stretch lg:gap-10 lg:py-6 xl:gap-16">
            {/* Text + finder */}
            <div className="relative isolate flex min-w-0 flex-col justify-center">
              {/* Calms the background behind the copy so type stays crisp */}
              <div className="absolute -inset-x-8 -inset-y-6 -z-10 rounded-[3rem] bg-canvas/75 blur-2xl" aria-hidden />

              <span
                className="hero-line mb-3 block h-px w-12 bg-heritage md:mb-7 md:w-16"
                style={delay(100)}
                aria-hidden
              />
              <div className="pb-1 md:pb-2 md:pl-1">
                <p
                  className="hero-rise text-[12.5px] font-semibold tracking-[0.02em] text-ink md:text-[17px]"
                  style={delay(150)}
                >
                  GSTIN : 33CHKPN9696J1ZG
                </p>
              </div>
              <h1
                className="hero-rise text-ink text-balance font-[family-name:var(--font-heading)] !font-[500] !tracking-[-0.025em] !text-[30px] !leading-[1.08] md:!text-[58px] md:!leading-[1.04] lg:!text-[clamp(2.5rem,min(3.9vw,6.8vh),3.9rem)]"
                style={delay(200)}
              >
                Genuine Royal Enfield OEM Spare Parts{" "}
                <em className="font-normal italic text-heritage">Online in India</em>
              </h1>

              <p
                className="hero-rise mt-2.5 max-w-[46ch] text-[13.5px] leading-[1.55] text-ink/75 md:mt-7 md:text-[17px] md:leading-[1.7] lg:mt-[clamp(1.25rem,3vh,1.75rem)] lg:text-[16.5px]"
                style={delay(350)}
              >
                Original Royal Enfield OEM spare parts — Classic 350, Bullet, Meteor, Himalayan & Interceptor. Exact fit guaranteed, GST invoice, fast delivery across India.
              </p>

              <form
                onSubmit={handleSubmit}
                aria-label="Find parts for your bike"
                className="hero-rise mt-4 md:mt-7 lg:mt-[clamp(1.75rem,4.5vh,2.75rem)]"
                style={delay(500)}
              >
                <div className="overflow-hidden rounded-panel border border-line border-t-2 bg-canvas shadow-[0_1px_0_rgba(255,255,255,0.4)_inset,0_2px_4px_-2px_rgba(0,0,0,0.12),0_36px_70px_-34px_rgba(0,0,0,0.38)] transition-shadow duration-500 focus-within:shadow-[0_1px_0_rgba(255,255,255,0.4)_inset,0_2px_4px_-2px_rgba(0,0,0,0.12),0_44px_80px_-32px_rgba(0,0,0,0.46)]">
                  <div className="grid grid-cols-2 gap-px bg-line sm:grid-cols-[1.5fr_0.8fr_1.3fr]">
                    <Cell
                      id="model"
                      label="Motorcycle"
                      value={model.label}
                      onChange={(v) => {
                        const i = models.findIndex((m) => m.label === v);
                        if (i >= 0) setModelIdx(i);
                      }}
                      options={models.map((m) => m.label)}
                      className="col-span-2 sm:col-span-1"
                    />
                    <Cell id="year" label="Year" value={year} onChange={setYear} options={years} />
                    <Cell
                      id="group"
                      label="Assembly"
                      value={group.label}
                      onChange={(v) => {
                        const i = groups.findIndex((g) => g.label === v);
                        if (i >= 0) setGroupIdx(i);
                      }}
                      options={groups.map((g) => g.label)}
                    />
                  </div>
                  <button
                    type="submit"
                    className="btn-primary !h-12 !w-full !rounded-none !border-0 justify-center md:!h-[52px]"
                  >
                    Find my parts <ArrowRight className="size-4" />
                  </button>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-6 gap-y-1 md:mt-5 md:gap-y-2">
                  <p className="text-[12px] text-mute md:text-[12.5px]" aria-live="polite">
                    Showing parts verified for{" "}
                    <span className="text-ink">
                      {model.label}, {year}
                    </span>
                  </p>
                  <Link href="/parts" className="link-action">
                    Browse all spare parts <ChevronRight className="size-3.5" />
                  </Link>
                </div>
              </form>
            </div>

            {/* Product medallion (centered on mobile, pushed right on desktop so the bike shows on its left) */}
            <div className="relative h-[330px] sm:h-[440px] md:h-[500px] lg:h-auto lg:min-h-[460px]">
              {/* Gauge rings with a brass sweep */}
              <svg
                viewBox="0 0 100 100"
                className="absolute left-1/2 top-[43%] aspect-square h-[88%] -translate-x-1/2 -translate-y-1/2 text-heritage lg:left-[68%] lg:h-[78%]"
                fill="none"
                aria-hidden
              >
                <defs>
                  <linearGradient id="gauge-sweep" gradientUnits="userSpaceOnUse" x1="15" y1="85" x2="88" y2="30">
                    <stop offset="0" stopColor="currentColor" stopOpacity="1" />
                    <stop offset="1" stopColor="currentColor" stopOpacity="0.12" />
                  </linearGradient>
                </defs>
                <g className="text-line" stroke="currentColor" strokeWidth="0.3">
                  <circle cx="50" cy="50" r="48.5" />
                  <circle cx="50" cy="50" r="41" />
                  <circle cx="50" cy="50" r="28" />
                </g>
                <path
                  d="M17.47 82.53A46 46 0 1 1 82.53 82.53"
                  stroke="url(#gauge-sweep)"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                />
                <circle cx="17.47" cy="82.53" r="1.5" fill="currentColor" />
                <circle cx="82.53" cy="82.53" r="1" fill="currentColor" opacity="0.35" />
              </svg>

              {/* Medallion */}
              <div className="absolute left-1/2 top-[43%] aspect-square h-[70%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-gradient-to-b from-canvas to-well shadow-[inset_0_2px_28px_rgba(255,255,255,0.7),0_60px_90px_-40px_rgba(0,0,0,0.5)] lg:left-[68%] lg:h-[62%]">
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

              {/* Floating plaque */}
              <Link
                href={part ? `/parts/${part.id}` : "/parts"}
                onMouseEnter={() => setPaused(true)}
                onMouseLeave={() => setPaused(false)}
                aria-label={part ? `View ${part.name}` : "Browse spare parts"}
                className="absolute inset-x-0 bottom-0 mx-auto flex max-w-[470px] items-center justify-between gap-3 rounded-[18px] bg-canvas/85 px-4 py-3 shadow-[0_1px_0_rgba(255,255,255,0.7)_inset,0_34px_60px_-30px_rgba(0,0,0,0.55)] backdrop-blur-xl sm:px-6 md:gap-5 md:rounded-[28px] md:py-3.5 lg:left-auto lg:right-0 lg:mx-0"
              >
                {part ? (
                  <>
                    <div key={`t-${part.id}`} className="hero-rise min-w-0">
                      <p className="font-[family-name:var(--font-heading)] line-clamp-2 text-[15px] leading-5 text-ink sm:text-[18px] sm:leading-6 md:line-clamp-1">
                        {part.name}
                      </p>
                      {part.sub && (
                        <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-[15px] text-mute md:line-clamp-1 md:text-[12px] md:leading-normal">
                          {part.sub}
                        </p>
                      )}
                    </div>
                    <p key={`p-${part.id}`} className="hero-rise shrink-0 text-right">
                      {part.mrp > part.price && (
                        <span className="block font-sans text-[11.5px] font-bold text-mute line-through">
                          {inr(part.mrp)}
                        </span>
                      )}
                      <span className="block font-sans text-[20px] font-bold leading-6 text-ink md:text-[22px]">
                        {inr(part.price)}
                      </span>
                      {part.mrp > part.price && (
                        <span className="block text-[11.5px] text-stock">
                          You save <span className="font-sans font-bold">{inr(part.mrp - part.price)}</span>
                        </span>
                      )}
                    </p>
                  </>
                ) : (
                  /* loading placeholder, same footprint as the real plaque */
                  <div className="w-full animate-pulse space-y-2 py-1" aria-hidden>
                    <div className="h-4 w-3/5 rounded bg-well" />
                    <div className="h-3 w-4/5 rounded bg-well" />
                  </div>
                )}
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* ============ Trust + PIN bar (solid, always fully visible) ============ */}
      <div className="relative border-t border-line bg-canvas shadow-[0_-18px_30px_-24px_rgba(0,0,0,0.25)]">
        <div className="shell grid lg:grid-cols-2">
          <ul className="grid grid-cols-3">
            {trust.map(({ icon: I, t, s }) => (
              <li
                key={t}
                className="flex flex-col items-center justify-center gap-1 border-l border-line/70 px-1 py-2.5 text-center first:border-l-0 md:flex-row md:gap-3 md:px-1.5 md:py-4 lg:flex-col lg:gap-1.5 xl:flex-row xl:gap-3"
              >
                <I className="size-5 shrink-0 text-heritage" strokeWidth={1.25} aria-hidden />
                <div className="min-w-0 md:text-left lg:text-center xl:text-left">
                  <p className="text-[12px] font-medium leading-[15px] text-ink md:text-[13px]">{t}</p>
                  <p className="mt-0.5 text-[10.5px] leading-[14px] text-mute sm:text-[11.5px] lg:text-[12px]">{s}</p>
                </div>
              </li>
            ))}
          </ul>

          <div className="flex flex-col justify-center border-t border-line py-3 md:py-4 lg:border-l lg:border-t-0 lg:py-3 lg:pl-8">
            <form onSubmit={handlePinSubmit} className="flex items-center gap-2 sm:gap-3">
              <label htmlFor="hero-pin" className="hidden shrink-0 text-[12.5px] text-mute xl:block">
                Delivery to
              </label>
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
              className={`mt-1.5 flex min-h-[16px] items-start gap-1.5 text-[12px] leading-[16px] md:mt-2 ${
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
      </div>
    </section>
  );
}