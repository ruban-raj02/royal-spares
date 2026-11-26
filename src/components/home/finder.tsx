"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Settings2, ChevronDown, BadgeCheck, Search } from "lucide-react";

const models = [
  { label: "Classic 350 Reborn (J-Series)", slug: "classic-350" },
  { label: "Bullet 350", slug: "bullet-350" },
  { label: "Hunter 350", slug: "hunter-350" },
  { label: "Himalayan 450", slug: "himalayan-450" },
  { label: "Interceptor 650", slug: "interceptor-650" },
  { label: "Continental GT 650", slug: "continental-gt-650" },
];

const years = ["2026", "2025", "2024", "2023", "2022", "2021", "2020", "2019", "2018"];

const groups = [
  { label: "All Assemblies", assembly: "all" },
  { label: "Engine & Gearbox", assembly: "engine" },
  { label: "Chassis & Frame", assembly: "suspension" },
  { label: "Electrical & ECU", assembly: "electrical" },
  { label: "Brakes & Wheels", assembly: "brakes" },
  { label: "Transmission & Final Drive", assembly: "transmission" },
];

function Select({
  id,
  label,
  value,
  onChange,
  options,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: string[];
}) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="text-[12px] font-medium text-mute mb-1.5 block">
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="field appearance-none truncate pr-9"
        >
          {options.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-mute"
          aria-hidden
        />
      </div>
    </div>
  );
}

export function Finder() {
  const router = useRouter();
  const [modelIdx, setModelIdx] = useState(0);
  const [year, setYear] = useState(years[0]);
  const [groupIdx, setGroupIdx] = useState(0);

  const selectedModel = models[modelIdx];
  const selectedGroup = groups[groupIdx];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const slug = selectedModel.slug;
    const assembly = selectedGroup.assembly;
    const url =
      assembly === "all"
        ? `/bikes/${slug}`
        : `/bikes/${slug}?assembly=${assembly}`;
    router.push(url);
  };

  return (
    <section id="finder" className="shell">
      <form onSubmit={handleSubmit} className="rounded-panel border border-line bg-canvas p-4 md:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid size-9 place-items-center rounded-control bg-well">
              <Settings2 className="size-4 text-heritage" />
            </span>
            <div>
              <h2 className="text-[17px] font-semibold leading-6 tracking-tight">
                Find the right part for your bike
              </h2>
              <p className="hidden text-[13px] text-mute md:block">
                Step-by-step verified fitment lookup
              </p>
            </div>
          </div>
        </div>

        <div className="grid gap-4 grid-cols-2 md:grid-cols-3 lg:grid-cols-[1.4fr_1fr_1fr_1fr_auto] lg:items-end">
          <div className="col-span-2 md:col-span-1">
            <Select
              id="model"
              label="1. Motorcycle model"
              value={selectedModel.label}
              onChange={(v) => {
                const idx = models.findIndex((m) => m.label === v);
                if (idx >= 0) setModelIdx(idx);
              }}
              options={models.map((m) => m.label)}
            />
          </div>
          <Select id="year" label="2. Year of production" value={year} onChange={setYear} options={years} />
          <Select
            id="group"
            label="3. Assembly"
            value={selectedGroup.label}
            onChange={(v) => {
              const idx = groups.findIndex((g) => g.label === v);
              if (idx >= 0) setGroupIdx(idx);
            }}
            options={groups.map((g) => g.label)}
          />
          <button
            type="submit"
            className="btn-primary col-span-2 md:col-span-3 lg:col-span-2 lg:col-start-4"
          >
            <Search className="size-4" />
            Verify fitment &amp; show parts
          </button>
        </div>

        <p className="mt-4 flex items-center gap-2 text-[12px] text-mute" aria-live="polite">
          <BadgeCheck className="size-4 text-stock" />
          <span className="font-medium text-ink">
            {selectedModel.label} · {year}
          </span>{" "}
          — compatible with registered assemblies
        </p>
      </form>
    </section>
  );
}
