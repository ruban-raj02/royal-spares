"use client";
import { useId, type ReactNode } from "react";

/* ------------------------------------------------------------------ */
/* Section artwork v3: header strips                                   */
/*                                                                     */
/* The cards and photos are opaque and fill the width, so art behind   */
/* them is never seen. The one reliably empty area is the header row:  */
/* between the title block and the "View all" link. Each strip is a    */
/* wide, short engraved drawing (600 x 140) built for that slot. The   */
/* strong end is on the right, next to the link, and it dissolves to   */
/* the left so it never fights the title.                              */
/*                                                                     */
/*   EngineStrip       exploded engine on a horizontal axis            */
/*   DrivetrainStrip   chain drive, bearing and bolt                   */
/*   GaugeStrip        dial, ring spanner and a steel rule             */
/* ------------------------------------------------------------------ */

const f = (n: number) => n.toFixed(2);
const pt = (r: number, deg: number): [number, number] => {
  const a = (deg * Math.PI) / 180;
  return [r * Math.cos(a), r * Math.sin(a)];
};
const arcPath = (r: number, a0: number, a1: number) => {
  const [x0, y0] = pt(r, a0);
  const [x1, y1] = pt(r, a1);
  return `M${f(x0)} ${f(y0)}A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${f(x1)} ${f(y1)}`;
};
const toothRing = (n: number, r1: number, r2: number) => {
  const s = 360 / n;
  let d = "";
  for (let i = 0; i < n; i++) {
    const a = i * s;
    const p = [pt(r1, a - 0.36 * s), pt(r2, a - 0.2 * s), pt(r2, a + 0.2 * s), pt(r1, a + 0.36 * s)];
    d += `${i === 0 ? "M" : "L"}${f(p[0][0])} ${f(p[0][1])}L${f(p[1][0])} ${f(p[1][1])}L${f(p[2][0])} ${f(p[2][1])}L${f(p[3][0])} ${f(p[3][1])}`;
  }
  return d + "Z";
};

const useUid = () => useId().replace(/[^a-zA-Z0-9]/g, "");

const hair = (id: string, w = 1) => ({
  fill: "none",
  stroke: `url(#${id})`,
  strokeWidth: w,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
});

const serifFamily = "Georgia, serif";
const labelCls = "fill-current text-mute";

/* ---------- gradients ---------- */

function Lin({
  id, x1, y1, x2, y2, tone = "text-ink", from = 0.9, to = 0.05,
}: {
  id: string; x1: number; y1: number; x2: number; y2: number; tone?: string; from?: number; to?: number;
}) {
  return (
    <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={x1} y1={y1} x2={x2} y2={y2} className={tone}>
      <stop offset="0" stopColor="currentColor" stopOpacity={from} />
      <stop offset="1" stopColor="currentColor" stopOpacity={to} />
    </linearGradient>
  );
}

function Rad({
  id, r = 150, tone = "text-ink", from = 0.95, to = 0.1,
}: {
  id: string; r?: number; tone?: string; from?: number; to?: number;
}) {
  return (
    <radialGradient id={id} gradientUnits="userSpaceOnUse" cx={0} cy={0} r={r} className={tone}>
      <stop offset="0" stopColor="currentColor" stopOpacity={from} />
      <stop offset="1" stopColor="currentColor" stopOpacity={to} />
    </radialGradient>
  );
}

function Tones({
  p, x1, y1, x2, y2, to = 0.05,
}: {
  p: string; x1: number; y1: number; x2: number; y2: number; to?: number;
}) {
  return (
    <>
      <Lin id={`${p}-ink`} x1={x1} y1={y1} x2={x2} y2={y2} to={to} />
      <Lin id={`${p}-brass`} x1={x1} y1={y1} x2={x2} y2={y2} tone="text-heritage" from={1} to={to} />
      <Lin id={`${p}-fill`} x1={x1} y1={y1} x2={x2} y2={y2} tone="text-heritage" from={0.2} to={0} />
    </>
  );
}

function RadTones({ p, r = 70 }: { p: string; r?: number }) {
  return (
    <>
      <Rad id={`${p}-ink`} r={r} />
      <Rad id={`${p}-brass`} r={r} tone="text-heritage" from={1} />
      <Rad id={`${p}-fill`} r={r} tone="text-heritage" from={0.2} to={0.02} />
    </>
  );
}

/* ---------- drafting furniture ---------- */

