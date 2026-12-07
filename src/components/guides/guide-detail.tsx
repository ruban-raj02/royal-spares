"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import {
  Share2,
  Check,
  Plus,
  ShoppingBag,
  ArrowRight,
  ChevronDown,
  Clock,
  AlertTriangle,
  Wrench,
  RotateCcw,
} from "lucide-react";
import { useCart } from "@/components/cart";
import { PartOemBadge } from "@/components/ui/part-oem-badge";
import { inr } from "@/lib/data";

/* -------------------------------------------------------------------------- */
/* API                                                                         */
/* -------------------------------------------------------------------------- */

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ??
  "https://royal-spares.rubanraj112002.workers.dev";

/**
 * Product IDs shown in the "Parts for this service" section.
 * Only p182 (air filter) is confirmed. Replace/add the IDs for the oil
 * filter, drain bolt, valve cover gasket and spark plug from your catalogue.
 * IDs that fail to load are skipped, so a wrong ID never breaks the page.
 */
const GUIDE_PRODUCT_IDS = ["p182"];

type ApiProduct = {
  id: string;
  oem_ref: string;
  name: string;
  subtitle?: string;
  description?: string;
  fitment?: { headline?: string; guaranteed?: boolean };
  pricing: {
    mrp: number;
    price: number;
    discountPercentage?: number;
  };
  images?: Array<string | { url?: string; src?: string }>;
};

function firstImage(p: ApiProduct): string {
  const first = p.images?.[0];
  if (!first) return "";
  return typeof first === "string" ? first : first.url ?? first.src ?? "";
}

async function fetchProduct(id: string, signal: AbortSignal): Promise<ApiProduct> {
  const res = await fetch(`${API_BASE}/products/${id}`, { signal });
  if (!res.ok) throw new Error(`${id}: ${res.status}`);
  return res.json();
}

/* -------------------------------------------------------------------------- */
/* Static content                                                              */
/* -------------------------------------------------------------------------- */

const fraunces = { fontFamily: "var(--font-fraunces), Georgia, serif" } as const;

const toc = [
  { id: "overview", label: "Overview" },
  { id: "uce-vs-j", label: "UCE vs J-Series" },
  { id: "oil", label: "Oil circuit" },
  { id: "valves", label: "Valve clearances" },
  { id: "parts", label: "Parts for this service" },
  { id: "torque", label: "Torque values" },
  { id: "diagnosis", label: "Tappet noise vs piston slap" },
  { id: "related", label: "Related guides" },
];

const comparison = [
  ["Valvetrain", "Pushrod OHV", "Chain-driven SOHC, roller rockers"],
  ["Bore × stroke", "70 × 90 mm", "72 × 85.8 mm"],
  ["Compression ratio", "8.5 : 1", "9.5 : 1"],
  ["Power", "19.1 bhp @ 5,250 rpm", "20.2 bhp @ 6,100 rpm"],
  ["Torque", "28 N·m @ 4,000 rpm", "27 N·m @ 4,000 rpm"],
  ["Engine oil", "2.75 L, 15W-50", "1.70 L, 15W-50 (JASO MA2)"],
  ["Balancer", "None", "Gear-driven primary balance shaft"],
];

const torques = [
  { part: "Cylinder head flange", value: "48 N·m", note: "Cross pattern, two stages: 25 then 48 N·m" },
  { part: "Oil sump drain bolt", value: "15 N·m", note: "Always fit a new copper washer" },
  { part: "Spark plug", value: "20 N·m", note: "Thread in by hand first" },
  { part: "Tappet locknut", value: "14 N·m", note: "Hold the adjuster while tightening" },
];

const related = [
  {
    tag: "Chassis · 7 min",
    title: "Drive chain tensioning and master link replacement",
    text: "Setting slack and checking sprocket alignment.",
  },
  {
    tag: "Brakes · 9 min",
    title: "Caliper bleeding and DOT 4 fluid change",
    text: "Bleeding order, guide pin torque and ABS notes.",
  },
  {
    tag: "Electrical · 11 min",
    title: "Stator and regulator testing",
    text: "Multimeter checks on the charging circuit.",
  },
];

