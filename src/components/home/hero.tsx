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
    <section className="shell pt-4 pb-6 md:pt-7 md:pb-8 lg:pt-8 lg:pb-10">
      <div className="grid items-center gap-6 md:grid-cols-[1.2fr_0.8fr] md:gap-7 lg:grid-cols-[1.25fr_0.75fr] lg:gap-12">
        <div className="min-w-0">
          <h1 className="h-display text-ink text-balance">
            Genuine Royal Enfield OEM Parts – Every Part, Delivered Anywhere in India in 24 Hours
          </h1>
          <p className="mt-2.5 max-w-[58ch] text-[13.5px] leading-[21px] text-mute md:mt-3 md:text-[14px] md:leading-[21px] lg:mt-3.5 lg:text-[15px] lg:leading-[24px]">
            Looking for genuine Royal Enfield spare parts online in India? We stock every OEM replacement part for Classic 350, Bullet, Meteor, Himalayan, Interceptor, and Thunderbird models—verified against exploded diagrams for exact fitment. Order today and get delivery anywhere in India within 24 hours. 100% genuine Royal Enfield parts, no fakes, no delays.
          </p>

          <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-5 lg:mt-6">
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

          {/* Tablet & Desktop trust strip */}
          <ul className="mt-6 hidden grid-cols-3 gap-3 border-t border-line/60 pt-4 md:grid lg:mt-7 lg:gap-4 lg:pt-5">
            {trust.map(({ icon: I, t, s }) => (
              <li key={t} className="flex items-start gap-2">
                <I className="mt-0.5 size-4 shrink-0 text-heritage" aria-hidden />
                <div className="min-w-0">
                  <p className="text-[12.5px] font-medium lg:text-[13px]">{t}</p>
                  <p className="text-[11px] text-mute lg:text-[12px]">{s}</p>
                </div>
              </li>
            ))}
          </ul>

          {/* Mobile trust strip */}
          <ul className="mt-5 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-line/70 pt-3.5 text-[11.5px] font-medium text-ink md:hidden">
            {trust.map(({ icon: I, t }) => (
              <li key={t} className="flex items-center gap-1.5">
                <I className="size-3.5 shrink-0 text-heritage" aria-hidden />
                <span>{t}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Product showcase — tablet & desktop */}
        <div className="hidden rounded-panel border border-line bg-well p-3.5 md:block lg:p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="part-ref inline-block bg-canvas border border-line/60">
              Part #570547/C
            </span>
          </div>
          <Photo
            src="/images/clutch-rotor.webp"
            alt="Clutch plates and floating brake disc"
            fit="contain"
            className="mt-2 h-[185px] w-full rounded-card bg-transparent lg:h-[225px] xl:h-[240px]"
          />
          <div className="mt-2.5 flex items-center justify-between gap-3 rounded-card border border-line bg-canvas px-3.5 py-2.5 lg:px-4">
            <div className="min-w-0">
              <p className="truncate text-[13px] font-medium text-ink">
                Heavy Duty Clutch &amp; Rotor
              </p>
              <p className="truncate text-[11px] text-mute">Fits 349cc J-Platform</p>
            </div>
            <p className="shrink-0 text-right">
              <span className="block text-[11px] text-mute line-through">₹3,200</span>
              <span className="text-[14px] font-semibold text-ink lg:text-[15px]">₹2,850</span>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
