"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronDown, MessageCircle, Phone, Search, Mail, Clock, MapPin } from "lucide-react";

/* ------------------------------------------------------------------ */
/* Contact + policy config. Fill in the empty ones; blanks are hidden. */
/* ------------------------------------------------------------------ */

const CONTACT = {
  whatsapp: "919940043885",
  phone: "+919940043885",
  phoneLabel: "99400 43885",
  email: "",
  hours: "",
  address: "",
};

const POLICIES = [
  { label: "Shipping Policy", note: "Delivery areas, charges, dispatch and estimated timelines", href: "/shipping-policy" },
  { label: "Return & Refund Policy", note: "Eligibility, process, replacements and refunds", href: "/return-policy" },
  { label: "Cancellation Policy", note: "Cancellation conditions and process", href: "/cancellation-policy" },
  { label: "Payment Policy", note: "Accepted payment methods and payment issues", href: "/payment-policy" },
  { label: "Privacy Policy", note: "How customer information is handled", href: "/privacy-policy" },
  { label: "Terms & Conditions", note: "Terms for using the website", href: "/terms" },
  { label: "Contact Us", note: "Official customer support details", href: "/contact" },
];

const waLink = (text: string) =>
  `https://wa.me/${CONTACT.whatsapp}?text=${encodeURIComponent(text)}`;

/* ------------------------------------------------------------------ */
/* Content                                                             */
/* ------------------------------------------------------------------ */

type Faq = { q: string; a: string };
type Section = { id: string; title: string; note?: string; items: Faq[] };

