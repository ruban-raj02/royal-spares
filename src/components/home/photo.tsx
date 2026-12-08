"use client";
import { useState } from "react";
import { ImageIcon } from "lucide-react";

/** Neutral well with the photo on top. Shows fallback icon only if image fails to load. */
export function Photo({
  src,
  alt,
  className = "",
  fit = "cover",
  priority = false,
}: {
  src: string;
  alt: string;
  className?: string;
  fit?: "cover" | "contain";
  priority?: boolean;
}) {
  const [failed, setFailed] = useState(false);

  return (
    <div className={`relative overflow-hidden ${fit === "cover" ? "bg-well" : "bg-white"} ${className}`}>
      {failed ? (
        <div className="absolute inset-0 grid place-items-center text-line">
          <ImageIcon className="size-8 opacity-40" aria-hidden />
        </div>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={alt}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          fetchPriority={priority ? "high" : "auto"}
          onError={() => setFailed(true)}
          className={`absolute inset-0 size-full ${
            fit === "cover" ? "object-cover" : "object-contain scale-[1.12]"
          }`}
        />
      )}
    </div>
  );
}