/* -------------------------------------------------------------------------- */
/* Small pieces                                                                */
/* -------------------------------------------------------------------------- */

function SectionHead({
  id,
  title,
  intro,
}: {
  id: string;
  title: string;
  intro?: string;
}) {
  return (
    <div className="border-b border-line pb-3">
      <h2
        id={id}
        style={fraunces}
        className="scroll-mt-24 text-[22px] font-medium tracking-[-0.01em] text-ink md:text-[26px]"
      >
        {title}
      </h2>
      {intro && <p className="mt-1.5 max-w-[62ch] text-[13.5px] leading-6 text-mute">{intro}</p>}
    </div>
  );
}

function Note({
  tone,
  title,
  children,
}: {
  tone: "info" | "warn";
  title: string;
  children: React.ReactNode;
}) {
  const warn = tone === "warn";
  const Icon = warn ? AlertTriangle : Wrench;
  return (
    <div
      className={`flex items-start gap-3 rounded-control border p-3.5 ${
        warn ? "border-danger/30 bg-danger/5" : "border-heritage/30 bg-heritage/5"
      }`}
    >
      <Icon
        className={`mt-0.5 size-4 shrink-0 ${warn ? "text-danger" : "text-heritage"}`}
        strokeWidth={1.5}
      />
      <div>
        <p className={`text-[13px] font-medium ${warn ? "text-danger" : "text-ink"}`}>{title}</p>
        <p className="mt-1 text-[13px] leading-6 text-ink/75">{children}</p>
      </div>
    </div>
  );
}