const SECTIONS: Section[] = [
  {
    id: "orders",
    title: "Orders & purchases",
    items: [
      {
        q: "How do I place an order?",
        a: "Browse the store and select the product you need. Review its description, OEM reference number, compatibility information, price and availability. Add the item to your cart and follow the checkout instructions to submit your order.",
      },
      {
        q: "Can I modify or cancel my order?",
        a: "Contact customer support as soon as possible with your order number and the change you need. Whether an order can be modified or cancelled depends on its processing and dispatch status. Our team will confirm the available options under the applicable policy.",
      },
      {
        q: "How can I check my order status?",
        a: "Use the order status or tracking option provided by Royal Spares, if available. You can also contact customer support with your order number for assistance.",
      },
      {
        q: "I did not receive an order confirmation. What should I do?",
        a: "First, check your email's spam or promotions folder and review any order notifications available on the website. If you still cannot find confirmation, contact support with the name, email address or phone number used at checkout and the approximate order time. Do not share your full card details, UPI PIN or password.",
      },
      {
        q: "Can I place an order without creating an account?",
        a: "Check the options shown during checkout. If guest checkout is available, you can follow the instructions without creating an account. Otherwise, create an account to continue.",
      },
    ],
  },
  {
    id: "products",
    title: "Products & compatibility",
    items: [
      {
        q: "Are your spare parts genuine?",
        a: "Royal Spares aims to supply genuine spare parts as described on each product page. Check the product listing for available OEM reference numbers, brand details and product information. If you need additional authenticity or sourcing information, contact us before purchasing.",
      },
      {
        q: "How do I find the correct spare part for my motorcycle?",
        a: "Choose your motorcycle model and browse the relevant parts. Read the product's compatibility information and compare its OEM reference number with the number recommended for your motorcycle. If you are unsure, contact support with your motorcycle model, manufacturing year and the part you need.",
      },
      {
        q: "What is an OEM part number?",
        a: "An OEM (Original Equipment Manufacturer) part number is a reference used to identify a specific component. Comparing the part number can help you identify the correct item, but you should also confirm the motorcycle model, year and variant because compatibility can differ.",
      },
      {
        q: "How do I check whether a part fits my motorcycle?",
        a: "Review the compatibility information on the product page. Confirm your motorcycle's exact model, year and variant before ordering. If the information is unclear, ask our support team to help check the fitment before you buy.",
      },
      {
        q: "What if I am not sure which part I need?",
        a: "Contact us before placing your order. Share your motorcycle model, manufacturing year, the component you are looking for and, if possible, the existing part number or a clear photograph of the part. Our team can review the information and guide you on the available listing.",
      },
      {
        q: "Are product photographs actual photographs?",
        a: "Refer to the images and descriptions on the individual product page. If you need to confirm packaging, markings, dimensions or a specific product detail, contact support and ask for additional photographs before ordering.",
      },
    ],
  },
  {
    id: "shipping",
    title: "Shipping & delivery",
    items: [
      {
        q: "Where do you deliver?",
        a: "Delivery availability depends on the serviceable locations supported at checkout. Enter your PIN code on the product page or during checkout, where the PIN code checker is available, to check serviceability.",
      },
      {
        q: "How long will delivery take?",
        a: "The estimated delivery time can depend on your PIN code, product availability, dispatch schedule and courier service. Check the delivery estimate shown on the website or contact support before ordering if you need a more specific estimate.",
      },
      {
        q: "How can I track my shipment?",
        a: "After dispatch, use the tracking link or shipment details shared with your order, if available. If you have not received tracking information, contact support with your order number.",
      },
      {
        q: "How are shipping charges calculated?",
        a: "Shipping charges, if applicable, are displayed during checkout before you complete payment. The amount may depend on the delivery location, shipment and order conditions.",
      },
      {
        q: "What if my package is delayed?",
        a: "Check the latest tracking information first. If there is no update or the estimated delivery date has passed, contact support with your order number and tracking details so we can help investigate.",
      },
      {
        q: "What should I do if my package arrives damaged?",
        a: "Keep the product, packaging and shipping label. Take clear photographs of the outer package and the damaged item, and contact support promptly with your order number. Please do not discard the packaging until the issue has been reviewed.",
      },
    ],
  },
  {
    id: "returns",
    title: "Returns, refunds & replacements",
    note: "Please read the Return & Refund Policy for the full conditions, eligibility requirements and process. The answers below are general guidance and do not replace that policy.",
    items: [
      {
        q: "What is your return policy?",
        a: "Return eligibility depends on the product condition, reason for return and the conditions in the published Return & Refund Policy. Review that policy before ordering, particularly for electrical, installed, used or special-order parts.",
      },
      {
        q: "How do I request a return?",
        a: "Contact customer support with your order number, the reason for the request and clear photographs where relevant. Our team will explain the next steps and confirm whether the item is eligible under the return policy. Do not send an item back before receiving return instructions.",
      },
      {
        q: "Can I exchange an incorrect product?",
        a: "If you receive a product that does not match your order, contact support with your order number and photographs of the item, packaging and product label. The request will be reviewed under the applicable replacement and return policy.",
      },
      {
        q: "What if I receive a damaged or defective product?",
        a: "Contact support as soon as possible. Include your order number, a description of the issue and clear photographs or video showing the product and packaging. Our team will review the issue and explain the available resolution under the policy.",
      },
      {
        q: "How long do refunds take?",
        a: "Once a refund is approved, the time for the funds to appear can depend on the original payment method and the bank or payment provider. Support will share the applicable refund status and expected timeline.",
      },
      {
        q: "Can I return an opened or installed part?",
        a: "Eligibility can depend on the product type, its condition and the published return policy. Some parts may not be eligible once opened, installed, used or altered. Contact support before attempting a return.",
      },
    ],
  },
  {
    id: "payments",
    title: "Payments & security",
    items: [
      {
        q: "What payment methods are accepted?",
        a: "The payment methods available for your order are shown at checkout. Please review the available options before completing your purchase.",
      },
      {
        q: "Can I pay using UPI?",
        a: "If UPI is offered as a payment option at checkout, follow the payment provider's instructions to complete the transaction. Never share your UPI PIN or one-time password with anyone, including customer support.",
      },
      {
        q: "Is Cash on Delivery available?",
        a: "Cash on Delivery availability, if offered, depends on the order and delivery PIN code. Check the payment options displayed at checkout.",
      },
      {
        q: "What if my payment succeeds but my order is not confirmed?",
        a: "Do not immediately make a second payment. Check whether an order confirmation appears and review your payment app or bank transaction status. If the order is still missing, contact support with the transaction reference, payment time and amount. Never send your card PIN, UPI PIN, password or full card details.",
      },
      {
        q: "Will I receive an invoice?",
        a: "Invoice availability and details are shown with your order or shared through the order communication process. Contact support if you need help locating your invoice.",
      },
    ],
  },
  {
    id: "account",
    title: "Account & support",
    items: [
      {
        q: "How do I create an account?",
        a: "Use the account or sign-up option on the website and follow the instructions. Enter accurate contact details so you can receive order updates.",
      },
      {
        q: "How do I reset my password?",
        a: "Use the password reset option on the sign-in page, if available, and follow the instructions sent to your registered contact method.",
      },
      {
        q: "How do I update my delivery address?",
        a: "If your account allows address updates, edit the saved address there. If you have already placed an order, contact support immediately. Address changes may not be possible after dispatch.",
      },
      {
        q: "How can I report a website or order issue?",
        a: "Contact support and describe what happened. Include the page or product name, your order number if relevant, and a screenshot of the issue. Do not include passwords, OTPs or payment security details.",
      },
    ],
  },
];

