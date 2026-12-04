"use client";
import { useEffect, useState } from "react";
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
import {
  PinDeliveryInfo,
  checkDeliveryPincode,
  getSavedDeliveryPin,
} from "@/lib/pincode-client";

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
    <div className={`group relative min-w-0 bg-canvas transition-colors focus-within:bg-well ${className}`}>
      <label
        htmlFor={id}
        className="pointer-events-none absolute left-4 top-3 text-[11.5px] text-mute"
      >
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-[60px] w-full cursor-pointer appearance-none truncate bg-transparent pb-2 pl-4 pr-9 pt-6 text-[15px] text-ink outline-none"
      >
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-mute transition-transform group-focus-within:rotate-180"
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
    <section className="shell flex flex-col pt-3 pb-10 md:pt-2 md:pb-12 lg:min-h-[calc(100svh-7.5rem)] lg:max-h-[920px] lg:pt-2 lg:pb-0">
      <style>{`
        @keyframes hero-settle {
          from { opacity: 0; transform: scale(1.04); }
          to { opacity: 1; transform: none; }
        }
        .hero-settle { animation: hero-settle 1.2s cubic-bezier(.2,.7,.2,1) both; }
        @media (prefers-reduced-motion: reduce) { .hero-settle { animation: none; } }
      `}</style>

      {/* Help strip: part of the hero, no border, tight padding */}
      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 py-2.5 mb-3 text-center md:py-1 md:mb-0 text-[12px] font-semibold leading-[18px] text-ink md:gap-x-6 md:text-[14px] md:leading-[20px] lg:text-[15px]">
        <p className="font-weight-700">Parts & Assistance:</p>
        <div className="flex items-center gap-4 md:gap-6">
          <a
            href="https://wa.me/919940043885"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-green-400 transition-opacity hover:text-green-500 font-semibold"
          >
            <MessageCircle className="size-3.5 shrink-0 md:size-4" strokeWidth={2.5} aria-hidden />
            WhatsApp
          </a>
          <span className="h-3 w-px bg-line md:h-4" aria-hidden />
          <a
            href="tel:+919940043885"
            className="inline-flex items-center gap-1.5 text-blue-400 transition-opacity hover:text-blue-600 font-semibold"
          >
            <Phone className="size-3.5 shrink-0 md:size-4" strokeWidth={1.5} aria-hidden />
            9940043885
          </a>
        </div>
      </div>

      <div className="grid gap-10 lg:flex-1 lg:grid-cols-[1.08fr_0.92fr] lg:items-stretch lg:gap-16 lg:py-6 xl:gap-24">
        {/* Text + finder */}
        <div className="flex min-w-0 flex-col justify-center">
          <h1 className="h-display text-ink text-balance !font-[500] !tracking-[-0.035em] !text-[36px] !leading-[1.08] md:!text-[52px] lg:!text-[clamp(2.25rem,min(3.8vw,6.5vh),3.5rem)]">
            Genuine Royal Enfield OEM Spare Parts{" "}
            <span className="text-mute">Online in India</span>
          </h1>

          <p className="mt-6 max-w-[48ch] text-[15.5px] leading-[1.75] text-mute md:mt-7 md:text-[16.5px] lg:mt-[clamp(1.25rem,3vh,1.75rem)] lg:text-[16px]">
            Every OEM replacement part for the Classic 350, Bullet, Meteor, Himalayan,
            Interceptor and Thunderbird, checked against the factory exploded diagram for
            exact fitment. Order today and get fast delivery anywhere in India.
          </p>

          <form onSubmit={handleSubmit} aria-label="Find parts for your bike" className="mt-9 lg:mt-[clamp(1.75rem,4.5vh,2.75rem)]">
            <div className="overflow-hidden rounded-panel border border-line shadow-[0_32px_64px_-40px_rgba(0,0,0,0.28)] transition-shadow focus-within:shadow-[0_36px_72px_-36px_rgba(0,0,0,0.38)]">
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
                className="btn-primary !h-[52px] !w-full !rounded-none !border-0 justify-center"
              >
                Find my parts <ArrowRight className="size-4" />
              </button>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
              <p className="text-[12.5px] text-mute" aria-live="polite">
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

        {/* Product panel: fills the row height on desktop, fixed on smaller screens */}
        <div className="relative h-[340px] sm:h-[400px] md:h-[460px] lg:h-auto lg:min-h-[400px]">
          <div className="absolute inset-0 overflow-hidden rounded-panel bg-well">
            <svg
              viewBox="0 0 100 100"
              className="absolute left-1/2 top-[44%] h-[84%] -translate-x-1/2 -translate-y-1/2 text-line"
              fill="none"
              stroke="currentColor"
              strokeWidth="0.25"
              aria-hidden
            >
              <circle cx="50" cy="50" r="49" />
              <circle cx="50" cy="50" r="33" />
            </svg>

            <span className="part-ref absolute left-4 top-4 inline-block border border-line/60 bg-canvas md:left-5 md:top-5">
              Part #570443/D
            </span>

            <div className="hero-settle absolute inset-x-6 bottom-24 top-14 md:inset-x-10 lg:inset-x-12 lg:bottom-28 lg:top-16">
              <Photo
                src="/images/clutch-rotor.webp"
                alt="Royal Enfield clutch plates and floating brake disc"
                fit="contain"
                className="h-full w-full bg-transparent"
              />
            </div>

            <div className="absolute inset-x-4 bottom-4 flex items-center justify-between gap-4 rounded-card border border-line bg-canvas px-4 py-3 md:inset-x-5 md:bottom-5 lg:px-5 lg:py-3.5">
              <div className="min-w-0">
                <p className="truncate text-[14px] text-ink">Complete Clutch Assembly - Clutch Center with Friction & Steel Plates</p>
                <p className="truncate text-[12px] text-mute">Fits Classic 350, Bullet 350</p>
              </div>
              <p className="shrink-0 text-right">
                <span className="block text-[11.5px] text-mute line-through">₹3950</span>
                <span className="text-[16px] text-ink">₹3800</span>
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Trust + PIN strip */}
      <div className="mt-8 grid border-t border-line lg:mt-0 lg:grid-cols-2">
        {/* Left: trust */}
        <ul className="grid grid-cols-3">
          {trust.map(({ icon: I, t, s }) => (
            <li
              key={t}
              className="flex flex-col items-center justify-center gap-1.5 border-l border-line/70 px-1 py-4 text-center first:border-l-0 md:flex-row md:gap-3 lg:flex-col lg:gap-1.5 xl:flex-row xl:gap-3"
            >
              <I className="size-[18px] shrink-0 text-heritage" strokeWidth={1.25} aria-hidden />
              <div className="min-w-0 md:text-left lg:text-center xl:text-left">
                <p className="text-[11.5px] leading-[15px] text-ink sm:text-[12.5px] md:text-[13px]">{t}</p>
                <p className="hidden text-[11.5px] text-mute sm:block lg:text-[12px]">{s}</p>
              </div>
            </li>
          ))}
        </ul>

        {/* Right: PIN checker */}
        <div className="flex flex-col justify-center border-t border-line py-4 lg:border-l lg:border-t-0 lg:py-3 lg:pl-8">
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
                className="field h-10 w-full pl-9 text-[13.5px]"
              />
            </div>
            <button
              type="submit"
              disabled={checkingPin}
              className="btn-secondary h-10 shrink-0 px-4 text-[13px] disabled:opacity-50"
            >
              {checkingPin ? "Checking…" : "Check"}
            </button>
          </form>

          <p
            id="hero-pin-status"
            aria-live="polite"
            className={`mt-2 flex min-h-[16px] items-start gap-1.5 text-[12px] leading-[16px] ${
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
    </section>
  );
}