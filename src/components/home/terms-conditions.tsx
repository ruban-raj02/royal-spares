import type { ReactNode } from "react";
import Link from "next/link";

/* ------------------------------------------------------------------ */
/* Business details                                                    */
/* ------------------------------------------------------------------ */

const SITE = "https://royal-spares-eight.vercel.app/";
const EMAIL = "support.royalspares@gmail.com";
const PHONE = "+91 99400 43885";
const PHONE_TEL = "+919940043885";
const ADDRESS = "Sasi Nagar, Vasantha Valagam, Vivekanandhar street west, Near Aara Motors, Madurai - 625016, Tamil Nadu";
const LAST_UPDATED = "6 December 2026";

const link =
  "text-ink underline decoration-heritage decoration-1 underline-offset-4 transition-colors hover:text-heritage";

const Mail = () => (
  <a href={`mailto:${EMAIL}`} className={link}>
    {EMAIL}
  </a>
);
const Tel = () => (
  <a href={`tel:${PHONE_TEL}`} className={link}>
    {PHONE}
  </a>
);
const Site = () => (
  <a href={SITE} className={link}>
    {SITE}
  </a>
);

/* ------------------------------------------------------------------ */
/* Content                                                             */
/* ------------------------------------------------------------------ */

type Block =
  | { k: "p"; c: ReactNode }
  | { k: "ul"; c: ReactNode[] }
  | { k: "facts"; c: [string, ReactNode][] };

type Section = { id: string; title: string; blocks: Block[] };