const VERIFY_DETAILS = [
  "Motorcycle model",
  "Manufacturing year",
  "Exact variant, if known",
  "Name of the spare part you need",
  "Existing OEM part number, if available",
  "A clear photograph of your existing part, if available",
];

/* ------------------------------------------------------------------ */
/* Pieces                                                              */
/* ------------------------------------------------------------------ */

function Question({ item, open }: { item: Faq; open?: boolean }) {
  return (
    <details className="group border-t border-line first:border-t-0" open={open}>
      <summary className="flex cursor-pointer list-none items-start justify-between gap-4 py-4 text-[15px] font-medium leading-snug text-ink transition-colors hover:text-heritage [&::-webkit-details-marker]:hidden">
        <span>{item.q}</span>
        <ChevronDown
          className="mt-0.5 size-4 shrink-0 text-mute transition-transform duration-300 group-open:rotate-180"
          strokeWidth={1.5}
          aria-hidden
        />
      </summary>
      <p className="max-w-[66ch] pb-5 pr-8 text-[14px] leading-[1.7] text-ink/75">{item.a}</p>
    </details>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export function HelpPageContent() {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();

  const visible = useMemo(() => {
    if (!q) return SECTIONS;
    return SECTIONS.map((s) => ({
      ...s,
      items: s.items.filter((i) => `${i.q} ${i.a}`.toLowerCase().includes(q)),
    })).filter((s) => s.items.length > 0);
  }, [q]);

  const verifyLink = waLink(
    "Hi, I need help checking a part.\nMotorcycle model:\nYear:\nVariant:\nPart needed:\nOEM part number:"
  );

  return (
    <div className="min-h-screen bg-offset pb-20 text-ink">
      <div className="shell pt-6 md:pt-10">
        {/* Header */}
        <header className="border-b border-line pb-8">
          <span className="mb-6 block h-px w-16 bg-heritage" aria-hidden />
          <h1 className="font-[family-name:var(--font-heading)] text-[34px] leading-[1.08] tracking-[-0.025em] md:text-[48px]">
            Help <em className="font-normal italic text-heritage">Centre</em>
          </h1>
          <p className="mt-4 max-w-[56ch] text-[15.5px] leading-[1.7] text-ink/75">
            Answers about parts, fitment, orders, delivery, payments and returns. Not sure which
            part you need? Message us your bike model, year and the part, and we&rsquo;ll check
            the available product information with you before you order.
          </p>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative w-full sm:max-w-md">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-mute"
                strokeWidth={1.5}
                aria-hidden
              />
              <label htmlFor="help-search" className="sr-only">
                Search help
              </label>
              <input
                id="help-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search, e.g. refund, tracking, OEM number"
                className="field h-11 w-full pl-9 text-[14px]"
              />
            </div>
            <a
              href={waLink("Hi, I need help choosing a part.")}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-ink underline decoration-heritage decoration-1 underline-offset-4 transition-colors duration-300 hover:text-heritage"
            >
              <MessageCircle className="size-4 text-heritage" strokeWidth={1.75} aria-hidden />
              WhatsApp us
            </a>
          </div>
        </header>

        <div className="mt-8 grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-12">
          {/* Section nav */}
          <nav aria-label="Help topics" className="lg:sticky lg:top-20 lg:col-span-3">
            <p className="mb-2 hidden text-[11.5px] uppercase tracking-[0.12em] text-mute lg:block">
              Topics
            </p>
            <ul className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-col lg:gap-0 lg:overflow-visible lg:px-0">
              {SECTIONS.map((s, index) => (
                <li key={s.id} className="shrink-0">
                  <a
                    href={`#${s.id}`}
                    className="block whitespace-nowrap rounded-control px-3 py-2 text-[13.5px] text-mute transition-colors hover:bg-well hover:text-ink lg:whitespace-normal lg:px-0 lg:hover:bg-transparent"
                  >
                    {index + 1}. {s.title}
                  </a>
                </li>
              ))}
              <li className="shrink-0">
                <a
                  href="#contact"
                  className="block whitespace-nowrap rounded-control px-3 py-2 text-[13.5px] text-mute transition-colors hover:bg-well hover:text-ink lg:px-0 lg:hover:bg-transparent"
                >
                  Contact us
                </a>
              </li>
            </ul>
          </nav>

          {/* Content */}
          <div className="min-w-0 space-y-6 lg:col-span-9">
            {/* Verify before you buy */}
            {!q && (
              <section
                aria-labelledby="verify-title"
                className="rounded-panel border border-line  bg-canvas p-5 md:p-6"
              >
                <div className="grid gap-6 md:grid-cols-[1.1fr_0.9fr] md:items-center">
                  <div>
                    <h2
                      id="verify-title"
                      className="font-[family-name:var(--font-heading)] text-[22px] leading-tight text-ink md:text-[26px]"
                    >
                      Check your part before you buy
                    </h2>
                    <p className="mt-2 max-w-[48ch] text-[14px] leading-[1.7] text-ink/75">
                      Send us the details below and our team will review them against the product
                      and compatibility information available to us. If fitment is uncertain,
                      please wait for our confirmation before ordering.
                    </p>
                    <a
                      href={verifyLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-primary mt-5 inline-flex h-11 items-center gap-2 px-5 text-[13.5px]"
                    >
                      <MessageCircle className="size-4" aria-hidden /> Verify my part on WhatsApp
                    </a>
                  </div>
                  <ul className="space-y-2 border-t border-line pt-4 text-[13.5px] text-ink md:border-l md:border-t-0 md:pl-6 md:pt-0">
                    {VERIFY_DETAILS.map((d, index) => (
                      <li key={d} className="flex gap-2.5">
                        <span className="tabular-nums shrink-0">{index + 1}.</span>
                        <span>{d}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </section>
            )}

            {/* FAQ sections */}
            {visible.length === 0 ? (
              <div className="rounded-card border border-line bg-canvas px-6 py-12 text-center">
                <p className="font-[family-name:var(--font-heading)] text-[20px] text-ink">
                  Nothing matched &ldquo;{query}&rdquo;
                </p>
                <p className="mx-auto mt-1 max-w-sm text-[13px] text-mute">
                  Try a shorter word, or ask us directly and we&rsquo;ll help.
                </p>
                <a
                  href={waLink(`Hi, I have a question about: ${query}`)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-secondary mt-5 inline-flex h-10 items-center gap-1.5 px-4 text-[13px]"
                >
                  <MessageCircle className="size-4" aria-hidden /> Ask on WhatsApp
                </a>
              </div>
            ) : (
              visible.map((s) => (
                <section
                  key={s.id}
                  id={s.id}
                  aria-labelledby={`${s.id}-title`}
                  className="scroll-mt-24 rounded-card border border-line bg-canvas px-5 md:px-6"
                >
                  <div className="border-b border-line py-4">
                    <h2
                      id={`${s.id}-title`}
                      className="font-[family-name:var(--font-heading)] text-[20px] text-ink md:text-[22px]"
                    >
                      {s.title}
                    </h2>
                    {s.note && (
                      <p className="mt-1.5 max-w-[66ch] text-[12.5px] leading-relaxed text-mute">
                        {s.note}
                      </p>
                    )}
                  </div>
                  <div>
                    {s.items.map((item) => (
                      <Question key={item.q} item={item} open={!!q} />
                    ))}
                  </div>
                </section>
              ))
            )}

            {/* Contact */}
            <section
              id="contact"
              aria-labelledby="contact-title"
              className="scroll-mt-24 rounded-card border border-line bg-canvas p-5 md:p-6"
            >
              <h2
                id="contact-title"
                className="font-[family-name:var(--font-heading)] text-[20px] text-ink md:text-[22px]"
              >
                Contact Royal Spares
              </h2>
              <p className="mt-1.5 max-w-[60ch] text-[13.5px] leading-relaxed text-ink/75">
                For product enquiries, compatibility, orders, delivery, returns and payments.
                Include your order number when writing about an order.
              </p>

              <dl className="mt-5 grid gap-x-8 gap-y-4 text-[14px] sm:grid-cols-2">
                <div className="flex items-start gap-3">
                  <MessageCircle className="mt-0.5 size-4 shrink-0 text-heritage" strokeWidth={1.5} aria-hidden />
                  <div>
                    <dt className="text-[12px] text-mute">WhatsApp</dt>
                    <dd>
                      <a
                        href={waLink("Hi, I need some help.")}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium text-ink underline decoration-heritage decoration-1 underline-offset-4 hover:text-heritage"
                      >
                        {CONTACT.phoneLabel}
                      </a>
                    </dd>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Phone className="mt-0.5 size-4 shrink-0 text-heritage" strokeWidth={1.5} aria-hidden />
                  <div>
                    <dt className="text-[12px] text-mute">Phone</dt>
                    <dd>
                      <a
                        href={`tel:${CONTACT.phone}`}
                        className="font-medium text-ink underline decoration-heritage decoration-1 underline-offset-4 hover:text-heritage"
                      >
                        {CONTACT.phoneLabel}
                      </a>
                    </dd>
                  </div>
                </div>
                {CONTACT.email && (
                  <div className="flex items-start gap-3">
                    <Mail className="mt-0.5 size-4 shrink-0 text-heritage" strokeWidth={1.5} aria-hidden />
                    <div>
                      <dt className="text-[12px] text-mute">Email</dt>
                      <dd>
                        <a
                          href={`mailto:${CONTACT.email}`}
                          className="font-medium text-ink underline decoration-heritage decoration-1 underline-offset-4 hover:text-heritage"
                        >
                          {CONTACT.email}
                        </a>
                      </dd>
                    </div>
                  </div>
                )}
                {CONTACT.hours && (
                  <div className="flex items-start gap-3">
                    <Clock className="mt-0.5 size-4 shrink-0 text-heritage" strokeWidth={1.5} aria-hidden />
                    <div>
                      <dt className="text-[12px] text-mute">Support hours</dt>
                      <dd className="text-ink">{CONTACT.hours}</dd>
                    </div>
                  </div>
                )}
                {CONTACT.address && (
                  <div className="flex items-start gap-3 sm:col-span-2">
                    <MapPin className="mt-0.5 size-4 shrink-0 text-heritage" strokeWidth={1.5} aria-hidden />
                    <div>
                      <dt className="text-[12px] text-mute">Business address</dt>
                      <dd className="text-ink">{CONTACT.address}</dd>
                    </div>
                  </div>
                )}
              </dl>

              <p className="mt-5 border-t border-line pt-4 text-[12.5px] leading-relaxed text-mute">
                Never share your password, OTP, UPI PIN, card PIN or full payment details with anyone,
                including us.
              </p>
            </section>

            {/* Policies */}
            <section aria-labelledby="policy-title" className="px-1">
              <h2
                id="policy-title"
                className="font-[family-name:var(--font-heading)] text-[18px] text-ink"
              >
                Policies
              </h2>
              <ul className="mt-3 grid gap-x-8 sm:grid-cols-2">
                {POLICIES.map((p) => (
                  <li key={p.href} className="border-t border-line py-3">
                    <Link
                      href={p.href}
                      className="text-[14px] font-medium text-ink underline decoration-heritage decoration-1 underline-offset-4 transition-colors hover:text-heritage"
                    >
                      {p.label}
                    </Link>
                    <p className="mt-0.5 text-[12px] leading-snug text-mute">{p.note}</p>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}