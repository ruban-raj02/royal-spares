import { NextRequest, NextResponse } from "next/server";
import {
  fetchAllWorkerProducts,
  matchesBike,
  classifyCategory,
  classifyAssembly,
  adaptWorkerProductToCatalogPartItem,
  adaptWorkerProductToPart,
} from "@/lib/api";

function normalizeCategorySlug(cat: string): string {
  const c = cat.toLowerCase().trim();
  if (c === "brakes" || c === "brakes-fluids" || c === "brakes-hydraulics") return "brakes-hydraulics";
  if (c === "chain" || c === "sprockets" || c === "chain-sprockets" || c === "transmission-drivetrain")
    return "chain-sprockets";
  if (c === "cables" || c === "controls" || c === "cables-controls" || c === "cables-levers")
    return "cables-controls";
  if (
    c === "electrical" ||
    c === "ignition" ||
    c === "electrical-ignition" ||
    c === "electrical-electronics" ||
    c === "electrical-ecu"
  )
    return "electrical-ignition";
  if (c === "body" || c === "chassis" || c === "body-chassis" || c === "chassis-body")
    return "body-chassis";
  if (c === "engine" || c === "filters" || c === "engine-filters") return "engine-filters";
  return c;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const rawBike = searchParams.get("bike");
  const rawCategory = searchParams.get("category");
  const assembly = searchParams.get("assembly");
  const q = searchParams.get("q") || searchParams.get("search");
  const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
  const limit = Math.max(1, Math.min(100, parseInt(searchParams.get("limit") || "12", 10)));
  const sort = searchParams.get("sort") || "relevance";

  try {
    const all = await fetchAllWorkerProducts();
    let filtered = all;

    // 1. Filter by bike / motorcycle model
    if (rawBike && rawBike !== "all") {
      filtered = filtered.filter((p) => matchesBike(p, rawBike));
    }

    // 2. Filter by category
    if (rawCategory && rawCategory !== "all") {
      const normalizedCat = normalizeCategorySlug(rawCategory);
      filtered = filtered.filter(
        (p) => classifyCategory(p.name, p.description || "") === normalizedCat
      );
    }

    // 3. Filter by assembly
    if (assembly && assembly !== "all") {
      filtered = filtered.filter(
        (p) => classifyAssembly(p.name, p.description || "") === assembly
      );
    }

    // 4. Text search
    if (q && q.trim()) {
      const query = q.toLowerCase().trim();
      filtered = filtered.filter(
        (p) =>
          p.name.toLowerCase().includes(query) ||
          p.oem_ref.toLowerCase().includes(query) ||
          (p.subtitle && p.subtitle.toLowerCase().includes(query)) ||
          (p.description && p.description.toLowerCase().includes(query))
      );
    }

    // 5. Sorting
    if (sort === "price-asc") {
      filtered.sort((a, b) => (a.pricing?.price || 0) - (b.pricing?.price || 0));
    } else if (sort === "price-desc") {
      filtered.sort((a, b) => (b.pricing?.price || 0) - (a.pricing?.price || 0));
    } else if (sort === "discount") {
      filtered.sort(
        (a, b) =>
          (b.pricing?.discountPercentage || 0) - (a.pricing?.discountPercentage || 0)
      );
    }

    const total = filtered.length;
    const totalPages = Math.ceil(total / limit) || 1;
    const offsetParam = searchParams.get("offset");
    const offset = offsetParam !== null ? Math.max(0, parseInt(offsetParam, 10)) : (page - 1) * limit;
    const paged = filtered.slice(offset, offset + limit);

    const format = searchParams.get("format") || "catalog";
    const data =
      format === "part"
        ? paged.map(adaptWorkerProductToPart)
        : paged.map((p) => adaptWorkerProductToCatalogPartItem(p, rawBike || undefined));

    return NextResponse.json(
      {
        total,
        page,
        offset,
        limit,
        totalPages,
        hasMore: offset + limit < total,
        data,
      },
      {
        headers: {
          "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400",
        },
      }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error querying parts API";
    return NextResponse.json({ error: message, total: 0, data: [] }, { status: 500 });
  }
}

