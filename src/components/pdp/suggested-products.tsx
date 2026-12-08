"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { Plus, Check, ArrowRight } from "lucide-react";
import { Part, parts, inr } from "@/lib/data";
import { resolveProductImage } from "@/lib/product-images";
import { useCart } from "@/components/cart";
import { Photo } from "@/components/home/photo";
import { PartOemBadge } from "@/components/ui/part-oem-badge";
import { WishlistButton } from "@/components/wishlist";


export function SuggestedProducts({ currentPart }: { currentPart: Part }) {
  const { add, isInCart } = useCart();
  const [suggested, setSuggested] = useState<Part[]>(() =>
    parts
      .filter((p) => p.id !== currentPart.id)
      .slice(0, 4)
      .map((p) => ({ ...p, img: resolveProductImage(p.name, p.img) }))
  );

  useEffect(() => {
    fetch("/api/parts?limit=12&format=part")
      .then((res) => res.json())
      .then((json) => {
        if (json.data && json.data.length > 0) {
          const candidates = (json.data as Part[])
            .filter((p) => p.id !== currentPart.id)
            .map((p) => ({ ...p, img: resolveProductImage(p.name, p.img) }));
          const filtered = [
            ...candidates.filter((p) => !!p.img),
            ...candidates.filter((p) => !p.img),
          ].slice(0, 4);
          if (filtered.length > 0) {
            setSuggested(filtered);
          }
        }
      })
      .catch(() => {});
  }, [currentPart.id]);

  const handleAdd = (part: Part) => {
    add({
      id: part.id,
      name: part.name,
      price: part.price,
      img: part.img,
      oem: part.oem,
      subtext: part.fits,
    });
  };

  return (
    <section className="mt-8 rounded-panel border border-line bg-canvas p-4 md:p-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-2 border-b border-line pb-4 sm:flex-row sm:items-end">
        <div>
          <span className="mb-3 block h-px w-12 bg-heritage" aria-hidden />
          <h2
            className="text-[22px] font-medium --font-fraunces leading-tight tracking-[-0.02em] text-ink md:text-[26px]"
          >
            Suggested products
          </h2>
          <p className="mt-1.5 max-w-[62ch] text-[13.5px] leading-6 text-mute">
            Genuine Royal Enfield components and consumables frequently paired with this assembly.
          </p>
        </div>
        <Link
          href="/categories"
          className="link-action shrink-0 self-start text-[13px] sm:self-auto"
        >
          <span>Browse all parts</span>
          <ArrowRight className="size-3.5" strokeWidth={1.5} />
        </Link>
      </div>

      {/* Grid */}
      <div className="mt-5 grid grid-cols-2 gap-2.5 md:grid-cols-4 lg:gap-3">
        {suggested.map((p) => {
          const isAdded = isInCart(p.id);
          return (
            <article
              key={p.id}
              className="card card-hover group flex flex-col justify-between p-2.5 lg:p-3"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <Link
                    href={`/parts/${p.id}`}
                    className="min-w-0 truncate text-[11.5px] font-semibold text-mute transition-colors hover:text-ink"
                  >
                    #{p.oem}
                  </Link>
                  <WishlistButton productId={p.id} size="sm" />
                </div>

                <Link
                  href={`/parts/${p.id}`}
                  className="mt-2 block overflow-hidden rounded-control bg-white p-1"
                >
                  {p.img ? (
                    <Photo
                      src={p.img}
                      alt={p.name}
                      className="aspect-square rounded-control lg:aspect-[4/3]"
                      fit="contain"
                    />
                  ) : (
                    <div className="aspect-square lg:aspect-[4/3]">
                      <PartOemBadge oem={p.oem} name={p.name} />
                    </div>
                  )}
                </Link>

                <Link href={`/parts/${p.id}`} className="mt-2.5 block">
                  <h3 className="line-clamp-2 text-[13.5px] font-medium leading-snug text-ink lg:text-[14px]">
                    {p.name}
                  </h3>
                </Link>

                <p className="mt-1 line-clamp-1 text-[12px] text-mute">{p.fits}</p>
              </div>

              <div className="mt-3 flex items-end justify-between gap-2 border-t border-line/70 pt-3">
                <div>
                  <span className="block font-sans text-[16px] font-bold leading-5 tracking-tight text-ink lg:text-[17px]">
                    {inr(p.price)}
                  </span>
                  <span className="text-[11px] text-mute">Incl. GST</span>
                </div>

                <button
                  onClick={() => handleAdd(p)}
                  className={`btn-add shrink-0 cursor-pointer transition-colors ${
                    isAdded ? "border-stock bg-stock text-white hover:bg-stock/90" : ""
                  }`}
                  aria-label={`Add ${p.name} to bag`}
                >
                  {isAdded ? (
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
    </section>
  );
}