function DimH({ id, x1, x2, y, label }: { id: string; x1: number; x2: number; y: number; label: string }) {
  return (
    <g>
      <path
        {...hair(id, 0.8)}
        d={`M${x1} ${y}H${x2}M${x1 + 7} ${y - 2.8}L${x1} ${y}L${x1 + 7} ${y + 2.8}M${x2 - 7} ${y - 2.8}L${x2} ${y}L${x2 - 7} ${y + 2.8}`}
      />
      <text x={(x1 + x2) / 2} y={y - 5} textAnchor="middle" fontSize="9" fontFamily={serifFamily} fontStyle="italic" className={labelCls}>
        {label}
      </text>
    </g>
  );
}

function Callout({
  id, n, x, y, tx, ty, r = 8,
}: {
  id: string; n: number; x: number; y: number; tx: number; ty: number; r?: number;
}) {
  const dx = tx - x;
  const dy = ty - y;
  const len = Math.hypot(dx, dy) || 1;
  const sx = x + (dx / len) * r;
  const sy = y + (dy / len) * r;
  return (
    <g>
      <circle {...hair(id)} cx={x} cy={y} r={r} />
      <path {...hair(id, 0.8)} d={`M${f(sx)} ${f(sy)}L${tx} ${ty}`} />
      <circle cx={tx} cy={ty} r="1.8" className="fill-current text-heritage" />
      <text x={x} y={y + 3.2} textAnchor="middle" fontSize="9.5" fontFamily={serifFamily} className={labelCls}>
        {n}
      </text>
    </g>
  );
}

/* ================================================================== */
/* Strips                                                              */
/* ================================================================== */

/* Categories: exploded engine on a horizontal axis. Head at the right, crank at the left. */
export function EngineStrip({ className = "" }: { className?: string }) {
  const u = useUid();
  const ink = `${u}-ink`;
  const brass = `${u}-brass`;
  const fill = `url(#${u}-fill)`;
  return (
    <svg viewBox="0 0 600 140" preserveAspectRatio="xMaxYMid slice" className={className} aria-hidden>
      <defs>
        <Tones p={u} x1={600} y1={0} x2={60} y2={0} />
      </defs>

      {/* assembly axis */}
      <path {...hair(brass, 0.7)} d="M96 70H598" />

      <g {...hair(ink)}>
        {/* cylinder head + fins */}
        <path d="M524 34H574Q590 34 590 52V88Q590 106 574 106H524Z" fill={fill} />
        {Array.from({ length: 6 }, (_, i) => (
          <path key={i} d={`M532 ${46 + i * 10}H584`} />
        ))}

        {/* barrel + fins */}
        <rect x="358" y="38" width="84" height="64" fill={fill} />
        {Array.from({ length: 8 }, (_, i) => (
          <rect key={i} x={362 + i * 10} y="32" width="5" height="76" rx="2.5" fill={fill} />
        ))}
        <ellipse cx="442" cy="70" rx="9" ry="32" />

        {/* piston */}
        <path d="M340 40V100H306L290 94V46L306 40Z" fill={fill} />
        <circle cx="310" cy="70" r="8" />

        {/* connecting rod */}
        <circle cx="264" cy="70" r="10" />
        <circle cx="264" cy="70" r="4" />
        <path d="M254 64L204 61M254 76L204 79" />

        {/* crank web */}
        <circle cx="120" cy="70" r="34" fill={fill} />
        <circle cx="120" cy="70" r="20" />
      </g>

      <g {...hair(brass)}>
        {/* valves */}
        {[46, 94].map((y) => (
          <g key={y}>
            <rect x="476" y={y - 2} width="46" height="4" />
            <path d={`M476 ${y - 2}C466 ${y - 3} 462 ${y - 10} 458 ${y - 16}H452V${y + 16}H458C462 ${y + 10} 466 ${y + 3} 476 ${y + 2}Z`} />
          </g>
        ))}
        {/* barrel flange */}
        <rect x="350" y="34" width="8" height="72" rx="2" />
        {/* piston rings */}
        <path d="M332 40V100M326 40V100M319 40V100" />
        {/* rod big end */}
        <circle cx="182" cy="70" r="20" />
        <circle cx="182" cy="70" r="10" />
        {/* crank pin */}
        <circle cx="120" cy="70" r="8" />
        <circle cx="120" cy="70" r="3" />
      </g>

      <Callout id={brass} n={1} x={557} y={14} tx={557} ty={34} />
      <Callout id={brass} n={2} x={480} y={126} tx={480} ty={96} />
      <Callout id={brass} n={3} x={400} y={126} tx={400} ty={102} />
      <Callout id={brass} n={4} x={315} y={14} tx={315} ty={40} />
      <Callout id={brass} n={5} x={232} y={126} tx={232} ty={78} />
      <Callout id={brass} n={6} x={120} y={14} tx={120} ty={36} />

      <path {...hair(ink, 0.6)} d="M358 32V24M442 32V24" />
      <DimH id={ink} x1={358} x2={442} y={22} label="Bore 76.0" />
    </svg>
  );
}

