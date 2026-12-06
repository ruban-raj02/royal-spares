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

/* Reveal delay helper: sets the --d custom property used by .hero-rise / .hero-line */
const delay = (ms: number) => ({ "--d": `${ms}ms` } as React.CSSProperties);

/* ------------------------------------------------------------------ */
/* Engraved parts illustrations                                        */
/* Solid hairlines only. Every drawing dissolves through a gradient    */
/* so nothing ends in a hard edge. Brass is used for the key contours. */
/* ------------------------------------------------------------------ */

const f = (n: number) => n.toFixed(2);
const pt = (r: number, deg: number): [number, number] => {
  const a = (deg * Math.PI) / 180;
  return [r * Math.cos(a), r * Math.sin(a)];
};

function arcPath(r: number, a0: number, a1: number) {
  const [x0, y0] = pt(r, a0);
  const [x1, y1] = pt(r, a1);
  return `M${f(x0)} ${f(y0)}A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${f(x1)} ${f(y1)}`;
}

function slotPath(r1: number, r2: number, a0: number, a1: number) {
  const [x0, y0] = pt(r2, a0);
  const [x1, y1] = pt(r2, a1);
  const [x2, y2] = pt(r1, a1);
  const [x3, y3] = pt(r1, a0);
  return `M${f(x0)} ${f(y0)}A${r2} ${r2} 0 0 1 ${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}A${r1} ${r1} 0 0 0 ${f(x3)} ${f(y3)}Z`;
}

function gearPath(n: number, r1: number, r2: number) {
  const s = 360 / n;
  let d = "";
  for (let i = 0; i < n; i++) {
    const a = i * s;
    const p = [
      pt(r1, a - 0.34 * s),
      pt(r2, a - 0.16 * s),
      pt(r2, a + 0.16 * s),
      pt(r1, a + 0.34 * s),
    ];
    d += `${i === 0 ? "M" : "L"}${f(p[0][0])} ${f(p[0][1])}`;
    d += `L${f(p[1][0])} ${f(p[1][1])}L${f(p[2][0])} ${f(p[2][1])}L${f(p[3][0])} ${f(p[3][1])}`;
  }
  return d + "Z";
}

type GradProps = {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  tone?: string;
  from?: number;
  to?: number;
};

function Grad({ id, x1, y1, x2, y2, tone = "text-ink", from = 0.9, to = 0 }: GradProps) {
  return (
    <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={x1} y1={y1} x2={x2} y2={y2} className={tone}>
      <stop offset="0" stopColor="currentColor" stopOpacity={from} />
      <stop offset="1" stopColor="currentColor" stopOpacity={to} />
    </linearGradient>
  );
}

const hair = (id: string) => ({
  fill: "none",
  stroke: `url(#${id})`,
  strokeWidth: 1,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
});

function Gear({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="-150 -150 300 300" className={className} aria-hidden>
      <defs>
        <Grad id="gear-ink" x1={-20} y1={-20} x2={140} y2={140} />
        <Grad id="gear-brass" x1={-20} y1={-20} x2={140} y2={140} tone="text-heritage" from={1} />
        <Grad id="gear-fill" x1={-20} y1={-20} x2={140} y2={140} tone="text-heritage" from={0.22} />
      </defs>
      <g {...hair("gear-ink")}>
        <path d={gearPath(18, 104, 124)} fill="url(#gear-fill)" />
        <circle r="92" />
        <circle r="72" />
        {Array.from({ length: 5 }, (_, k) => (
          <path key={k} d={slotPath(50, 66, k * 72 + 10, k * 72 + 62)} fill="url(#gear-fill)" />
        ))}
        <circle r="38" />
      </g>
      <g {...hair("gear-brass")}>
        <circle r="104" />
        <circle r="18" />
        <circle r="8" />
      </g>
    </svg>
  );
}

function BrakeDisc({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="-150 -150 300 300" className={className} aria-hidden>
      <defs>
        <Grad id="disc-ink" x1={20} y1={-20} x2={-150} y2={150} />
        <Grad id="disc-brass" x1={20} y1={-20} x2={-150} y2={150} tone="text-heritage" from={1} />
        <Grad id="disc-fill" x1={20} y1={-20} x2={-150} y2={150} tone="text-heritage" from={0.2} />
      </defs>
      <g {...hair("disc-brass")}>
        <circle r="146" />
        <circle r="138" />
      </g>
      <g {...hair("disc-ink")}>
        <circle r="124" />
        <circle r="94" />
        {Array.from({ length: 24 }, (_, i) => (
          <path key={i} d={slotPath(100, 118, i * 15 + 2, i * 15 + 12)} fill="url(#disc-fill)" />
        ))}
        <circle r="80" />
        <circle r="64" />
        {Array.from({ length: 6 }, (_, k) => (
          <path key={k} d={slotPath(34, 54, k * 60 + 8, k * 60 + 52)} fill="url(#disc-fill)" />
        ))}
      </g>
      <g {...hair("disc-brass")}>
        <circle r="22" />
        <circle r="12" />
      </g>
    </svg>
  );
}