const SECTIONS: Section[] = [
  {
    id: "about",
    title: "About Royal Spares",
    blocks: [
      {
        k: "facts",
        c: [
          ["Business name", "Royal Spares"],
          ["Business structure", "Sole Proprietorship"],
          ["Business address", ADDRESS],
          ["Email", <Mail key="m" />],
          ["Phone / WhatsApp", <Tel key="t" />],
          ["Website", <Site key="w" />],
        ],
      },
      {
        k: "p",
        c: "Royal Spares sells genuine Royal Enfield spare parts and accessories. Orders are currently accepted for delivery within India only.",
      },
    ],
  },
  {
    id: "eligibility",
    title: "Eligibility and customer accounts",
    blocks: [
      {
        k: "p",
        c: "You must be legally capable of entering into a binding contract under applicable Indian law to make a purchase. If you are not legally capable of contracting, you may use the website or make a purchase only with the involvement and permission of a parent or lawful guardian, as applicable.",
      },
      { k: "p", c: "A customer account is required to place an order. When creating or using an account, you agree to:" },
      {
        k: "ul",
        c: [
          "provide accurate, current and complete information;",
          "keep your login credentials confidential;",
          "promptly update information that changes;",
          "use your account only for lawful purposes; and",
          "notify us promptly if you suspect unauthorised access or activity.",
        ],
      },
      {
        k: "p",
        c: "You are responsible for activity carried out through your account, except to the extent applicable law provides otherwise. We may restrict or suspend access where we reasonably believe an account is being used fraudulently, unlawfully or in breach of these Terms.",
      },
    ],
  },
  {
    id: "product-info",
    title: "Product information and authenticity",
    blocks: [
      {
        k: "p",
        c: "We make reasonable efforts to ensure that product names, photographs, descriptions, prices and other listing information are accurate. Minor differences in colour, appearance or packaging may occur because of photography, lighting, screen settings, manufacturer updates or packaging revisions.",
      },
      {
        k: "p",
        c: "Royal Spares lists products as genuine Royal Enfield parts and accessories. Product descriptions and compatibility information are provided to help customers identify the intended product and application. If you have a question about a listing, contact us before ordering.",
      },
      {
        k: "p",
        c: "We reserve the right to correct listing errors, update product information and remove products that are unavailable or listed incorrectly. If an error materially affects an order already placed, we will contact the customer and address the order in accordance with applicable law.",
      },
    ],
  },
  {
    id: "compatibility",
    title: "Vehicle compatibility: customer responsibility",
    blocks: [
      {
        k: "p",
        c: "You are responsible for checking that a product is suitable for your motorcycle before placing an order.",
      },
      {
        k: "p",
        c: "Please check the exact model, model year, variant, generation, part number and any other relevant specifications against the product listing and your motorcycle. Similar model names do not necessarily mean that parts are interchangeable.",
      },
      {
        k: "p",
        c: "If you are unsure, contact Royal Spares before ordering and provide your motorcycle's exact model and relevant details. We may be able to provide information available to us, but the final responsibility for selecting the correct part rests with the customer.",
      },
      {
        k: "p",
        c: "This section does not limit any rights you may have if a product supplied is materially different from its description or is otherwise covered by a mandatory legal remedy.",
      },
    ],
  },
  {
    id: "prices",
    title: "Prices, taxes and charges",
    blocks: [
      { k: "p", c: "All prices are displayed in Indian Rupees (INR), unless stated otherwise." },
      {
        k: "p",
        c: "Applicable taxes, shipping fees and other mandatory charges will be shown or communicated as part of the order process. The total payable amount and any applicable charge breakdown should be reviewed before you submit your order.",
      },
      {
        k: "p",
        c: "Prices, promotions and product availability may change. A price change will not by itself alter an order that Royal Spares has already accepted, except where correction or other action is permitted by applicable law and communicated to the customer.",
      },
      {
        k: "p",
        c: "If a clear pricing or listing error is discovered before an order is accepted, we may contact you to confirm whether you wish to proceed at the correct price or cancel the order. Any payment received for an order that is not accepted will be handled in accordance with applicable law.",
      },
    ],
  },
  {
    id: "orders",
    title: "Orders and order confirmation",
    blocks: [
      {
        k: "p",
        c: "Submitting an order through the website is an offer by you to purchase the selected products. An order is not accepted merely because you have submitted it or completed payment.",
      },
      {
        k: "p",
        c: "Royal Spares manually reviews orders and confirms acceptance. We will communicate the order confirmation and relevant updates through WhatsApp using the phone number supplied with the order. We may also use email or other contact details provided by you.",
      },
      {
        k: "p",
        c: "An order is considered accepted when Royal Spares communicates its confirmation to you. We may decline or cancel an order before acceptance where, for example:",
      },
      {
        k: "ul",
        c: [
          "the product is unavailable;",
          "the listing contains a material error;",
          "payment cannot be verified;",
          "the order appears fraudulent or unauthorised;",
          "delivery to the supplied address cannot be arranged; or",
          "another legitimate operational or legal reason prevents fulfilment.",
        ],
      },
      {
        k: "p",
        c: "If payment has already been received for an order that we do not accept or cannot fulfil, we will arrange the appropriate refund in accordance with applicable law and the relevant payment provider's process.",
      },
      {
        k: "p",
        c: "Please check your order details, including product selection, quantity, phone number and delivery address, before submitting the order.",
      },
    ],
  },
  {
    id: "payments",
    title: "Payments",
    blocks: [
      {
        k: "p",
        c: "We currently support payments through Razorpay and UPI. Payment options displayed at checkout may vary.",
      },
      {
        k: "p",
        c: "You must provide accurate payment information and complete the payment process using the payment provider's authorised interface. Payment confirmation may be subject to verification by the payment provider and Royal Spares.",
      },
      {
        k: "p",
        c: "Do not share your UPI PIN, banking password, card PIN or other payment authentication credentials with Royal Spares or anyone claiming to represent us. We do not need these credentials to verify an order.",
      },
      {
        k: "p",
        c: "Your order may remain pending until payment is successfully verified. If a payment is debited but the order status does not update, contact us with the transaction reference or payment confirmation. Do not send confidential authentication credentials.",
      },
      {
        k: "p",
        c: "Payment services are also subject to the applicable terms and privacy policies of Razorpay, banks and other payment partners.",
      },
    ],
  },
  {
    id: "cancellation",
    title: "Order cancellation",
    blocks: [
      {
        k: "p",
        c: "Our stated business policy is that customers cannot ordinarily cancel an order after payment has been completed. Orders are manually reviewed and confirmed by Royal Spares, and processing may begin after confirmation.",
      },
      {
        k: "p",
        c: (
          <>
            If you believe you submitted an order by mistake, contact us immediately at <Mail /> or <Tel />. We will
            check the order&rsquo;s status and whether any action is still possible.
          </>
        ),
      },
      {
        k: "p",
        c: "This policy does not remove or restrict any cancellation, refund or other right that is mandatory under applicable consumer law. We will not impose a cancellation charge contrary to applicable law.",
      },
      {
        k: "p",
        c: "If Royal Spares cancels an order, or cannot fulfil an accepted order, any amount refundable to you will be processed in accordance with applicable law.",
      },
    ],
  },
  {
    id: "shipping",
    title: "Shipping and delivery",
    blocks: [
      {
        k: "p",
        c: "We currently deliver within India. Delhivery is our primary courier partner. The courier used for a particular order may depend on serviceability and operational requirements.",
      },
      {
        k: "p",
        c: "Delivery timelines depend on the destination, product availability, courier serviceability, weather, transport conditions, public holidays and other circumstances. We therefore do not promise one fixed delivery period for every order. Any estimate shown or communicated is an estimate, not a guarantee, unless expressly stated otherwise.",
      },
      {
        k: "p",
        c: "Once an order is dispatched, shipment or tracking details may be shared with you through WhatsApp, email or another available communication channel.",
      },
      {
        k: "p",
        c: "You are responsible for providing a complete and accurate delivery address, PIN code and reachable phone number. If incorrect or incomplete information causes a failed delivery, return to origin or re-shipment, you may be responsible for additional shipping costs where permitted by applicable law and where those costs are communicated and justified.",
      },
      {
        k: "p",
        c: "If a parcel appears damaged, tampered with or incomplete at delivery, please document the condition with photographs or video where possible and contact us promptly. Do not discard the packaging until the issue has been reviewed.",
      },
      {
        k: "p",
        c: "Delays or delivery failures caused by courier operations, natural events, transport disruption or other circumstances outside our reasonable control may affect the estimated delivery date. This does not remove any consumer remedy available under applicable law.",
      },
    ],
  },
  {
    id: "returns",
    title: "Returns, replacements and refunds",
    blocks: [
      {
        k: "p",
        c: "Our ordinary business policy is no returns for change of mind, incorrect selection or customer preference. We do not ordinarily accept a return merely because a customer ordered the wrong part or no longer wants the product.",
      },
      {
        k: "p",
        c: "However, this policy does not prevent a customer from seeking a remedy where the product is defective, deficient, spurious, materially different from what was advertised or agreed, damaged in transit, or otherwise qualifies for a return, replacement or refund under applicable law.",
      },
      {
        k: "p",
        c: (
          <>
            If you receive a wrong, damaged, defective or materially misdescribed product, contact us as soon as
            reasonably possible at <Mail /> or <Tel />. Include your order number, a description of the issue and
            clear photographs or videos where available. We may request reasonable information to investigate the
            issue.
          </>
        ),
      },
      { k: "p", c: "Where a return is approved or legally required:" },
      {
        k: "ul",
        c: [
          "we will explain the return or collection process;",
          "return-shipping responsibility will depend on the reason for return and applicable law;",
          "the product may need to be returned with its parts, accessories, labels and packaging, where reasonably possible; and",
          "any accepted refund or replacement will be handled within the period required by applicable law.",
        ],
      },
      {
        k: "p",
        c: "Do not send a product back before contacting us and receiving return instructions, unless applicable law requires otherwise.",
      },
      {
        k: "p",
        c: (
          <>
            The detailed process and any additional conditions are set out in our{" "}
            <Link href="/return-policy" className={link}>
              Refund/Return Policy
            </Link>
            .
          </>
        ),
      },
      {
        k: "p",
        c: "Nothing in this section is intended to waive statutory consumer rights or permit Royal Spares to refuse a remedy that the law requires.",
      },
    ],
  },
  {
    id: "warranty",
    title: "Manufacturer warranty",
    blocks: [
      {
        k: "p",
        c: "Products may carry a manufacturer warranty. The warranty provider, duration, coverage, exclusions and claim process may differ by product and manufacturer.",
      },
      {
        k: "p",
        c: "Any manufacturer warranty is subject to the applicable warranty terms supplied with the product or published by the manufacturer. Where a warranty claim must be made through an authorised service centre or manufacturer, we may direct you to the relevant process and provide reasonable order or purchase information.",
      },
      {
        k: "p",
        c: "Please retain your invoice and warranty documentation. Contact us if you need help identifying the applicable warranty information for a product.",
      },
      {
        k: "p",
        c: "This section does not exclude any responsibility or consumer remedy that applies to Royal Spares under law.",
      },
    ],
  },
  {
    id: "installation",
    title: "Installation and product use",
    blocks: [
      {
        k: "p",
        c: "Royal Spares sells spare parts and accessories; we do not provide motorcycle installation or mechanical repair services under these Terms.",
      },
      {
        k: "p",
        c: "You are responsible for ensuring that products are installed and used appropriately. Follow the manufacturer's instructions and safety warnings. For parts affecting braking, steering, suspension, electrical systems, engine operation or other safety-critical functions, use a qualified motorcycle mechanic or authorised service professional.",
      },
      {
        k: "p",
        c: "Incorrect selection, installation, modification or misuse may affect performance and safety. To the extent permitted by law, Royal Spares is not responsible for damage caused by improper installation, unauthorised modification, misuse or failure to follow applicable instructions. This does not exclude liability that cannot legally be excluded.",
      },
    ],
  },
  {
    id: "website-use",
    title: "Website use and prohibited activities",
    blocks: [
      { k: "p", c: "You agree not to:" },
      {
        k: "ul",
        c: [
          "use the website for unlawful, fraudulent or deceptive purposes;",
          "place fake, abusive or unauthorised orders;",
          "attempt to gain unauthorised access to customer accounts, systems or data;",
          "upload or transmit malware, viruses or harmful code;",
          "interfere with the website's operation, availability or security;",
          "scrape, harvest, copy or extract website data through automated means without our prior written permission;",
          "use bots or automated tools in a way that disrupts or abuses the website;",
          "copy, reproduce, distribute or commercially exploit website content without permission; or",
          "impersonate another person or provide misleading account or order information.",
        ],
      },
      {
        k: "p",
        c: "We may investigate suspected misuse and take proportionate steps, including restricting access, cancelling fraudulent orders where legally permitted and reporting suspected unlawful activity to the relevant authorities.",
      },
    ],
  },
  {
    id: "ip",
    title: "Intellectual property",
    blocks: [
      {
        k: "p",
        c: "Unless otherwise stated, website content such as text, product descriptions, graphics, logos, page design and original photographs is owned by or licensed to Royal Spares and is protected by applicable intellectual property laws.",
      },
      {
        k: "p",
        c: "You may view and use the website for personal, lawful shopping purposes. You may not reproduce, modify, distribute, publish or commercially exploit our original content without prior written permission, except where permitted by law.",
      },
      {
        k: "p",
        c: "Product names, manufacturer marks, logos and third-party images remain the property of their respective owners. Their appearance on the website does not mean that Royal Spares owns those marks or has an affiliation with the relevant brand.",
      },
    ],
  },
  {
    id: "third-party",
    title: "Third-party services and links",
    blocks: [
      {
        k: "p",
        c: "The website may use or link to services operated by third parties, including Razorpay, UPI payment providers, Delhivery, WhatsApp and Google services.",
      },
      {
        k: "p",
        c: "Third-party services are governed by their own terms, policies and practices. Royal Spares does not control every aspect of those services. You should review the relevant provider's terms and privacy information before using them.",
      },
      {
        k: "p",
        c: "A link to a third-party website is provided for convenience and does not necessarily imply endorsement.",
      },
    ],
  },
  {
    id: "privacy",
    title: "Privacy and personal information",
    blocks: [
      {
        k: "p",
        c: (
          <>
            Our collection and use of personal information is described in our{" "}
            <Link href="/privacy-policy" className={link}>
              Privacy Policy
            </Link>
            .
          </>
        ),
      },
      {
        k: "p",
        c: "By using the website and providing information, you acknowledge that your information will be handled as described in that Policy and in accordance with applicable law. Where consent is legally required, we will seek it as required by law.",
      },
    ],
  },
  {
    id: "availability",
    title: "Errors, availability and website changes",
    blocks: [
      {
        k: "p",
        c: "We aim to keep the website available and product information accurate, but uninterrupted access cannot be guaranteed. The website may occasionally be unavailable due to maintenance, updates, technical issues, security measures or circumstances outside our control.",
      },
      {
        k: "p",
        c: "We may update, suspend or discontinue website features, correct errors, revise product listings or change prices for future orders. These actions will not remove rights relating to an order already accepted or any rights provided by applicable law.",
      },
    ],
  },
  {
    id: "liability",
    title: "Limitation of liability",
    blocks: [
      {
        k: "p",
        c: "To the extent permitted by applicable law, Royal Spares will not be liable for indirect or consequential losses that were not reasonably foreseeable, or losses caused by events outside our reasonable control.",
      },
      {
        k: "p",
        c: "Nothing in these Terms excludes or limits liability for fraud, wilful misconduct, death or personal injury where such exclusion is not permitted, or any consumer right, statutory remedy or liability that cannot legally be excluded or limited.",
      },
      {
        k: "p",
        c: "If a product or service does not meet a mandatory legal standard, you retain the remedies available under applicable law.",
      },
    ],
  },
  {
    id: "force-majeure",
    title: "Events beyond reasonable control",
    blocks: [
      {
        k: "p",
        c: "We are not responsible for delay or failure to perform an obligation to the extent it is caused by circumstances beyond our reasonable control, such as natural disasters, floods, fire, public emergencies, strikes, transport interruptions, courier disruptions, government restrictions, internet or power failures, or payment-network outages.",
      },
      {
        k: "p",
        c: "We will take reasonable steps to communicate material order or delivery impacts and resume performance when reasonably possible. This section does not remove any refund or other consumer right that applies under law.",
      },
    ],
  },
  {
    id: "grievance",
    title: "Complaints and grievance redressal",
    blocks: [
      {
        k: "p",
        c: "For questions, order issues or complaints, contact our grievance contact using the details below. Please include your order number and a clear description of the issue.",
      },
      {
        k: "facts",
        c: [
          ["Grievance contact", "Proprietor, Royal Spares"],
          ["Email", <Mail key="m" />],
          ["Phone / WhatsApp", <Tel key="t" />],
          ["Postal address", ADDRESS],
        ],
      },
      {
        k: "p",
        c: "We aim to acknowledge consumer complaints within 48 hours and resolve them within the period required by applicable law. Where required, we will provide a complaint or ticket reference to help you track the matter.",
      },
      {
        k: "p",
        c: "You may also use consumer grievance mechanisms available under Indian law, including the National Consumer Helpline.",
      },
    ],
  },
  {
    id: "law",
    title: "Governing law and jurisdiction",
    blocks: [
      { k: "p", c: "These Terms are governed by the laws of India." },
      {
        k: "p",
        c: "Subject to any mandatory consumer forum or other jurisdiction available to a consumer under applicable law, courts having jurisdiction in Madurai, Tamil Nadu shall have jurisdiction over disputes arising from these Terms or use of the website.",
      },
      {
        k: "p",
        c: "Nothing in this clause limits a consumer's right to approach a consumer commission or other forum that has jurisdiction under applicable law.",
      },
    ],
  },
  {
    id: "changes",
    title: "Changes to these Terms",
    blocks: [
      {
        k: "p",
        c: "We may revise these Terms from time to time to reflect changes to our business, website, products, services or legal requirements. The updated version will be published on this page with a revised \u201cLast updated\u201d date.",
      },
      {
        k: "p",
        c: "Your use of the website after updated Terms are published will be subject to the revised Terms to the extent permitted by law. Changes will not retrospectively remove rights relating to orders already accepted.",
      },
    ],
  },
  {
    id: "severability",
    title: "Severability",
    blocks: [
      {
        k: "p",
        c: "If any provision of these Terms is found to be unlawful, invalid or unenforceable, that provision will be interpreted or limited to the minimum extent necessary, and the remaining provisions will continue to apply. This will not affect any consumer right that cannot legally be waived.",
      },
    ],
  },
  {
    id: "entire-agreement",
    title: "Entire agreement",
    blocks: [
      {
        k: "p",
        c: "These Terms, together with the policies expressly referenced in them and any specific order terms communicated and accepted by you, form the agreement governing your use of the website and purchases from Royal Spares, subject always to applicable law.",
      },
    ],
  },
  {
    id: "contact",
    title: "Contact us",
    blocks: [
      {
        k: "p",
        c: "For questions about these Terms, orders, payments, shipping, returns or complaints, contact:",
      },
      {
        k: "facts",
        c: [
          ["Business", "Royal Spares"],
          ["Address", ADDRESS],
          ["Email", <Mail key="m" />],
          ["Phone / WhatsApp", <Tel key="t" />],
          ["Website", <Site key="w" />],
        ],
      },
    ],
  },
];

