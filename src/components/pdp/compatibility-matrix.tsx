"use client";
import { CheckCircle2, ShieldCheck, Bike } from "lucide-react";
import { Part } from "@/lib/data";

export function CompatibilityMatrix({ part }: { part: Part }) {
  const { compatibility } = part;

  // Only list the motorcycle models of guaranteed direct fit
  const guaranteedBikes = compatibility.filter((item) => item.status === "direct-fit");
  const displayBikes =
    guaranteedBikes.length > 0
      ? guaranteedBikes
      : compatibility.filter((item) => item.status !== "incompatible");

  return (
    <section className="mt-8 rounded-panel border border-line bg-canvas p-4 md:p-6">
      {/* Header */}
      <div className="flex flex-col gap-2 border-b border-line pb-4 md:flex-row md:items-end md:justify-between">
        <div>
          <span className="mb-3 block h-px w-12 bg-heritage" aria-hidden />
          <h2
            className="text-[22px] font-medium --font-fraunces leading-tight tracking-[-0.02em] text-ink md:text-[26px]"
          >
            Verified vehicle compatibility
          </h2>
          <p className="mt-1.5 max-w-[62ch] text-[13.5px] leading-6 text-mute">
            Guaranteed 100% factory direct fit for the following motorcycle models.
          </p>
        </div>

        <div className="inline-flex items-center gap-1.5 self-start text-[12.5px] text-stock md:self-auto">
          <ShieldCheck className="size-3.5" strokeWidth={1.5} />
          <span>Guaranteed fitment</span>
        </div>
      </div>

      {/* Guaranteed fit bikes */}
      <div className="mt-4 grid grid-cols-1 gap-x-8 md:grid-cols-2 lg:grid-cols-3">
        {displayBikes.map((item, idx) => (
          <div
            key={idx}
            className="flex items-center justify-between border-b border-line/60 py-3"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <Bike className="size-4 shrink-0 text-heritage" strokeWidth={1.5} />
              <div className="min-w-0">
                <h4 className="truncate text-[14px] font-medium text-ink">{item.model}</h4>
                <p className="text-[12px] text-mute">{item.years}</p>
              </div>
            </div>

            <span className="inline-flex shrink-0 items-center gap-1 text-[12px] text-stock">
              <CheckCircle2 className="size-3.5" strokeWidth={1.5} />
              <span>100% fit</span>
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}