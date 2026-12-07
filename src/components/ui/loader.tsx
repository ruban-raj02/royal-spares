"use client";

import { useEffect, useId, useState } from "react";
import Image from "next/image";

/**
 * Vintage speedometer loader.
 *
 * - Pure SVG + CSS transitions (no GIF / Lottie, no animation library).
 * - Tied to the real page load: the needle cruises while the page loads, then
 *   sweeps to the stop once `window.load` fires.
 * - Never adds more than a short, fixed amount of time: min ~0.7s so the sweep
 *   reads, hard cap ~1.8s even if the page is still loading.
 * - Shown once per browser session (sessionStorage). Repeat visitors never see
 *   it: a tiny inline script hides the server-rendered overlay before first paint.
 * - Respects prefers-reduced-motion (no sweep, just a quick fade).
 *
 * Usage (app/layout.tsx): render <Loader /> as the first child of <body>.
 */

type Stage = "idle" | "cruise" | "finish" | "exit" | "done";

export interface LoaderProps {
  /** sessionStorage key used to remember that the loader has already played. */
  storageKey?: string;
  /** Shortest time the loader stays up, so the sweep is readable (ms). */
  minMs?: number;
  /** Hard cap: the loader finishes by this point even if the page is still loading (ms). */
  maxMs?: number;
  className?: string;
}

const FADE_MS = 250; // overlay fade-out

/* ---------- dial geometry ---------- */

const CX = 120;
const CY = 120;
const START = -135; // degrees from 12 o'clock, clockwise
const SWEEP = 270;

const angleFor = (value: number) => START + (value / 100) * SWEEP;

const point = (value: number, r: number) => {
  const a = (angleFor(value) * Math.PI) / 180;
  return [CX + r * Math.sin(a), CY - r * Math.cos(a)] as const;
};

const tick = (value: number, rOuter: number, rInner: number) => {
  const [x1, y1] = point(value, rOuter);
  const [x2, y2] = point(value, rInner);
  return `M${x1.toFixed(2)} ${y1.toFixed(2)}L${x2.toFixed(2)} ${y2.toFixed(2)}`;
};

// Scale 0–100: long ticks every 20, mid every 10, short every 2.
const MINOR: string[] = [];
const MID: string[] = [];
const MAJOR: string[] = [];
for (let v = 0; v <= 100; v += 2) {
  if (v % 20 === 0) MAJOR.push(tick(v, 98, 83));
  else if (v % 10 === 0) MID.push(tick(v, 98, 88));
  else MINOR.push(tick(v, 98, 93));
}
const NUMERALS = [0, 20, 40, 60, 80, 100].map((v) => {
  const [x, y] = point(v, 68);
  return { v, x: +x.toFixed(2), y: +y.toFixed(2) };
});

/* ---------- needle positions ---------- */

const NEEDLE_DEG: Record<Stage, number> = {
  idle: angleFor(0),
  cruise: angleFor(82), // waits near 82% until the page is actually ready
  finish: angleFor(100),
  exit: angleFor(100),
  done: angleFor(100),
};

/* ---------- colours (from globals.css tokens, with fallbacks) ---------- */

const C = {
  heritage: "var(--color-heritage, #245642)",
  ink: "var(--color-ink, #1d1d1f)",
  face: "var(--color-offset, #fbfbfd)",
  line: "var(--color-line, #e8e8ed)",
  danger: "var(--color-danger, #d70015)",
};

