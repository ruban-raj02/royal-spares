"use client";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  MapPin,
  MessageCircle,
  Phone,
  Truck,
} from "lucide-react";
import {
  PinDeliveryInfo,
  checkDeliveryPincode,
  getSavedDeliveryPin,
} from "@/lib/pincode-client";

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
          className="object-cover object-[60%_50%]"
        />
      </div>

      {/* Desktop banner (hidden below lg) */}
      <div className="absolute inset-0 hidden lg:left-auto lg:right-0 lg:block lg:w-[120%]">
        <Image
          src="/images/hero-1.png"
          alt=""
          fill
          sizes="140vw"
          className="object-cover lg:object-[50%_50%]"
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

  return (
    <section ref={sectionRef} className="relative isolate overflow-hidden bg-canvas">
      <style>{`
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
          .hero-rise, .hero-line { animation: none; }
        }
      `}</style>

      {/* ============ Banner zone ============ */}
      <div className="relative isolate">
        <HeroBackdrop />

        <div className="shell flex flex-col pt-1 pb-2 md:pt-2 md:pb-10 lg:min-h-[calc(100svh-12rem)] lg:max-h-[820px] lg:pb-4 lg:pt-2">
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
                className="inline-flex items-center gap-2 px-0.5 py-1.5 font-medium leading-none text-ink underline decoration-heritage/70 decoration-1 underline-offset-4 transition-colors duration-300 hover:text-heritage md:py-0"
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
              <div className="absolute -inset-x-8 -inset-y-6 -z-10 rounded-[3rem] bg-canvas/70 blur-2xl " aria-hidden />

              {/* Luxury split rule: heritage forest into heritage */}
              <span
                className="hero-line mb-3 flex h-px w-14 overflow-hidden md:mb-6 md:w-20"
                style={delay(100)}
                aria-hidden
              >
                <span className="h-full w-3/4 bg-heritage" />
                <span className="h-full w-1/4 bg-heritage" />
              </span>

              {/* Value proposition eyebrow: plain spacing between items, no dots */}
              <p
                className="hero-rise mb-2 flex flex-wrap gap-x-6 gap-y-0.5 text-[12px] font-semibold tracking-[0.01em] text-ink md:mb-5 md:gap-x-8 md:text-[14px]"
                style={delay(150)}
              >
                <span>100% Genuine RE OEM Parts</span>
                <span className="text-heritage-deep">Pan-India Shipping</span>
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
                  className="btn-primary  !h-12 w-auto min-w-[170px] justify-center !px-6 !text-[13.5px] sm:min-w-[200px] md:!h-11 md:!text-[14px]"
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

            {/* Mobile/tablet spacer so the banner artwork stays visible below the text.
                Reduced on mobile to remove the large empty gap after the PIN code check. */}
            <div className="h-[40px] sm:h-[80px] md:h-[200px] lg:hidden" aria-hidden />
          </div>
        </div>
      </div>
    </section>
  );
}