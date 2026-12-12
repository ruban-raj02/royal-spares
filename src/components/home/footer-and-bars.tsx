"use client";
import Link from "next/link";
import Image from "next/image";
import { footerCols } from "@/lib/data";

/* Footer background: public/images/footer-banner.png */
function FooterBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <Image
        src="/images/footer-banner-v3.webp"
        alt=""
        fill
        sizes="100vw"
        className="object-cover object-[70%_center] lg:object-center"
      />
      {/* Keeps links and small text readable over the artwork. Lower the opacity to show more of the image. */}
      <div className="absolute inset-0 bg-gradient-to-b from-canvas/90 via-canvas/25 to-canvas/30" />
    </div>
  );
}

export function Footer() {
  return (
    <footer className="relative isolate overflow-hidden border-t border-line bg-canvas pb-24 lg:pb-0">
      <FooterBackdrop />
      <div className="shell py-10 lg:py-14">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Brand block (left column) */}
          <div className="lg:col-span-3">
            <Link href="/" className="inline-flex items-center">
              <Image
                src="/images/royal-spares-logo-2.png"
                alt="RoyalSpares.in – Genuine Royal Enfield spare parts"
                width={1322}
                height={518}
                className="h-24 w-auto object-contain dark:invert dark:hue-rotate-180 lg:h-[82px]"
              />
            </Link>
            <p className="mt-3 max-w-xs text-[13px] leading-relaxed text-mute">
              Independent distributor of genuine Royal Enfield spare parts. Direct dispatch all over India. Express fast delivery.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 lg:col-span-9 lg:grid-cols-6">
          {footerCols.map((c, i) => (
            <nav
              key={c.title}
              aria-label={c.title}
              className={`${i >= 3 ? "hidden lg:block" : i === 0 ? "hidden lg:block" : ""} mt-8 lg:mt-0`}
            >
              <h3 className="text-[13px] font-semibold text-ink">{c.title}</h3>
              <ul className="mt-3 space-y-2">
                {c.links.map((l) => (
                  <li key={l.label}>
                    <Link href={l.href} className="text-[13px] text-mute hover:text-ink">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
          {/* mobile-only compact columns */}
          <nav className="mt-8 lg:hidden" aria-label="Support and Legal">
            <h3 className="text-[13px] font-semibold text-ink">Support &amp; Legal</h3>
            <ul className="mt-3 space-y-2 text-[13px] text-mute">
              <li>
                <Link href="/help" className="hover:text-ink">
                  Help Centre
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-ink">
                  Contact Us
                </Link>
              </li>
              <li>
                <Link href="/privacy-policy" className="hover:text-ink">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-ink">
                  Terms &amp; Conditions
                </Link>
              </li>
              <li>
                <Link href="/account" className="hover:text-ink">
                  Track My Order
                </Link>
              </li>
            </ul>
          </nav>
          <nav className="mt-8 lg:hidden">
            <h3 className="text-[13px] font-semibold text-ink">Regional depots</h3>
            <ul className="mt-3 space-y-2 text-[13px] text-mute">
              <li>Chennai</li>
              <li>Bengaluru</li>
              <li>Delhi</li>
              <li>Mumbai</li>
            </ul>
          </nav>
          </div>
        </div>
        <div className="mt-10 flex flex-col gap-2 border-t border-line pt-5 text-[12px] text-mute md:flex-row md:justify-between">
          <p>© 2026 RoyalSpares.in. Genuine Royal Enfield replacement parts. All model names and marks belong to Eicher Motors Ltd.</p>
          <p className="flex items-center gap-2">
            {/* <span className="size-1.5 rounded-full bg-stock" /> */}
            Dispatch: Active · Secure checkout
          </p>
        </div>
      </div>
    </footer>
  );
}

/** Mobile only bottom bar: disabled in favor of Apple-style mobile hamburger menu */
export function BottomNav() {
  return null;
}