function Piston({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="-70 -115 140 355" className={className} aria-hidden>
      <defs>
        <Grad id="pis-ink" x1={0} y1={-70} x2={0} y2={230} />
        <Grad id="pis-brass" x1={0} y1={-70} x2={0} y2={230} tone="text-heritage" from={1} />
        <Grad id="pis-fill" x1={0} y1={-70} x2={0} y2={230} tone="text-heritage" from={0.22} />
      </defs>
      <g {...hair("pis-ink")}>
        <path d="M-46 -80H46V50L40 78H-40L-46 50Z" fill="url(#pis-fill)" />
        <path d="M-46 -80Q0 -64 46 -80" />
        <circle cx="0" cy="18" r="13" />
        <path d="M-9 31L-13 150M9 31L13 150" />
        <circle cx="0" cy="178" r="30" fill="url(#pis-fill)" />
        <circle cx="0" cy="178" r="16" />
        <path d="M-46 -96H46M-46 -100V-92M46 -100V-92" />
      </g>
      <g {...hair("pis-brass")}>
        <path d="M-46 -64H46M-46 -58H46M-46 -46H46" />
        <circle cx="0" cy="18" r="6" />
      </g>
    </svg>
  );
}

function SparkPlug({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="-30 0 60 220" className={className} aria-hidden>
      <defs>
        <Grad id="plug-ink" x1={0} y1={0} x2={0} y2={210} from={1} to={0.1} />
        <Grad id="plug-brass" x1={0} y1={0} x2={0} y2={210} tone="text-heritage" from={1} to={0.1} />
        <Grad id="plug-fill" x1={0} y1={0} x2={0} y2={210} tone="text-heritage" from={0.22} to={0} />
      </defs>
      <g {...hair("plug-ink")}>
        <rect x="-8" y="0" width="16" height="8" rx="1.5" />
        <rect x="-5" y="8" width="10" height="14" />
        <path d="M-12 22H12V90H16V120H-16V90H-12Z" fill="url(#plug-fill)" />
        <path d="M-12 40H12M-12 52H12" />
        <path d="M-18 120H18V148H-18Z" />
        <path d="M-6 120V148M6 120V148" />
        <rect x="-11" y="148" width="22" height="40" fill="url(#plug-fill)" />
      </g>
      <g {...hair("plug-brass")}>
        <path d="M-11 160H11M-11 172H11" />
        <path d="M0 188V212" />
        <path d="M11 188V200Q11 207 3 207" />
      </g>
    </svg>
  );
}