/* ------------------------------------------------------------------ */
/* Rendering                                                           */
/* ------------------------------------------------------------------ */

function Blocks({ blocks }: { blocks: Block[] }) {
  return (
    <div className="space-y-4">
      {blocks.map((b, i) => {
        switch (b.k) {
          case "p":
            return (
              <p key={i} className="max-w-[68ch] text-[14.5px] leading-[1.75] text-ink/75">
                {b.c}
              </p>
            );
          case "ul":
            return (
              <ul key={i} className="max-w-[68ch] space-y-2.5">
                {b.c.map((item, j) => (
                  <li key={j} className="flex gap-3 text-[14.5px] leading-[1.7] text-ink/75">
                    <span className="mt-[11px] h-px w-3 shrink-0 bg-heritage" aria-hidden />
                    <span className="min-w-0">{item}</span>
                  </li>
                ))}
              </ul>
            );
          case "facts":
            return (
              <dl key={i} className="max-w-[68ch] divide-y divide-line rounded-control border border-line">
                {b.c.map(([label, value]) => (
                  <div key={label} className="grid gap-0.5 px-4 py-3 text-[14px] sm:grid-cols-[11rem_1fr] sm:gap-4">
                    <dt className="text-[12.5px] text-mute sm:pt-0.5">{label}</dt>
                    <dd className="min-w-0 break-words text-ink">{value}</dd>
                  </div>
                ))}
              </dl>
            );
        }
      })}
    </div>
  );
}