/* Popular parts: chain drive round a sprocket, a bearing and a bolt */
export function DrivetrainStrip({ className = "" }: { className?: string }) {
  const u = useUid();
  const ru = `${u}r`;
  const ink = `${u}-ink`;
  const brass = `${u}-brass`;
  const fill = `url(#${u}-fill)`;
  const AX = 545;
  const CY = 70;
  const runs = [16, 124];
  const links = 29;
  return (
    <svg viewBox="0 0 600 140" preserveAspectRatio="xMaxYMid slice" className={className} aria-hidden>
      <defs>
        <Tones p={u} x1={600} y1={0} x2={60} y2={0} />
        <RadTones p={ru} r={70} />
      </defs>

      {/* chain runs */}
      {runs.map((y) => (
        <g key={y}>
          <g {...hair(ink)}>
            {Array.from({ length: links }, (_, i) => {
              const x = AX - 17 * (i + 1);
              const r = i % 2 === 0 ? 8 : 6;
              return (
                <path
                  key={i}
                  d={`M${x} ${y - r}H${x + 17}A${r} ${r} 0 0 1 ${x + 17} ${y + r}H${x}A${r} ${r} 0 0 1 ${x} ${y - r}Z`}
                  fill={i % 2 === 0 ? fill : "none"}
                />
              );
            })}
          </g>
          <g {...hair(brass)}>
            {Array.from({ length: links + 1 }, (_, i) => (
              <circle key={i} cx={AX - 17 * i} cy={y} r="2.4" />
            ))}
          </g>
        </g>
      ))}

      {/* chain wrapped round the sprocket */}
      <g {...hair(brass)}>
        <path d={`M${AX} 8A62 62 0 0 1 ${AX} 132`} />
        <path d={`M${AX} 24A46 46 0 0 1 ${AX} 116`} />
      </g>

      {/* drive sprocket */}
      <g transform={`translate(${AX} ${CY})`}>
        <g {...hair(`${ru}-ink`)}>
          <path d={toothRing(26, 36, 44)} fill={`url(#${ru}-fill)`} />
          <circle r="30" />
          {Array.from({ length: 5 }, (_, k) => {
            const [x, y] = pt(20, k * 72 + 18);
            return <circle key={k} cx={f(x)} cy={f(y)} r="6" fill={`url(#${ru}-fill)`} />;
          })}
        </g>
        <g {...hair(`${ru}-brass`)}>
          <circle r="10" />
          <circle r="4" />
        </g>
      </g>

      {/* ball bearing between the runs */}
      <g transform="translate(360 70)" opacity="0.75">
        <g {...hair(`${ru}-brass`)}>
          <circle r="40" />
          <circle r="13" />
        </g>
        <g {...hair(`${ru}-ink`)}>
          <circle r="35" />
          <circle r="19" />
          {Array.from({ length: 10 }, (_, k) => {
            const [x, y] = pt(27, k * 36);
            return <circle key={k} cx={f(x)} cy={f(y)} r="5" fill={`url(#${ru}-fill)`} />;
          })}
        </g>
      </g>

      {/* hex bolt */}
      <g {...hair(ink)}>
        <rect x="150" y="55" width="16" height="30" rx="3" fill={fill} />
        <path d="M150 65H166M150 75H166" />
        <rect x="170" y="60" width="84" height="20" />
        <path d="M254 60L262 64V76L254 80" />
      </g>
      <g {...hair(brass)}>
        <rect x="166" y="52" width="4" height="36" rx="1.5" />
        {Array.from({ length: 9 }, (_, i) => (
          <path key={i} d={`M${178 + i *8} 60L${184 + i * 8} 80`} />
        ))}
      </g>
    </svg>
  );
}