function SpeedometerDial({
  className = "w-56 sm:w-60",
  needleDeg,
  transition,
  tremble = false,
  sweep = false,
}: {
  className?: string;
  needleDeg?: number;
  transition?: string;
  tremble?: boolean;
  sweep?: boolean;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const shadeId = `sl-shade-${uid}`;
  const clipId = `sl-face-clip-${uid}`;

  return (
    <svg viewBox="0 0 240 240" className={className} aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id={shadeId} cx="50%" cy="46%" r="55%">
          <stop offset="0" stopColor="#fff" stopOpacity="0.08" />
          <stop offset="0.6" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.32" />
        </radialGradient>
        <clipPath id={clipId}>
          <circle cx={CX} cy={CY} r="108" />
        </clipPath>
      </defs>

      {/* bezel */}
      <circle cx={CX} cy={CY} r="118" fill={C.ink} />
      <circle cx={CX} cy={CY} r="113" fill="none" stroke={C.line} strokeWidth="1.5" opacity="0.85" />

      {/* dial face: heritage green with a darkened rim */}
      <circle cx={CX} cy={CY} r="108" fill={C.heritage} />
      <circle cx={CX} cy={CY} r="108" fill={`url(#${shadeId})`} />

      {/* scale */}
      <g fill="none" stroke={C.face} strokeLinecap="butt">
        <path d={MINOR.join("")} strokeWidth="1" opacity="0.75" />
        <path d={MID.join("")} strokeWidth="1.6" />
        <path d={MAJOR.join("")} strokeWidth="2.4" />
      </g>
      <g
        fill={C.face}
        textAnchor="middle"
        dominantBaseline="central"
        style={{ fontFamily: "var(--font-heading, Georgia, serif)", fontWeight: 600, fontSize: 14 }}
      >
        {NUMERALS.map((n) => (
          <text key={n.v} x={n.x} y={n.y}>
            {n.v}
          </text>
        ))}
      </g>
      <text
        x={CX}
        y="168"
        textAnchor="middle"
        fill={C.face}
        opacity="0.75"
        style={{ fontFamily: "var(--font-heading, Georgia, serif)", fontStyle: "italic", fontSize: 10 }}
      >
        mph
      </text>

      {/* needle */}
      <g transform={`translate(${CX} ${CY})`}>
        <g
          className={sweep ? "sl-sweep" : "sl-needle"}
          style={
            sweep
              ? undefined
              : {
                  transform: `rotate(${needleDeg ?? angleFor(50)}deg)`,
                  transition,
                }
          }
        >
          <g className={tremble ? "sl-tremble" : undefined}>
            <path
              d="M-2.8 16 L-1.3 -80 L0 -88 L1.3 -80 L2.8 16 Z"
              transform="translate(2 3)"
              fill="#000"
              opacity="0.28"
            />
            <path d="M-2.8 16 L-1.3 -80 L0 -88 L1.3 -80 L2.8 16 Z" fill={C.danger} />
          </g>
        </g>
      </g>

      {/* hub */}
      <circle cx={CX} cy={CY} r="9" fill={C.ink} stroke={C.line} strokeWidth="1.2" />
      <circle cx={CX} cy={CY} r="2.6" fill={C.line} />

      {/* glass glare */}
      <g clipPath={`url(#${clipId})`}>
        <ellipse cx="92" cy="56" rx="64" ry="30" transform="rotate(-22 92 56)" fill="#fff" opacity="0.05" />
      </g>
    </svg>
  );
}

const SIZE_CLASSES = {
  xs: "size-4",
  sm: "size-6",
  md: "size-12",
  lg: "size-16",
} as const;

export function SpeedometerLoader({
  size = "md",
  className = "",
  label,
}: {
  size?: keyof typeof SIZE_CLASSES;
  className?: string;
  label?: string;
}) {
  if (size === "md" || size === "lg") {
    return (
      <span
        role="status"
        aria-label={label || "Loading"}
        className={`inline-flex flex-col items-center justify-center ${className}`}
      >
        <Image
          src="/images/logo.webp"
          alt="RoyalSpares.in – Genuine Royal Enfield spare parts"
          width={453}
          height={229}
          className={`rs-logo-ride w-auto object-contain dark:invert ${
            size === "lg" ? "h-14 sm:h-16" : "h-10 sm:h-11"
          }`}
        />
        <span className="mt-3 h-0.5 w-24 overflow-hidden rounded-full bg-line">
          <span className="rs-speed-bar block h-full w-1/2 rounded-full bg-heritage" />
        </span>
        {/* {label ? <span className="mt-2 text-[13px] text-mute">{label}</span> : null} */}
      </span>
    );
  }

  return (
    <span
      role="status"
      aria-label={label || "Loading"}
      className={`inline-flex flex-col items-center justify-center ${className}`}
    >
      <SpeedometerDial className={SIZE_CLASSES[size]} sweep tremble />
      {label ? <span className="mt-2 text-[13px] text-mute">{label}</span> : null}
    </span>
  );
}

export function Loader({
  storageKey = "site-loader-seen",
  minMs = 900,
  maxMs = 1350,
  className = "",
}: LoaderProps) {
  const [stage, setStage] = useState<Stage>("idle");

  useEffect(() => {
    let seen = false;
    try {
      seen = sessionStorage.getItem(storageKey) === "1";
    } catch {
      // Storage unavailable: we can't remember the visit, so don't block every load.
      seen = true;
    }
    if (seen) {
      setStage("done");
      return;
    }

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const root = document.documentElement;
    const prevOverflow = root.style.overflow;
    root.style.overflow = "hidden";

    const elapsedSinceNav = performance.now();
    const timers: number[] = [];
    const later = (fn: () => void, ms: number) => {
      timers.push(window.setTimeout(fn, ms));
    };

    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      setStage("exit");
      root.style.overflow = prevOverflow;
      later(() => {
        try {
          sessionStorage.setItem(storageKey, "1");
        } catch {
          /* ignore */
        }
        setStage("done");
      }, FADE_MS);
    };

    const onReady = () => {
      const floor = reduce ? 0 : minMs;
      later(finish, Math.max(0, floor - elapsedSinceNav));
    };

    later(finish, Math.max(0, maxMs - elapsedSinceNav)); // hard cap from navigation start
    if (document.readyState !== "loading") onReady();
    else window.addEventListener("DOMContentLoaded", onReady, { once: true });

    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      window.removeEventListener("DOMContentLoaded", onReady);
      root.style.overflow = prevOverflow;
    };
  }, [storageKey, minMs, maxMs]);

  return (
    <>
      {stage !== "done" ? (
        <div
          id="site-loader"
          role="status"
          aria-live="polite"
          aria-label="Loading"
          suppressHydrationWarning
          className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-offset ${className}`}
          style={{
            opacity: stage === "exit" ? 0 : 1,
            transition: `opacity ${FADE_MS}ms ease-out`,
            pointerEvents: stage === "exit" ? "none" : "auto",
          }}
        >
          <Image
            src="/images/logo.webp"
            alt="RoyalSpares.in – Genuine Royal Enfield spare parts"
            width={453}
            height={229}
            priority
            className="rs-logo-ride h-16 w-auto object-contain sm:h-20 dark:invert"
          />

          <div className="mt-4 h-0.5 w-32 overflow-hidden rounded-full bg-line">
            <div className="rs-speed-bar h-full w-1/2 rounded-full bg-heritage" />
          </div>

          <p className="mt-3 text-[13px] font-medium tracking-tight text-mute">RoyalSpares.in</p>
        </div>
      ) : null}

      {/* Runs during HTML parse: hides overlay for repeat visitors and guarantees first-visit auto-dismiss even before JS hydrates. */}
      <script
        dangerouslySetInnerHTML={{
          __html: `try{var k=${JSON.stringify(storageKey)};var e=document.getElementById("site-loader");if(e){if(sessionStorage.getItem(k)==="1"){e.style.display="none";}else{setTimeout(function(){var el=document.getElementById("site-loader");if(el){el.style.opacity="0";el.style.pointerEvents="none";setTimeout(function(){if(el)el.style.display="none";try{sessionStorage.setItem(k,"1");}catch(_){}},250);}},1500);}}}catch(_){}`,
        }}
      />
    </>
  );
}

export default Loader;