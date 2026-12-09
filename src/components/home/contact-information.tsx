import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight, Mail, MapPin, MessageCircle, Phone } from "lucide-react";

/* ------------------------------------------------------------------ */
/* Business details. `hours` is hidden until you fill it in.           */
/* ------------------------------------------------------------------ */

const BUSINESS = {
  name: "Royal Spares",
  structure: "Sole Proprietorship",
  gstin: "33CHKPN9696J1ZG",
  email: "support.royalspares@gmail.com",
  phone: "+919940043885",
  phoneLabel: "+91 99400 43885",
  whatsapp: "919940043885",
  site: "https://royal-spares-eight.vercel.app/",
  hours: "",
  addressLines: ["Sasi Nagar, Vasantha Valagam, Vivekanandhar street west, Near Aara Motors, Madurai - 625016, Tamil Nadu"],
};

const waLink = (text: string) =>
  `https://wa.me/${BUSINESS.whatsapp}?text=${encodeURIComponent(text)}`;

const mapsLink = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
  "Sasi Nagar, Vasantha Valagam, Vivekanandhar street west, Near Aara Motors, Madurai - 625016, Tamil Nadu"
)}`;

const link =
  "text-ink underline decoration-heritage decoration-1 underline-offset-4 transition-colors hover:text-heritage";

/* ------------------------------------------------------------------ */
/* Pieces                                                              */
/* ------------------------------------------------------------------ */

function Channel({
  icon,
  title,
  detail,
  note,
  href,
  external,
}: {
  icon: ReactNode;
  title: string;
  detail: string;
  note: string;
  href: string;
  external?: boolean;
}) {
  return (
    <a
      href={href}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className="group flex items-start gap-4 border-t border-line px-5 py-5 transition-colors first:border-t-0 hover:bg-well/50 md:px-6"
    >
      <span className="mt-0.5 shrink-0 text-heritage">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[12.5px] text-mute">{title}</span>
        <span className="mt-0.5 block break-words font-[family-name:var(--font-heading)] text-[19px] leading-tight text-ink transition-colors group-hover:text-heritage md:text-[21px]">
          {detail}
        </span>
        <span className="mt-1 block text-[12.5px] leading-snug text-mute">{note}</span>
      </span>
      <ArrowUpRight
        className="mt-1 size-4 shrink-0 text-mute transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-heritage"
        strokeWidth={1.5}
        aria-hidden
      />
    </a>
  );
}

function Checklist({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <h3 className="font-[family-name:var(--font-heading)] text-[18px] text-ink">{title}</h3>
      <ul className="mt-3 space-y-2.5">
        {items.map((i) => (
          <li key={i} className="flex gap-3 text-[14px] leading-[1.6] text-ink/75">
            <span className="mt-[10px] h-px w-3 shrink-0 bg-heritage" aria-hidden />
            {i}
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export function ContactInformationContent() {
  return (
    <div className="min-h-screen bg-offset pb-20 text-ink">
      <div className="shell pt-6 md:pt-10">
        {/* Header */}
        <header className="border-b border-line pb-8">
          <span className="mb-6 block h-px w-16 bg-heritage" aria-hidden />
          <h1 className="font-[family-name:var(--font-heading)] text-[34px] leading-[1.08] tracking-[-0.025em] md:text-[48px]">
            Contact <em className="font-normal italic text-heritage">Information</em>
          </h1>
          <p className="mt-4 max-w-[56ch] text-[15.5px] leading-[1.7] text-ink/75">
            Questions about a part, an order, delivery, a return or a payment? Reach us on WhatsApp,
            phone or email. For fitment questions, WhatsApp is quickest because you can send a photo
            of your existing part.
          </p>
        </header>

        <div className="mt-8 grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-10">
          {/* Channels */}
          <section
            aria-label="Ways to reach us"
            className="overflow-hidden rounded-card border  bg-canvas lg:col-span-7"
          >
            <Channel
              icon={<MessageCircle className="size-5" strokeWidth={1.5} aria-hidden />}
              title="WhatsApp"
              detail={BUSINESS.phoneLabel}
              note="Best for part checks, photos and order questions"
              href={waLink("Hi, I need some help.")}
              external
            />
            <Channel
              icon={<Phone className="size-5" strokeWidth={1.5} aria-hidden />}
              title="Phone"
              detail={BUSINESS.phoneLabel}
              note={BUSINESS.hours || "Call us for urgent order or delivery questions"}
              href={`tel:${BUSINESS.phone}`}
            />
            <Channel
              icon={<Mail className="size-5" strokeWidth={1.5} aria-hidden />}
              title="Email"
              detail={BUSINESS.email}
              note="Support, privacy requests and written enquiries"
              href={`mailto:${BUSINESS.email}`}
            />
            <Channel
              icon={<MapPin className="size-5" strokeWidth={1.5} aria-hidden />}
              title="Business address"
              detail="Madurai, Tamil Nadu"
              note="Open in Google Maps"
              href={mapsLink}
              external
            />
          </section>

          {/* Business details */}
          <aside
            aria-labelledby="business-title"
            className="rounded-card border border-line bg-canvas p-5 md:p-6 lg:col-span-5"
          >
            <h2
              id="business-title"
              className="border-b border-line pb-3 font-[family-name:var(--font-heading)] text-[20px] text-ink"
            >
              Business details
            </h2>
            <dl className="divide-y divide-line text-[14px]">
              <div className="py-3">
                <dt className="text-[12px] text-mute">Trading name</dt>
                <dd className="mt-0.5 text-ink">
                  {BUSINESS.name} ({BUSINESS.structure})
                </dd>
              </div>
              <div className="py-3">
                <dt className="text-[12px] text-mute">GSTIN</dt>
                <dd className="mt-0.5 font-medium tracking-[0.04em] text-ink">{BUSINESS.gstin}</dd>
              </div>
              <div className="py-3">
                <dt className="text-[12px] text-mute">Address</dt>
                <dd className="mt-0.5 leading-snug text-ink">
                  {BUSINESS.addressLines.map((l) => (
                    <span key={l} className="block">
                      {l}
                    </span>
                  ))}
                </dd>
              </div>
              {BUSINESS.hours && (
                <div className="py-3">
                  <dt className="text-[12px] text-mute">Support hours</dt>
                  <dd className="mt-0.5 text-ink">{BUSINESS.hours}</dd>
                </div>
              )}
              <div className="py-3">
                <dt className="text-[12px] text-mute">Website</dt>
                <dd className="mt-0.5 break-all">
                  <a href={BUSINESS.site} className={link}>
                    {BUSINESS.site}
                  </a>
                </dd>
              </div>
            </dl>
          </aside>
        </div>

        {/* What to send */}
        <section
          aria-labelledby="send-title"
          className="mt-6 rounded-card border border-line bg-canvas p-5 md:p-8"
        >
          <h2
            id="send-title"
            className="font-[family-name:var(--font-heading)] text-[22px] text-ink md:text-[26px]"
          >
            Help us help you faster
          </h2>
          <div className="mt-6 grid gap-8 md:grid-cols-2 md:gap-12">
            <Checklist
              title="Checking a part"
              items={[
                "Motorcycle model, year and variant",
                "Name of the part you need",
                "Existing OEM part number, if you have it",
                "A clear photo of the existing part",
              ]}
            />
            <Checklist
              title="About an order"
              items={[
                "Your order number",
                "The name, email or phone used at checkout",
                "Photos or a short video for damaged or wrong items",
                "Tracking details for a delayed parcel",
              ]}
            />
          </div>
          <p className="mt-8 border-t border-line pt-4 text-[12.5px] leading-relaxed text-mute">
            Never share your password, OTP, UPI PIN, card PIN or full card details with anyone,
            including us.
          </p>
        </section>

        {/* Footer links */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-x-8 gap-y-3 px-1 text-[13px]">
          <p className="max-w-[60ch] text-[12.5px] leading-relaxed text-mute">
            Royal Spares is an independent retailer and is not affiliated with or endorsed by Royal
            Enfield. Royal Enfield is a trademark of its respective owner.
          </p>
          <div className="flex items-center gap-5">
            <Link href="/help" className={link}>
              Help centre
            </Link>
            <Link href="/privacy-policy" className={link}>
              Privacy policy
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}