/* Guides: speedometer dial, ring spanner and a steel rule */
export function GaugeStrip({ className = "" }: { className?: string }) {
  const u = useUid();
  const ru = `${u}r`;
  const ink = `${u}-ink`;
  const brass = `${u}-brass`;
  const fill = `url(#${u}-fill)`;
  const theta = 135 + 27 * 3.4;
  const needle = [pt(38, theta), pt(3, theta + 90), pt(-10, theta), pt(3, theta - 90)]
    .map((p) => `${f(p[0])} ${f(p[1])}`)
    .join("L");
  const hex = (cx: number, cy: number) =>
    Array.from({ length: 6 }, (_, k) => {
      const [x, y] = pt(11, k * 60 + 30);
      return `${f(cx + x)},${f(cy + y)}`;
    }).join(" ");

  return (
    <svg viewBox="0 0 600 140" preserveAspectRatio="xMaxYMid slice" className={className} aria-hidden>
      <defs>
        <Tones p={u} x1={600} y1={0} x2={60} y2={0} />
        <RadTones p={ru} r={70} />
      </defs>

      {/* dial */}
      <g transform="translate(538 66)">
        <g {...hair(`${ru}-brass`)}>
          <circle r="58" />
          <circle r="54" />
          <path d={arcPath(42, 351, 405)} strokeWidth="2.2" />
          <path d={`M${needle}Z`} fill={`url(#${ru}-fill)`} />
          <circle r="6" />
          <circle r="2.5" />
        </g>
        <g {...hair(`${ru}-ink`)}>
          <circle r="48" fill={`url(#${ru}-fill)`} />
          <path d={arcPath(42, 135, 351)} />
          {Array.from({ length: 11 }, (_, k) => {
            const a = 135 + 27 * k;
            const [x0, y0] = pt(42, a);
            const [x1, y1] = pt(47, a);
            return <path key={k} d={`M${f(x0)} ${f(y0)}L${f(x1)} ${f(y1)}`} />;
          })}
        </g>
        {Array.from({ length: 6 }, (_, k) => {
          const [x, y] = pt(32, 135 + 54 * k);
          return (
            <text key={k} x={f(x)} y={f(y + 3)} textAnchor="middle" fontSize="8" fontFamily={serifFamily} className={labelCls}>
              {k * 20}
            </text>
          );
        })}
      </g>

      {/* ring spanner */}
      <g {...hair(ink)}>
        <circle cx="190" cy="66" r="22" fill={fill} />
        <circle cx="400" cy="66" r="22" fill={fill} />
        <path d="M212 59H378M212 73H378" />
      </g>
      <g {...hair(brass)}>
        <polygon points={hex(190, 66)} />
        <polygon points={hex(400, 66)} />
      </g>

      {/* steel rule */}
      <g {...hair(ink, 0.9)}>
        <rect x="20" y="110" width="450" height="20" rx="2" />
        {Array.from({ length: 57 }, (_, i) => {
          const x = 20 + i * 8;
          return <path key={i} d={`M${x} 110V${i % 5 === 0 ? 120 : 115}`} />;
        })}
      </g>
      {Array.from({ length: 12 }, (_, i) => (
        <text key={i} x={20 + i * 40 + 2} y="128.5" fontSize="7" fontFamily={serifFamily} className={labelCls}>
          {i * 10}
        </text>
      ))}

      <path {...hair(ink, 0.6)} d="M168 44V26M422 44V26" />
      <DimH id={ink} x1={168} x2={422} y={26} label="Ring spanner 17 × 19" />

      <Callout id={brass} n={1} x={478} y={12} tx={498} ty={30} />
      <Callout id={brass} n={2} x={300} y={92} tx={300} ty={73} />
    </svg>
  );
}

/* ================================================================== */
/* Slot + glow                                                         */
/* ================================================================== */

/*
  Sits inside the section header row. Shown from sm up:
  - sm:      top-right of the stacked header, above the "View all" link
  - md:      hidden (title, subtitle and link already fill the row)
  - lg / xl: between the subtitle and the "View all" link
*/
export function HeadArt({ children }: { children: ReactNode }) {
  const m = "linear-gradient(to right, transparent 0%, black 24%, black 100%)";
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute -z-10 right-0 top-0 hidden h-28 w-64 text-ink opacity-55 sm:block md:hidden lg:right-60 lg:block lg:w-[24rem] xl:right-64 xl:h-32 xl:w-[34rem]"
      style={{ WebkitMaskImage: m, maskImage: m }}
    >
      {children}
    </div>
  );
}

/* Soft brass light behind a section, nothing that a card can hide */
export function SectionGlow({ side = "right" }: { side?: "left" | "right" }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <div
        className={`absolute top-0 size-[28rem] rounded-full bg-heritage/10 blur-3xl ${
          side === "right" ? "-right-32" : "-left-32"
        }`}
      />
    </div>
  );
}