import { Package, ShieldCheck } from "lucide-react";

interface PartOemBadgeProps {
  oem?: string;
  name?: string;
  className?: string;
  size?: "sm" | "md" | "lg" | "pdp";
}

export function PartOemBadge({
  oem,
  name,
  className = "",
  size = "md",
}: PartOemBadgeProps) {
  const displayOem = oem ? oem.replace(/\s+/g, "") : "GENUINE-OEM";

  if (size === "sm") {
    return (
      <div
        className={`size-full flex flex-col items-center justify-center bg-well/80 rounded-lg p-1 text-center select-none ${className}`}
      >
        {/* <Package className="size-3.5 text-heritage/80 shrink-0" /> */}
        <span className="font-mono text-[8px] font-bold text-ink mt-0.5 truncate max-w-full">
          #{displayOem}
        </span>
      </div>
    );
  }

  if (size === "pdp") {
    return (
      <div
        className={`w-full aspect-[4/3] flex flex-col items-center justify-center bg-gradient-to-br from-well via-canvas to-well border border-line rounded-2xl p-6 text-center select-none relative overflow-hidden ${className}`}
      >
        <div className="absolute inset-0 bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] [background-size:16px_16px] dark:bg-[radial-gradient(#27272a_1px,transparent_1px)] opacity-50" />
        <div className="relative z-10 flex flex-col items-center space-y-3">
          <div className="size-16 rounded-2xl bg-heritage/10 border border-heritage/20 flex items-center justify-center text-heritage shadow-inner">
            <Package className="size-8" />
          </div>
          <div>
            {/* <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-stock bg-stock/10 px-2.5 py-0.5 rounded-full mb-1.5">
              <ShieldCheck className="size-3" /> Genuine Factory Component
            </span> */}
            <p className="font-mono text-xl sm:text-2xl font-extrabold tracking-tight text-ink mt-1">
              OEM #{displayOem}
            </p>
            {name && (
              <p className="text-xs text-mute max-w-xs mx-auto line-clamp-1 mt-1 font-medium">
                {name}
              </p>
            )}
          </div>
          <div className="text-[10px] text-mute font-mono uppercase tracking-wider border-t border-line/60 pt-2 px-4">
            Official Technical Specification · Photo In Progress
          </div>
        </div>
      </div>
    );
  }

  // Default "md" / "lg" for product cards in catalog & grid
  return (
    <div
      className={`size-full flex flex-col items-center justify-center bg-gradient-to-b from-well/60 via-canvas to-well/80 border border-line/0 rounded-xl p-3 text-center select-none relative overflow-hidden ${className}`}
    >
      {/* <div className="size-9 rounded-lg bg-heritage/10 border border-heritage/20 flex items-center justify-center text-heritage mb-2">
        <Package className="size-4.5" />
      </div> */}
      {/* <span className="text-[9px] font-mono uppercase tracking-widest text-mute">
        ROYAL ENFIELD OEM
      </span> */}
      <p className="font-mono text-[12px] sm:text-[13px] font-bold text-ink truncate max-w-full mt-0.5 px-1">
        #{displayOem}
      </p>
      {/* <span className="text-[9px] text-stock font-medium mt-1 inline-flex items-center gap-0.5">
        <ShieldCheck className="size-2.5" /> Factory Sealed
      </span> */}
    </div>
  );
}