function PartCardSkeleton() {
  return (
    <div className="card animate-pulse p-3" aria-hidden>
      <div className="h-3 w-20 rounded bg-well" />
      <div className="mt-3 aspect-[4/3] rounded-control bg-well" />
      <div className="mt-3 h-4 w-3/4 rounded bg-well" />
      <div className="mt-2 h-3 w-1/2 rounded bg-well" />
      <div className="mt-4 h-8 rounded bg-well" />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Component                                                                   */
/* -------------------------------------------------------------------------- */

export function GuideDetail() {
  const { add, isInCart, setIsOpen } = useCart();

  const [active, setActive] = useState(toc[0].id);
  const [tocOpen, setTocOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const [parts, setParts] = useState<ApiProduct[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [attempt, setAttempt] = useState(0);

  /* Load products from the API */
  useEffect(() => {
    const ctrl = new AbortController();
    setStatus("loading");

    Promise.allSettled(GUIDE_PRODUCT_IDS.map((id) => fetchProduct(id, ctrl.signal))).then(
      (results) => {
        if (ctrl.signal.aborted) return;
        const ok = results
          .filter((r): r is PromiseFulfilledResult<ApiProduct> => r.status === "fulfilled")
          .map((r) => r.value);
        setParts(ok);
        setStatus(ok.length > 0 ? "ready" : "error");
      }
    );

    return () => ctrl.abort();
  }, [attempt]);

  /* Highlight current section in the index */
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id);
      },
      { rootMargin: "-20% 0px -65% 0px" }
    );
    toc.forEach((t) => {
      const el = document.getElementById(t.id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, []);

  const share = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  const addPart = useCallback(
    (p: ApiProduct) =>
      add({
        id: p.id,
        name: p.name,
        price: p.pricing.price,
        img: firstImage(p),
        oem: p.oem_ref,
      }),
    [add]
  );

  /* Bundle totals come from live prices, not hardcoded numbers */
  const bundle = useMemo(() => {
    const price = parts.reduce((s, p) => s + p.pricing.price, 0);
    const mrp = parts.reduce((s, p) => s + p.pricing.mrp, 0);
    return { price, mrp, save: mrp - price };
  }, [parts]);

  const addAll = () => {
    parts.forEach(addPart);
    setIsOpen(true);
  };

  const showBundle = status === "ready" && parts.length > 1;

  return (
    <article className="min-h-screen bg-offset text-ink">
      {/* Header */}
      <header className="border-b border-line bg-canvas">
        <div className="shell py-8 lg:py-12">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[12.5px] text-mute">
              Technical guide <span className="mx-1.5 text-line">·</span> J-Series 349 cc
            </p>
            <button
              onClick={share}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-control border border-line bg-canvas px-3 text-[13px] text-mute transition-colors hover:border-ink hover:text-ink"
            >
              {copied ? (
                <>
                  <Check className="size-3.5 text-stock" strokeWidth={1.5} /> Link copied
                </>
              ) : (
                <>
                  <Share2 className="size-3.5" strokeWidth={1.5} /> Share
                </>
              )}
            </button>
          </div>

          <span className="mb-4 mt-6 block h-px w-12 bg-heritage" aria-hidden />
          <h1
            style={fraunces}
            className="max-w-3xl text-balance text-[30px] font-medium leading-[1.12] tracking-[-0.02em] md:text-[42px]"
          >
            J-Series 349 cc engine: oil circuit, valve clearances and torque values
          </h1>
          <p className="mt-3 max-w-[62ch] text-[15px] leading-[1.7] text-ink/70">
            What changed from the UCE engine, how the oil circuit works, how to check valve
            clearance, and the parts you need for a 10,000 km service.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line pt-4 text-[13px] text-mute">
            <span>
              By <span className="text-ink">Ruban Raj</span>
            </span>
            <span className="flex items-center gap-1.5">
              <Clock className="size-3.5 text-heritage" strokeWidth={1.5} /> 8 min read
            </span>
            <span>Classic 350 · Hunter 350 · Meteor 350 · Bullet 350</span>
          </div>
        </div>
      </header>

      {/* Mobile index */}
      <div className="sticky top-14 z-30 border-b border-line bg-canvas/95 px-4 py-2.5 backdrop-blur lg:hidden">
        <button
          onClick={() => setTocOpen((o) => !o)}
          aria-expanded={tocOpen}
          className="flex w-full cursor-pointer items-center justify-between text-[13px] text-ink"
        >
          <span>
            In this guide:{" "}
            <span className="text-mute">{toc.find((t) => t.id === active)?.label}</span>
          </span>
          <ChevronDown
            className={`size-4 text-mute transition-transform ${tocOpen ? "rotate-180" : ""}`}
            strokeWidth={1.5}
          />
        </button>
        {tocOpen && (
          <nav className="mt-2 space-y-0.5 border-t border-line pt-2">
            {toc.map((t) => (
              <a
                key={t.id}
                href={`#${t.id}`}
                onClick={() => setTocOpen(false)}
                className={`block rounded-control px-2.5 py-1.5 text-[13px] ${
                  active === t.id ? "bg-heritage/10 text-ink" : "text-mute hover:text-ink"
                }`}
              >
                {t.label}
              </a>
            ))}
          </nav>
        )}
      </div>

      <div className="shell py-10 pb-28 lg:py-14 lg:pb-14">
        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 xl:gap-14">
          {/* Desktop index */}
          <aside className="sticky top-20 hidden lg:col-span-3 lg:block">
            <p className="mb-3 text-[12px] font-medium uppercase tracking-wide text-mute">
              In this guide
            </p>
            <nav className="border-l border-line">
              {toc.map((t) => (
                <a
                  key={t.id}
                  href={`#${t.id}`}
                  className={`-ml-px block border-l-2 py-1.5 pl-3 text-[13.5px] transition-colors ${
                    active === t.id
                      ? "border-heritage font-medium text-ink"
                      : "border-transparent text-mute hover:text-ink"
                  }`}
                >
                  {t.label}
                </a>
              ))}
            </nav>
          </aside>

          <main className="space-y-14 lg:col-span-9">
            {/* Overview */}
            <section className="space-y-4">
              <SectionHead id="overview" title="Overview" />
              <div className="max-w-[68ch] space-y-3 text-[15px] leading-[1.75] text-ink/85">
                <p>
                  The J-Series replaced the pushrod UCE engine with a chain-driven single
                  overhead camshaft acting on roller rockers. It also added a gear-driven balance
                  shaft ahead of the crankshaft, which is why the engine feels smoother at
                  higher revs than the older long-stroke motor.
                </p>
                <p>
                  The two engines share almost nothing at the part level. Filters, gaskets,
                  sprockets and the spark plug are different, so always match parts to the engine
                  and not just to the model name.
                </p>
              </div>
              <Note tone="info" title="Crankcase sealing">
                Use the factory-specified liquid gasket on the crankcase mating faces and follow
                the tightening sequence in the workshop manual. Do not substitute a paper gasket.
              </Note>
            </section>

            {/* Comparison */}
            <section className="space-y-4">
              <SectionHead
                id="uce-vs-j"
                title="UCE vs J-Series"
                intro="Parts from the older pushrod engine will not fit the J-Series."
              />
              <div className="overflow-x-auto rounded-card border border-line bg-canvas">
                <table className="w-full min-w-[520px] border-collapse text-left text-[13.5px]">
                  <thead>
                    <tr className="border-b border-line bg-well text-[12.5px] text-mute">
                      <th className="p-3 pl-4 font-medium"> </th>
                      <th className="p-3 font-medium">UCE 350</th>
                      <th className="p-3 pr-4 font-medium text-ink">J-Series 349</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {comparison.map(([spec, uce, j]) => (
                      <tr key={spec}>
                        <td className="p-3 pl-4 text-mute">{spec}</td>
                        <td className="p-3 text-ink/80">{uce}</td>
                        <td className="p-3 pr-4 text-ink">{j}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Oil circuit */}
            <section className="space-y-4">
              <SectionHead id="oil" title="Oil circuit" />
              <div className="max-w-[68ch] space-y-3 text-[15px] leading-[1.75] text-ink/85">
                <p>
                  Oil is drawn from the sump through a wire strainer by the gear-driven pump,
                  pushed through the filter, then routed to the crankshaft, the valvetrain and
                  the piston cooling jet.
                </p>
              </div>
              <ol className="grid gap-3 md:grid-cols-3">
                {[
                  ["Strainer and pump", "The sump strainer catches large debris before the pump."],
                  ["Filter", "The cartridge removes fine particles before oil reaches the galleries."],
                  ["Cooling jet", "A jet sprays the underside of the piston crown."],
                ].map(([t, d], i) => (
                  <li key={t} className="card p-4">
                    <span className="text-[12px] text-heritage">Step {i + 1}</span>
                    <p className="mt-1 text-[14.5px] font-medium">{t}</p>
                    <p className="mt-1 text-[13px] leading-6 text-mute">{d}</p>
                  </li>
                ))}
              </ol>
              <Note tone="warn" title="Replace the drain washer every time">
                The drain bolt seals on a copper crush washer. A flattened washer reseals badly and
                over-tightening it to compensate can damage the sump threads.
              </Note>
            </section>

            {/* Valve clearances */}
            <section className="space-y-4">
              <SectionHead
                id="valves"
                title="Valve clearances"
                intro="Check at each 10,000 km service, with the engine cold."
              />
              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  { label: "Intake", value: "0.08" },
                  { label: "Exhaust", value: "0.24" },
                ].map((v) => (
                  <div key={v.label} className="card p-5">
                    <p className="text-[13px] text-mute">{v.label} valve</p>
                    <p className="mt-2 text-ink">
                      <span style={fraunces} className="text-[38px] leading-none">
                        {v.value}
                      </span>{" "}
                      <span className="text-[14px] text-mute">mm ± 0.02</span>
                    </p>
                  </div>
                ))}
              </div>
              <ol className="max-w-[68ch] list-decimal space-y-2.5 pl-5 text-[14.5px] leading-7 text-ink/85 marker:text-mute">
                <li>Rotate the engine until the T mark on the rotor lines up with the crankcase notch.</li>
                <li>Confirm both rockers have play. If they are tight, turn the engine one full revolution and realign.</li>
                <li>Slide the feeler gauge between the rocker pad and valve stem. It should drag slightly.</li>
                <li>Tighten the locknut to 14 N·m while holding the adjuster, then check the gap again.</li>
              </ol>
              <p className="text-[13px] text-mute">
                Confirm the figures against the workshop manual for your model year before adjusting.
              </p>
            </section>

            {/* Parts from API */}
            <section className="space-y-4">
              <SectionHead
                id="parts"
                title="Parts for this service"
                intro="Live prices and stock from our catalogue."
              />

              {status === "loading" && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {GUIDE_PRODUCT_IDS.slice(0, 4).map((id) => (
                    <PartCardSkeleton key={id} />
                  ))}
                </div>
              )}

              {status === "error" && (
                <div className="rounded-card border border-line bg-canvas p-8 text-center">
                  <p style={fraunces} className="text-[19px] font-medium">
                    Couldn&rsquo;t load parts
                  </p>
                  <p className="mt-1 text-[13.5px] text-mute">Check your connection and try again.</p>
                  <button
                    onClick={() => setAttempt((n) => n + 1)}
                    className="btn-secondary mt-4 inline-flex h-10 cursor-pointer items-center gap-1.5 px-4 text-[13px]"
                  >
                    <RotateCcw className="size-3.5" strokeWidth={1.5} /> Retry
                  </button>
                </div>
              )}

              {status === "ready" && (
                <>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {parts.map((p) => {
                      const inCart = isInCart(p.id);
                      const img = firstImage(p);
                      const off = p.pricing.discountPercentage ?? 0;
                      return (
                        <article key={p.id} className="card card-hover flex flex-col p-3">
                          <Link
                            href={`/parts/${p.id}`}
                            className="text-[12px] font-semibold text-mute transition-colors hover:text-ink"
                          >
                            #{p.oem_ref}
                          </Link>

                          <Link
                            href={`/parts/${p.id}`}
                            className="mt-2.5 flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-control bg-gradient-to-b from-canvas to-well/70 p-2"
                          >
                            {img ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={img} alt={p.name} className="h-full w-full object-contain" />
                            ) : (
                              <PartOemBadge oem={p.oem_ref} name={p.name} />
                            )}
                          </Link>

                          <Link href={`/parts/${p.id}`} className="mt-3 block">
                            <h3 className="line-clamp-2 text-[14.5px] font-medium leading-5">
                              {p.name}
                            </h3>
                          </Link>
                          {p.fitment?.headline && (
                            <p className="mt-2 flex items-start gap-1 text-[12px] text-stock">
                              <Check className="mt-0.5 size-3.5 shrink-0" strokeWidth={1.75} />
                              <span>{p.fitment.headline}</span>
                            </p>
                          )}

                          <div className="mt-auto flex items-end justify-between gap-3 border-t border-line/70 pt-3">
                            <div>
                              <span className="block font-sans text-[20px] font-bold leading-6">
                                {inr(p.pricing.price)}
                              </span>
                              {p.pricing.mrp > p.pricing.price && (
                                <p className="mt-0.5 flex items-baseline gap-2 text-[12px]">
                                  <span className="font-sans font-bold text-mute line-through">
                                    {inr(p.pricing.mrp)}
                                  </span>
                                  {off > 0 && <span className="text-stock">{off}% off</span>}
                                </p>
                              )}
                            </div>
                            <button
                              onClick={() => addPart(p)}
                              aria-label={`Add ${p.name} to bag`}
                              className={`btn-add shrink-0 cursor-pointer transition-colors ${
                                inCart ? "border-stock bg-stock text-white hover:bg-stock/90" : ""
                              }`}
                            >
                              {inCart ? (
                                <>
                                  <Check className="size-3.5" />
                                  <span>Added</span>
                                </>
                              ) : (
                                <>
                                  <Plus className="size-3.5" />
                                  <span>Add</span>
                                </>
                              )}
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>

                  {showBundle && (
                    <div className="flex flex-col justify-between gap-4 rounded-card border border-line bg-canvas p-4 sm:flex-row sm:items-center sm:p-5">
                      <div>
                        <p style={fraunces} className="text-[18px] font-medium">
                          All {parts.length} parts together
                        </p>
                        {bundle.save > 0 && (
                          <p className="mt-0.5 text-[13px] text-stock">
                            You save{" "}
                            <span className="font-sans font-bold">{inr(bundle.save)}</span> on MRP
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="text-right">
                          <span className="block font-sans text-[20px] font-bold leading-6">
                            {inr(bundle.price)}
                          </span>
                          {bundle.mrp > bundle.price && (
                            <span className="font-sans text-[12px] font-bold text-mute line-through">
                              {inr(bundle.mrp)}
                            </span>
                          )}
                        </div>
                        <button
                          onClick={addAll}
                          className="btn-primary inline-flex h-10 cursor-pointer items-center gap-1.5 px-5 text-[13px]"
                        >
                          <ShoppingBag className="size-4" strokeWidth={1.5} />
                          Add all to bag
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </section>

            {/* Torque */}
            <section className="space-y-4">
              <SectionHead
                id="torque"
                title="Torque values"
                intro="Use a calibrated torque wrench."
              />
              <div className="divide-y divide-line rounded-card border border-line bg-canvas">
                {torques.map((t) => (
                  <div
                    key={t.part}
                    className="flex items-center justify-between gap-4 px-4 py-3.5"
                  >
                    <div className="min-w-0">
                      <p className="text-[14px] font-medium">{t.part}</p>
                      <p className="mt-0.5 text-[12.5px] text-mute">{t.note}</p>
                    </div>
                    <span style={fraunces} className="shrink-0 text-[22px]">
                      {t.value}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            {/* Diagnosis */}
            <section className="space-y-4">
              <SectionHead
                id="diagnosis"
                title="Tappet noise vs piston slap"
                intro="Diagnose with the engine at normal operating temperature."
              />
              <div className="grid gap-3 md:grid-cols-2">
                {[
                  {
                    title: "Tappet tick",
                    rows: [
                      ["Sound", "Light, fast metallic tapping from the head cover"],
                      ["When", "Stays the same hot or cold"],
                      ["Fix", "Check clearance and re-adjust"],
                    ],
                  },
                  {
                    title: "Piston slap",
                    rows: [
                      ["Sound", "Dull knock from the lower cylinder"],
                      ["When", "Cold start only, fades as the engine warms"],
                      ["Fix", "Usually normal. If it persists hot, inspect the bore"],
                    ],
                  },
                ].map((c) => (
                  <div key={c.title} className="card p-5">
                    <h3 className="text-[15px] font-medium">{c.title}</h3>
                    <dl className="mt-3 space-y-2.5 text-[13px]">
                      {c.rows.map(([k, v]) => (
                        <div key={k} className="flex gap-3">
                          <dt className="w-12 shrink-0 text-mute">{k}</dt>
                          <dd className="text-ink/85">{v}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                ))}
              </div>
            </section>

            {/* Related */}
            <section className="space-y-4">
              <div className="flex items-end justify-between">
                <SectionHead id="related" title="Related guides" />
              </div>
              <div className="grid gap-3 md:grid-cols-3">
                {related.map((r) => (
                  <Link
                    key={r.title}
                    href="/guides"
                    className="card card-hover group flex flex-col p-4"
                  >
                    <span className="text-[12px] text-mute">{r.tag}</span>
                    <h3 className="mt-2 text-[14.5px] font-medium leading-5 transition-colors group-hover:text-heritage">
                      {r.title}
                    </h3>
                    <p className="mt-1 text-[13px] leading-6 text-mute">{r.text}</p>
                  </Link>
                ))}
              </div>
              <Link href="/guides" className="link-action inline-flex items-center gap-1 text-[13px]">
                All guides <ArrowRight className="size-3.5" strokeWidth={1.5} />
              </Link>
            </section>
          </main>
        </div>
      </div>

      {/* Mobile bundle bar */}
      {showBundle && (
        <div className="fixed inset-x-0 bottom-16 z-40 border-t border-line bg-canvas/95 px-4 py-3 backdrop-blur lg:hidden">
          <div className="flex items-center justify-between gap-3">
            <div>
              <span className="block text-[12px] text-mute">{parts.length} parts</span>
              <span className="font-sans text-[17px] font-bold">{inr(bundle.price)}</span>
            </div>
            <button
              onClick={addAll}
              className="btn-primary inline-flex h-10 cursor-pointer items-center gap-1.5 px-4 text-[13px]"
            >
              <ShoppingBag className="size-4" strokeWidth={1.5} />
              Add all to bag
            </button>
          </div>
        </div>
      )}
    </article>
  );
}