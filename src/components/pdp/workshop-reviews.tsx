"use client";
import { Star, UserCheck } from "lucide-react";
import { Part } from "@/lib/data";

// Same token as the rest of the site (--font-heading resolves to Fraunces).
// Full literal so Tailwind picks it up.
const FRAUNCES = "font-[family-name:var(--font-heading),Fraunces,Georgia,serif]";

export function WorkshopReviews({ part }: { part: Part }) {
  const { reviews } = part;

  return (
    <section className="mt-8">
      <div className="rounded-panel border border-line bg-canvas p-4 md:p-6">
        {/* Header */}
        <div className="border-b border-line pb-4">
          <span className="mb-3 block h-px w-12 bg-heritage" aria-hidden />
          <h2
            className={`${FRAUNCES} text-[22px] font-medium leading-tight tracking-[-0.02em] text-ink md:text-[26px]`}
          >
            Verified workshop reviews
          </h2>
          <p className="mt-1.5 max-w-[62ch] text-[13.5px] leading-6 text-mute">
            Real feedback from certified Royal Enfield technicians and verified high-mileage riders.
          </p>
        </div>

        {/* Rating breakdown */}
        <div className="grid grid-cols-1 items-center gap-6 border-b border-line py-6 md:grid-cols-12">
          <div className="flex items-center gap-4 md:col-span-4">
            <span className={`${FRAUNCES} text-[52px] font-medium leading-none tracking-tight text-ink`}>
              {reviews.rating}
            </span>
            <div>
              <div className="flex items-center gap-1 text-amber-500">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className="size-4 fill-amber-500 text-amber-500" strokeWidth={1.5} />
                ))}
              </div>
              <p className="mt-1 text-[12.5px] text-mute">
                Based on {reviews.totalReviews} verified installations
              </p>
            </div>
          </div>

          <div className="space-y-1.5 md:col-span-8">
            {reviews.distribution.map((d) => (
              <div key={d.stars} className="flex items-center gap-3 text-[12.5px] text-mute">
                <span className="w-12 text-right">{d.stars} stars</span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-well">
                  <div
                    className="h-full rounded-full bg-heritage transition-all duration-500"
                    style={{ width: `${d.pct}%` }}
                  />
                </div>
                <span className="w-10">{d.pct}%</span>
              </div>
            ))}
          </div>
        </div>

        {/* Reviews */}
        <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-3">
          {reviews.items.map((rev, idx) => (
            <div key={idx} className="card flex flex-col justify-between p-4">
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-0.5 text-amber-500">
                    {[...Array(rev.rating)].map((_, i) => (
                      <Star key={i} className="size-3.5 fill-amber-500 text-amber-500" strokeWidth={1.5} />
                    ))}
                  </div>
                  <span className="text-[12px] text-mute">{rev.date}</span>
                </div>

                <h4
                  className={`${FRAUNCES} mt-3 line-clamp-2 text-[17px] font-medium leading-snug text-ink`}
                >
                  &ldquo;{rev.headline}&rdquo;
                </h4>

                <p className="mt-2 line-clamp-4 text-[13px] leading-[1.7] text-mute">{rev.content}</p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-line/70 pt-3">
                <div>
                  <p className="flex items-center gap-1.5 text-ink">
                    <UserCheck className="size-3.5 shrink-0 text-stock" strokeWidth={1.5} />
                    <span className={`${FRAUNCES} text-[14.5px] font-medium leading-5`}>{rev.author}</span>
                  </p>
                  <p className="mt-0.5 text-[12px] text-mute">
                    {rev.role} · {rev.city}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}