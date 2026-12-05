"use client";
import { Part } from "@/lib/data";
import { PartOemBadge } from "@/components/ui/part-oem-badge";

export function ProductGallery({ part }: { part: Part }) {
  // One image per product
  const src = part.img || part.gallery?.[0]?.src;

  return (
    <div className="card relative flex aspect-square w-full items-center justify-center overflow-hidden bg-gradient-to-b from-canvas to-well/70 p-4 md:p-8">
      <div className="flex size-full max-h-[420px] max-w-[420px] items-center justify-center">
        {src ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img src={src} alt={part.name} className="max-h-full max-w-full object-contain" />
        ) : (
          <PartOemBadge oem={part.oem} name={part.name} size="pdp" />
        )}
      </div>
    </div>
  );
}