export function TermsConditionsContent() {
  return (
    <div className="min-h-screen bg-offset pb-20 text-ink">
      <div className="shell pt-6 md:pt-10">
        {/* Header */}
        <header className="border-b border-line pb-8">
          <span className="mb-6 block h-px w-16 bg-heritage" aria-hidden />
          <h1 className="font-[family-name:var(--font-heading)] text-[34px] leading-[1.08] tracking-[-0.025em] md:text-[48px]">
            Terms <em className="font-normal italic text-heritage">&amp; Conditions</em>
          </h1>
          <p className="mt-3 text-[13px] text-mute">Last updated: {LAST_UPDATED}</p>

          <div className="mt-6 max-w-[68ch] space-y-4 text-[15px] leading-[1.75] text-ink/75">
            <p>
              These Terms and Conditions (&ldquo;Terms&rdquo;) govern your access to and use of the Royal Spares
              website at <Site /> and any purchase made through it.
            </p>
            <p>
              The website is operated by Royal Spares, a sole proprietorship based in Madurai, Tamil Nadu, India. In
              these Terms, &ldquo;Royal Spares&rdquo;, &ldquo;we&rdquo;, &ldquo;us&rdquo; and &ldquo;our&rdquo; refer to
              the business. &ldquo;You&rdquo; and &ldquo;your&rdquo; refer to any person visiting the website,
              creating an account or purchasing products.
            </p>
            <p>
              By accessing the website, creating an account or placing an order, you agree to these Terms and the
              policies referenced below. If you do not agree, please do not use the website or place an order.
            </p>
            <p>
              These Terms are intended to be read together with our{" "}
              <Link href="/privacy-policy" className={link}>
                Privacy Policy
              </Link>
              ,{" "}
              <Link href="/shipping-policy" className={link}>
                Shipping Policy
              </Link>{" "}
              and{" "}
              <Link href="/return-policy" className={link}>
                Refund/Return Policy
              </Link>
              . If a policy provides more specific information about a particular subject, that policy should be read
              together with these Terms. Nothing in these Terms is intended to exclude or limit a consumer right that
              cannot legally be excluded or limited under Indian law.
            </p>
          </div>
        </header>

        <div className="mt-8 grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-12">
          {/* Contents */}
          <nav aria-label="Contents" className="lg:sticky lg:top-20 lg:col-span-4 xl:col-span-3">
            <p className="mb-2 text-[11.5px] uppercase tracking-[0.12em] text-mute">Contents</p>
            <ol className="hidden max-h-[calc(100vh-8rem)] overflow-y-auto pr-2 lg:block">
              {SECTIONS.map((s, i) => (
                <li key={s.id}>
                  <a
                    href={`#${s.id}`}
                    className="flex gap-2.5 py-1.5 text-[13px] leading-snug text-mute transition-colors hover:text-ink"
                  >
                    <span className="w-5 shrink-0 text-right tabular-nums text-heritage">{i + 1}</span>
                    <span>{s.title}</span>
                  </a>
                </li>
              ))}
            </ol>

            <details className="group rounded-control border border-line bg-canvas lg:hidden">
              <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-[13.5px] font-medium text-ink [&::-webkit-details-marker]:hidden">
                Jump to a section
                <span className="text-mute transition-transform duration-300 group-open:rotate-180" aria-hidden>
                  ▾
                </span>
              </summary>
              <ol className="border-t border-line px-4 py-2">
                {SECTIONS.map((s, i) => (
                  <li key={s.id}>
                    <a href={`#${s.id}`} className="flex gap-2.5 py-1.5 text-[13px] text-mute hover:text-ink">
                      <span className="w-5 shrink-0 text-right tabular-nums text-heritage">{i + 1}</span>
                      <span>{s.title}</span>
                    </a>
                  </li>
                ))}
              </ol>
            </details>
          </nav>

          {/* Terms */}
          <article className="min-w-0 rounded-card border border-line bg-canvas px-5 md:px-8 lg:col-span-8 xl:col-span-9">
            {SECTIONS.map((s, i) => (
              <section
                key={s.id}
                id={s.id}
                aria-labelledby={`${s.id}-title`}
                className="scroll-mt-24 border-t border-line py-7 first:border-t-0 md:py-8"
              >
                <h2
                  id={`${s.id}-title`}
                  className="mb-4 flex items-baseline gap-3 font-[family-name:var(--font-heading)] text-[20px] leading-tight text-ink md:text-[23px]"
                >
                  <span className="text-[15px] tabular-nums text-heritage">{String(i + 1).padStart(2, "0")}</span>
                  {s.title}
                </h2>
                <Blocks blocks={s.blocks} />
              </section>
            ))}
          </article>
        </div>
      </div>
    </div>
  );
}