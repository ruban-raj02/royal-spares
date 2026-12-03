import Link from "next/link";
import { ArrowRight, ChevronRight, ShieldCheck, Package, Truck } from "lucide-react";
import { Photo } from "./photo";

const trust = [
  { icon: ShieldCheck, t: "100% Genuine", s: "RE hologram intact" },
  { icon: Package, t: "Factory Sourced", s: "Direct OEM channels" },
  { icon: Truck, t: "Express Delivery", s: "Pan-India coverage" },
];

export function Hero() {
  return (
    <section className="shell pt-6 pb-8 md:pt-12 md:pb-12 lg:pt-10 lg:pb-20">
      <div className="grid items-center gap-8 md:gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-start lg:gap-20">
        {/* Text column */}
        <div className="min-w-0 lg:pt-4">
          <h1 className="h-display text-ink text-balance md:!text-[38px] md:!leading-[46px] lg:!text-[44px] lg:!leading-[52px] xl:!text-[52px] xl:!leading-[60px]">
            Genuine Royal Enfield OEM Parts –{" "}
            <span className="text-mute">
              Every Part, Delivered Anywhere in India in 24 Hours
            </span>
          </h1>

          <p className="mt-4 line-clamp-4 max-w-[62ch] text-[14.5px] leading-[23px] text-mute md:mt-5 md:line-clamp-none md:text-[15px] md:leading-[25px] lg:mt-7 lg:max-w-[54ch] lg:text-[15.5px] lg:leading-[27px]">
            Looking for genuine Royal Enfield spare parts online in India? We stock every OEM replacement part for Classic 350, Bullet, Meteor, Himalayan, Interceptor, and Thunderbird models—verified against exploded diagrams for exact fitment. Order today and get delivery anywhere in India within 24 hours. 100% genuine OEM Royal Enfield parts.
          </p>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-7 lg:mt-9">
            <Link href="#finder" className="btn-primary w-full sm:w-auto">
              Find my parts <ArrowRight className="size-4" />
            </Link>
            <Link
              href="/parts"
              className="link-action h-10 justify-center sm:h-auto sm:justify-start"
            >
              Browse all spare parts <ChevronRight className="size-3.5" />
            </Link>
          </div>
        </div>

        {/* Product showcase — all breakpoints */}
        <div className="relative pb-7">
          <div className="relative rounded-panel bg-well px-4 pb-16 pt-12 md:px-8 md:pb-20 md:pt-14 lg:px-10 lg:pb-24 lg:pt-16">
            <span className="part-ref absolute left-4 top-4 inline-block border border-line/60 bg-canvas md:left-6 md:top-6">
              Part #570547/C
            </span>
            <Photo
              src="/images/clutch-rotor.webp"
              alt="Clutch plates and floating brake disc"
              fit="contain"
              className="h-[190px] w-full bg-transparent sm:h-[240px] md:h-[280px] lg:h-[290px] xl:h-[320px]"
            />
          </div>

          {/* Floating price card overlapping the stage */}
          <div className="absolute inset-x-4 bottom-0 flex items-center justify-between gap-3 rounded-card border border-line bg-canvas px-4 py-3 shadow-[0_24px_48px_-24px_rgba(0,0,0,0.18)] sm:inset-x-8 md:inset-x-12 lg:inset-x-8 lg:px-5 lg:py-4">
            <div className="min-w-0">
              <p className="truncate text-[13.5px] font-medium text-ink lg:text-[14.5px]">
                Heavy Duty Clutch &amp; Rotor
              </p>
              <p className="truncate text-[11.5px] text-mute lg:text-[12px]">
                Fits 349cc J-Platform
              </p>
            </div>
            <p className="shrink-0 text-right">
              <span className="block text-[11px] text-mute line-through">₹3,200</span>
              <span className="text-[15px] font-semibold text-ink lg:text-[17px]">₹2,850</span>
            </p>
          </div>
        </div>
      </div>

      {/* Trust strip — single list, all breakpoints */}
      <ul className="mt-6 grid grid-cols-3 border-t border-line md:mt-10 lg:mt-16">
        {trust.map(({ icon: I, t, s }) => (
          <li
            key={t}
            className="flex flex-col items-center justify-center gap-1.5 border-l border-line/70 px-1 py-4 text-center first:border-l-0 md:flex-row md:gap-3 md:py-5 lg:py-6"
          >
            <I className="size-[18px] shrink-0 text-heritage" strokeWidth={1.5} aria-hidden />
            <div className="min-w-0 md:text-left">
              <p className="text-[11.5px] font-medium leading-[15px] text-ink sm:text-[12.5px] md:text-[13px]">
                {t}
              </p>
              <p className="hidden text-[11.5px] text-mute sm:block lg:text-[12px]">{s}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}