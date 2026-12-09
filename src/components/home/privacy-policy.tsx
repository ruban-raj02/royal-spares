import type { ReactNode } from "react";
import Link from "next/link";

const SITE = "https://royal-spares-eight.vercel.app/";
const EMAIL = "support.royalspares@gmail.com";
const PHONE = "+91 99400 43885";
const PHONE_TEL = "+919940043885";
const LAST_UPDATED = "6 December 2026";

const link =
  "text-ink underline decoration-heritage decoration-1 underline-offset-4 transition-colors hover:text-heritage";

const Strong = ({ children }: { children: ReactNode }) => (
  <strong className="font-medium text-ink">{children}</strong>
);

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

/* ------------------------------------------------------------------ */
/* Content                                                             */
/* ------------------------------------------------------------------ */

type Block =
  | { k: "p"; c: ReactNode }
  | { k: "h3"; c: string }
  | { k: "ul"; c: ReactNode[] }
  | { k: "facts"; c: [string, ReactNode][] };

type Section = { id: string; title: string; blocks: Block[] };

const SECTIONS: Section[] = [
  {
    id: "responsible",
    title: "Who is responsible for your information?",
    blocks: [
      {
        k: "facts",
        c: [
          ["Business name", "Royal Spares"],
          ["Business structure", "Sole Proprietorship"],
          ["Business address", "Sasi Nagar, Vasantha Valagam, Vivekanandhar street west, Near Aara Motors, Madurai - 625016, Tamil Nadu"],
          ["Privacy and support email", <Mail key="m" />],
          ["Phone / WhatsApp", <Tel key="t" />],
          [
            "Website",
            <a key="w" href={SITE} className={link}>
              {SITE}
            </a>,
          ],
        ],
      },
      { k: "p", c: "For privacy questions, requests or complaints, contact us using the details above." },
    ],
  },
  {
    id: "collect",
    title: "Personal information we collect",
    blocks: [
      {
        k: "p",
        c: "The information we collect depends on how you use our website and services. It may include:",
      },
      { k: "h3", c: "Information you provide directly" },
      {
        k: "ul",
        c: [
          <><Strong>Identity and contact information:</Strong> name, phone number and email address.</>,
          <><Strong>Address information:</Strong> shipping address and billing address.</>,
          <><Strong>Account information:</Strong> username, account details and password-related credentials needed to create and access your customer account.</>,
          <><Strong>Order information:</Strong> products purchased, order history, order status, delivery details, returns or support requests.</>,
          <><Strong>Payment and transaction information:</Strong> payment method, transaction reference, payment confirmation, amount and payment status. We do not ask you to provide your UPI PIN, banking password or card security code to Royal Spares.</>,
        ],
      },
      {
        k: "p",
        c: "You need an account to place an order on our website. If you do not provide information required for registration, payment or delivery, we may be unable to create your account or complete your order.",
      },
      { k: "h3", c: "Information collected through website use" },
      {
        k: "p",
        c: "Our website and service providers may process technical information needed to operate, protect and troubleshoot the website. Depending on the feature used, this may include IP address, browser and device information, security events, and information about requests made to the website.",
      },
      {
        k: "p",
        c: "Google Analytics is currently installed but disabled. We do not currently use it to actively track website visitors. Google Search Console is used for website search-performance and indexing information; it is not our tool for tracking your individual on-site shopping activity.",
      },
    ],
  },
  {
    id: "use",
    title: "How we use your information",
    blocks: [
      { k: "p", c: "We use personal information for purposes connected with operating Royal Spares, including to:" },
      {
        k: "ul",
        c: [
          "create, authenticate and manage customer accounts;",
          "accept, process and confirm orders;",
          "process payments and verify payment status;",
          "arrange packing, dispatch, delivery and shipment tracking;",
          "communicate order confirmations, payment updates, shipping updates, delivery information and other service-related notices;",
          "respond to questions and provide customer support through WhatsApp, phone or email;",
          "manage cancellations, returns, refunds, exchanges and order-related complaints;",
          "protect the website, accounts, customers and business against fraud, misuse, unauthorised access and security threats;",
          "maintain business, accounting, tax and transaction records;",
          "comply with legal obligations and respond to lawful requests; and",
          "maintain, troubleshoot and improve the operation and security of our website.",
        ],
      },
      {
        k: "p",
        c: "We currently use customer contact details for order-related and service communications. We do not currently send promotional emails, SMS or WhatsApp marketing messages as part of our stated practice. If this changes, we will provide any notice and obtain any consent required by applicable law.",
      },
    ],
  },
  {
    id: "payments",
    title: "Payments",
    blocks: [
      { k: "p", c: "Payments on our website are supported through Razorpay and UPI." },
      {
        k: "p",
        c: "When you make a payment, you may be redirected to or interact with a payment provider's checkout or payment interface. The payment provider may collect and process payment information under its own privacy policy and terms.",
      },
      {
        k: "p",
        c: "Royal Spares may receive information such as the payment method, transaction reference, payment amount and payment status so that we can confirm and fulfil your order. We do not store or request your UPI PIN, banking password, full card credentials or card security code.",
      },
      {
        k: "p",
        c: (
          <>
            For details about how Razorpay handles personal information, please review{" "}
            <a href="https://razorpay.com/privacy-policy/" target="_blank" rel="noopener noreferrer" className={link}>
              Razorpay&rsquo;s own privacy notice
            </a>
            .
          </>
        ),
      },
    ],
  },
  {
    id: "shipping",
    title: "Shipping and delivery",
    blocks: [
      { k: "p", c: "We use Delhivery for shipping and delivery." },
      {
        k: "p",
        c: "To fulfil an order, we may share the recipient's name, phone number, delivery address, order reference and shipment-related details with Delhivery and other logistics providers involved in delivering the order. These providers use the information to collect, transport, track and deliver your parcel and to handle delivery issues.",
      },
      {
        k: "p",
        c: "Delhivery processes information under its own terms and privacy practices. Please review the courier's privacy information for details about its handling of personal data.",
      },
    ],
  },
  {
    id: "whatsapp",
    title: "WhatsApp and customer support",
    blocks: [
      {
        k: "p",
        c: "You may contact Royal Spares through WhatsApp using the contact details displayed on our website. If you choose to contact us through WhatsApp, we and WhatsApp/Meta may process information such as your phone number, profile information, messages, attachments and the details you choose to share.",
      },
      {
        k: "p",
        c: "We use support conversations to answer your questions and resolve order-related issues. Please avoid sending payment passwords, UPI PINs, full card details or other highly confidential information through WhatsApp or ordinary email.",
      },
      {
        k: "p",
        c: "WhatsApp is operated by a third party and its use is also subject to WhatsApp's own terms and privacy policy.",
      },
    ],
  },
  {
    id: "sharing",
    title: "Third-party services and sharing",
    blocks: [
      {
        k: "p",
        c: "We do not share personal information indiscriminately. We may disclose information where reasonably necessary to operate the website, complete your order, provide support, protect the service or meet legal obligations. Depending on the feature being used, recipients may include:",
      },
      {
        k: "ul",
        c: [
          <><Strong>Razorpay and payment partners</Strong> to process payments and confirm transactions.</>,
          <><Strong>Delhivery and logistics partners</Strong> to ship and deliver orders.</>,
          <><Strong>WhatsApp/Meta</Strong> when you choose to contact us through WhatsApp.</>,
          <><Strong>Google services:</Strong> Google Search Console for search-performance and indexing information; Google reCAPTCHA for website security and abuse prevention; and Google Analytics, which is currently disabled.</>,
          <><Strong>Website hosting, infrastructure and technical service providers</Strong> to host, maintain, secure and operate the website.</>,
          <><Strong>Email service providers</Strong> to deliver account, order and service-related emails.</>,
          <><Strong>Professional advisers, regulators, law-enforcement authorities or government bodies</Strong> where disclosure is required or permitted by applicable law, or is necessary to establish, exercise or defend legal claims.</>,
        ],
      },
      {
        k: "p",
        c: "Third-party providers may process information under their own privacy policies and contractual obligations. Their handling of information is not controlled entirely by Royal Spares. We encourage you to read the relevant provider's privacy information.",
      },
    ],
  },
  {
    id: "cookies",
    title: "Cookies and similar technologies",
    blocks: [
      {
        k: "p",
        c: "We do not currently use Google Analytics for active visitor tracking, and we do not intentionally use analytics or advertising cookies for behavioural advertising.",
      },
      {
        k: "p",
        c: "However, certain website functions and third-party security or service tools may use cookies, session storage or similar technologies where necessary. These may support account login, website security, fraud prevention, CAPTCHA checks, shopping functionality or basic site operation. The exact technologies used may depend on the features enabled and the configuration of our website and service providers.",
      },
      {
        k: "p",
        c: "You can manage or delete cookies through your browser settings. Blocking essential cookies or similar technologies may affect login, security checks or other website features.",
      },
      {
        k: "p",
        c: "If we introduce analytics, advertising or other non-essential tracking technologies in the future, we will update this Policy and provide any choices or consent mechanism required by applicable law.",
      },
    ],
  },
  {
    id: "retention",
    title: "Data retention",
    blocks: [
      {
        k: "p",
        c: "We keep personal information only for as long as reasonably necessary for the purposes described in this Policy, including to:",
      },
      {
        k: "ul",
        c: [
          "maintain your customer account;",
          "complete orders and provide customer support;",
          "manage returns, refunds, disputes and complaints;",
          "maintain accounting, tax, audit and business records;",
          "investigate fraud or security incidents; and",
          "comply with applicable legal obligations.",
        ],
      },
      {
        k: "p",
        c: "When information is no longer required, we will take reasonable steps to delete it, anonymise it or securely dispose of it, subject to legal, regulatory, accounting and dispute-related retention requirements. Some information may remain in backups or records for a limited period before it is removed through normal processes.",
      },
    ],
  },
  {
    id: "security",
    title: "Information security",
    blocks: [
      {
        k: "p",
        c: "We take reasonable steps intended to protect personal information against unauthorised access, loss, misuse, alteration or disclosure. No website, internet transmission or storage system can be guaranteed to be completely secure.",
      },
      {
        k: "p",
        c: "You are responsible for keeping your account login details confidential and for using a strong, unique password. Please contact us promptly if you believe your account has been accessed without your permission or if you notice suspicious activity.",
      },
    ],
  },
  {
    id: "requests",
    title: "Your choices and privacy requests",
    blocks: [
      { k: "p", c: "You may contact us to request help with your personal information, including to:" },
      {
        k: "ul",
        c: [
          "ask what personal information we hold about you;",
          "request correction of inaccurate or incomplete information;",
          "request deletion of personal information where deletion is permitted;",
          "withdraw consent where our processing is based on consent, subject to applicable law and any consequences for services that depend on that information; or",
          "raise a question or complaint about how your information is handled.",
        ],
      },
      {
        k: "p",
        c: (
          <>
            To make a request, email <Mail /> from your registered email address where possible. You may also call or
            WhatsApp <Tel />. Please describe your request and provide enough information for us to locate the
            relevant account or order. We may ask for reasonable information to verify your identity before acting on
            a request.
          </>
        ),
      },
      {
        k: "p",
        c: "We will review and respond to requests in accordance with applicable law. We may need to retain certain information where required for tax, accounting, fraud-prevention, legal or dispute-resolution purposes, even if you request account deletion. Deleting an account may also prevent you from accessing order history or using account-based features.",
      },
    ],
  },
  {
    id: "children",
    title: "Children\u2019s privacy",
    blocks: [
      {
        k: "p",
        c: "Our website and services are intended for people who can legally make purchases and create accounts. We do not knowingly seek to collect personal information from children in circumstances where parental or guardian consent is required. If you believe a child has provided personal information to us inappropriately, contact us so that we can review the matter and take appropriate steps.",
      },
    ],
  },
  {
    id: "links",
    title: "Links to third-party websites",
    blocks: [
      {
        k: "p",
        c: "Our website may contain links to third-party websites, payment pages, courier tracking pages or messaging services. When you follow those links, the third party's own terms and privacy policy apply. Royal Spares is not responsible for the privacy, security or content practices of websites and services that we do not operate.",
      },
    ],
  },
  {
    id: "changes",
    title: "Changes to this Privacy Policy",
    blocks: [
      {
        k: "p",
        c: "We may update this Policy when our business practices, website features, service providers or legal requirements change. The revised version will be published on this page with an updated \u201cLast updated\u201d date. Please review this page periodically.",
      },
    ],
  },
  {
    id: "retailer",
    title: "Independent retailer notice",
    blocks: [
      {
        k: "p",
        c: "Royal Spares is an independent retailer of spare parts and accessories. Royal Spares is not owned by, affiliated with, sponsored by, authorised by or endorsed by Royal Enfield, unless expressly stated otherwise in relation to a specific product or arrangement.",
      },
      {
        k: "p",
        c: "References to Royal Enfield and its model names are used only to identify product compatibility or intended application. Royal Enfield is a trademark of its respective owner.",
      },
    ],
  },
  {
    id: "contact",
    title: "Contact us",
    blocks: [
      {
        k: "p",
        c: "If you have questions about this Privacy Policy, want to make a privacy request or wish to raise a concern about the handling of your personal information, contact us:",
      },
      {
        k: "facts",
        c: [
          ["Business", "Royal Spares"],
          ["Address", "Sasi Nagar, Vasantha Valagam, Vivekanandhar street west, Near Aara Motors, Madurai - 625016, Tamil Nadu"],
          ["Email", <Mail key="m" />],
          ["Phone / WhatsApp", <Tel key="t" />],
          [
            "Website",
            <a key="w" href={SITE} className={link}>
              {SITE}
            </a>,
          ],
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
          case "h3":
            return (
              <h3 key={i} className="pt-2 text-[14px] font-medium text-ink">
                {b.c}
              </h3>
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

export function PrivacyPolicyContent() {
  return (
    <div className="min-h-screen bg-offset pb-20 text-ink">
      <div className="shell pt-6 md:pt-10">
        {/* Header */}
        <header className="border-b border-line pb-8">
          <span className="mb-6 block h-px w-16 bg-heritage" aria-hidden />
          <h1 className="font-[family-name:var(--font-heading)] text-[34px] leading-[1.08] tracking-[-0.025em] md:text-[48px]">
            Privacy <em className="font-normal italic text-heritage">Policy</em>
          </h1>
          <p className="mt-3 text-[13px] text-mute">Last updated: {LAST_UPDATED}</p>

          <div className="mt-6 max-w-[68ch] space-y-4 text-[15px] leading-[1.75] text-ink/75">
            <p>
              This Privacy Policy explains how Royal Spares (&ldquo;Royal Spares&rdquo;, &ldquo;we&rdquo;,
              &ldquo;us&rdquo; or &ldquo;our&rdquo;) collects, uses, stores and shares personal information when you
              visit{" "}
              <a href={SITE} className={link}>
                {SITE}
              </a>
              , create an account, place an order, contact us or otherwise use our website and services.
            </p>
            <p>
              Royal Spares is an independently operated sole proprietorship based in Madurai, Tamil Nadu, India. We
              sell Royal Enfield spare parts and accessories and currently accept orders for delivery within India.
            </p>
            <p>
              Please read this Policy carefully. By using our website or providing information to us, you acknowledge
              that you have read this Policy. Where consent is required by applicable law, we will seek it in the
              manner required by law. This Policy should be read together with our{" "}
              <Link href="/terms" className={link}>
                Terms and Conditions
              </Link>
              ,{" "}
              <Link href="/shipping-policy" className={link}>
                Shipping Policy
              </Link>{" "}
              and{" "}
              <Link href="/return-policy" className={link}>
                Refund/Return Policy
              </Link>
              .
            </p>
          </div>
        </header>

        <div className="mt-8 grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-12">
          {/* Contents */}
          <nav aria-label="Contents" className="lg:sticky lg:top-20 lg:col-span-4 xl:col-span-3">
            <p className="mb-2 text-[11.5px] uppercase tracking-[0.12em] text-mute">Contents</p>
            <ol className="hidden lg:block">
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

          {/* Policy */}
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