function PartsBackdrop() {
  const base = "absolute text-ink opacity-50";
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      {/* Soft brass light */}
      <div className="absolute -left-40 top-[8%] size-[34rem] rounded-full bg-heritage/10 blur-3xl" />
      <div className="absolute -right-32 bottom-[4%] size-[30rem] rounded-full bg-heritage/10 blur-3xl" />

      <Gear className={`${base} -left-24 -top-24 size-72 md:-left-32 md:-top-32 md:size-[26rem]`} />
      <BrakeDisc className={`${base} -right-28 -top-20 size-72 md:-right-36 md:-top-32 md:size-[30rem]`} />
      <Piston
        className={`${base} bottom-20 -left-2 hidden w-24 -rotate-[12deg] sm:block md:bottom-14 md:left-2 md:w-36`}
      />
      <SparkPlug className={`${base} bottom-16 right-6 hidden h-60 rotate-[24deg] md:block`} />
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
    <section className="relative isolate overflow-hidden">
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

      <PartsBackdrop />

      <div className="shell flex flex-col pt-3 pb-10 md:pt-2 md:pb-12 lg:min-h-[calc(100svh-7.5rem)] lg:max-h-[920px] lg:pt-2 lg:pb-0">
        {/* Help strip */}
        <div
          className="hero-rise mb-3 flex flex-wrap items-center justify-center gap-x-5 gap-y-1 py-2.5 text-center text-[12.5px] leading-[18px] text-mute md:mb-0 md:py-1 md:text-[13.5px]"
          style={delay(0)}
        >
          <p className="font-semibold">Need help choosing a part?</p>
          <div className="flex items-center gap-5">
            <a
              href="https://wa.me/919940043885"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-medium text-ink underline decoration-heritage decoration-1 underline-offset-4 transition-colors duration-300 hover:text-heritage"
            >
              <MessageCircle className="size-3.5 shrink-0 text-heritage md:size-4" strokeWidth={1.75} aria-hidden />
              WhatsApp us
            </a>
            <a
              href="tel:+919940043885"
              className="inline-flex items-center gap-1.5 font-medium text-ink underline decoration-heritage decoration-1 underline-offset-4 transition-colors duration-300 hover:text-heritage"
            >
              <Phone className="size-3.5 shrink-0 text-heritage md:size-4" strokeWidth={1.75} aria-hidden />
              99400 43885
            </a>
          </div>
        </div>

        <div className="grid gap-10 lg:flex-1 lg:grid-cols-[1.08fr_0.92fr] lg:items-stretch lg:gap-16 lg:py-6 xl:gap-24">
          {/* Text + finder */}
          <div className="relative isolate flex min-w-0 flex-col justify-center">
            {/* Calms the illustration behind the copy so type stays crisp */}
            <div className="absolute -inset-x-8 -inset-y-6 -z-10 rounded-[3rem] bg-canvas/75 blur-2xl" aria-hidden />

            <span
              className="hero-line mb-7 block h-px w-16 bg-heritage"
              style={delay(100)}
              aria-hidden
            />
            <div className="pb-2 pl-1">
              <p
                className="hero-rise text-[17px] font-semibold tracking-[0.02em] text-ink"
                style={delay(150)}
              >
                GSTIN : 33CHKPN9696J1ZG
              </p>
            </div>
            <h1
              className="hero-rise text-ink text-balance font-[family-name:var(--font-heading)] !font-[500] !tracking-[-0.025em] !text-[40px] !leading-[1.04] md:!text-[58px] lg:!text-[clamp(2.5rem,min(3.9vw,6.8vh),3.9rem)]"
              style={delay(200)}
            >
              Genuine Royal Enfield OEM Spare Parts{" "}
              <em className="font-normal italic text-heritage">Online in India</em>
            </h1>

            <p
              className="hero-rise mt-6 max-w-[46ch] text-[16px] leading-[1.7] text-ink/75 md:mt-7 md:text-[17px] lg:mt-[clamp(1.25rem,3vh,1.75rem)] lg:text-[16.5px]"
              style={delay(350)}
            >
              Every OEM replacement part for the Classic 350, Bullet, Meteor, Himalayan,
              Interceptor and Thunderbird, checked against the factory exploded diagram for
              exact fitment. Order today and get fast delivery anywhere in India.
            </p>

            <form
              onSubmit={handleSubmit}
              aria-label="Find parts for your bike"
              className="hero-rise mt-9 lg:mt-[clamp(1.75rem,4.5vh,2.75rem)]"
              style={delay(500)}
            >
              <div className="overflow-hidden rounded-panel border border-line border-t-2  shadow-[0_1px_0_rgba(255,255,255,0.4)_inset,0_2px_4px_-2px_rgba(0,0,0,0.12),0_36px_70px_-34px_rgba(0,0,0,0.38)] transition-shadow duration-500 focus-within:shadow-[0_1px_0_rgba(255,255,255,0.4)_inset,0_2px_4px_-2px_rgba(0,0,0,0.12),0_44px_80px_-32px_rgba(0,0,0,0.46)]">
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

          {/* Product medallion */}
          <div className="relative h-[400px] sm:h-[440px] md:h-[500px] lg:h-auto lg:min-h-[460px]">
            {/* Gauge rings with a brass sweep */}
            <svg
              viewBox="0 0 100 100"
              className="absolute left-1/2 top-[43%] aspect-square h-[88%] -translate-x-1/2 -translate-y-1/2 text-heritage"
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
            <div className="absolute left-1/2 top-[43%] aspect-square h-[70%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-gradient-to-b from-canvas to-well shadow-[inset_0_2px_28px_rgba(255,255,255,0.7),0_60px_90px_-40px_rgba(0,0,0,0.5)]">
              <div className="hero-settle absolute inset-[11%] drop-shadow-[0_26px_24px_rgba(0,0,0,0.3)]">
                <Photo
                  src="/images/clutch-rotor.webp"
                  alt="Royal Enfield clutch plates and floating brake disc"
                  fit="contain"
                  className="h-full w-full bg-transparent"
                />
              </div>
            </div>

            <p className="font-[family-name:var(--font-heading)] absolute left-1 top-2 text-[14px] italic text-mute md:left-3">
              OEM. <span className="not-italic text-ink">570443/D</span>
            </p>

            {/* Floating plaque */}
            <div className="absolute inset-x-0 bottom-0 mx-auto flex max-w-[470px] items-end justify-between gap-5 rounded-[28px] bg-canvas/85 px-6 py-4 shadow-[0_1px_0_rgba(255,255,255,0.7)_inset,0_34px_60px_-30px_rgba(0,0,0,0.55)] backdrop-blur-xl">
              <div className="min-w-0">
                <p className="font-[family-name:var(--font-heading)] truncate text-[18px] leading-6 text-ink">
                  Complete Clutch Assembly
                </p>
                <p className="mt-0.5 truncate text-[12px] text-mute">
                  Friction &amp; steel plates. Fits Classic 350, Bullet 350
                </p>
              </div>
              <p className="shrink-0 text-right">
                <span className="block font-sans text-[11.5px] font-bold text-mute line-through">₹3,950</span>
                <span className="block font-sans text-[22px] font-bold leading-6 text-ink">₹3,800</span>
                <span className="block text-[11.5px] text-stock">
                  You save <span className="font-sans font-bold">₹150</span>
                </span>
              </p>
            </div>
          </div>
        </div>

        {/* Trust + PIN strip */}
        <div className="mt-8 grid border-t border-line lg:mt-0 lg:grid-cols-2">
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
      </div>
    </section>
  );
}