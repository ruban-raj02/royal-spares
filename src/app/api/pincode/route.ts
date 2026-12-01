import fs from "fs";
import path from "path";
import zlib from "zlib";
import { NextRequest, NextResponse } from "next/server";
import bharatPincode from "bharat-pincode";
import { getIndiaPincode } from "india-pincode";

// Royal Spares dispatch hub coordinates (Bengaluru 560001)
const HUB_PIN = "560001";
const HUB_LAT = 12.9716;
const HUB_LNG = 77.5946;

interface RawPincodeEntry {
  p: string;
  o: string;
  i: string;
  s: string;
  a?: number | string | null;
  n?: number | string | null;
}

let cachedPincodeMap: Map<string, RawPincodeEntry[]> | null = null;

function getFallbackPincodeMap(): Map<string, RawPincodeEntry[]> {
  if (cachedPincodeMap) return cachedPincodeMap;

  const gzPath = path.join(
    process.cwd(),
    "node_modules",
    "india-pincode",
    "data",
    "pincodes.json.gz"
  );
  const rawJson = zlib.gunzipSync(fs.readFileSync(gzPath)).toString("utf-8");
  const records = JSON.parse(rawJson) as RawPincodeEntry[];

  const map = new Map<string, RawPincodeEntry[]>();
  for (const rec of records) {
    const pin = String(rec.p || "").trim();
    if (!pin) continue;
    const list = map.get(pin);
    if (list) list.push(rec);
    else map.set(pin, [rec]);
  }
  cachedPincodeMap = map;
  return map;
}

function toTitleCase(input: string): string {
  return input
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function normalizeCityName(rawDistrict: string, firstArea?: string): string {
  if (firstArea) {
    const parenMatch = firstArea.match(/\(([^)]+)\)/);
    if (parenMatch && parenMatch[1]) {
      return toTitleCase(parenMatch[1].trim());
    }
  }
  const cleaned = rawDistrict
    .replace(/\b(URBAN|RURAL|CITY)\b/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();
  return toTitleCase(cleaned || rawDistrict);
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

function getDeliveryEstimate(distanceKm: number | null): {
  deliveryType: string;
  eta: string;
  fast: boolean;
} {
  if (distanceKm !== null && distanceKm <= 380) {
    return { deliveryType: "Express Delivery", eta: "Tomorrow", fast: true };
  }
  if (distanceKm !== null && distanceKm <= 1250) {
    return { deliveryType: "Express Delivery", eta: "2 Days", fast: true };
  }
  return { deliveryType: "Express Delivery", eta: "3–4 Days", fast: false };
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const rawCode = (searchParams.get("code") || searchParams.get("pincode") || "").trim();

  if (!/^[1-9]\d{5}$/.test(rawCode)) {
    return NextResponse.json(
      { valid: false, error: "Please enter a valid 6-digit Indian PIN code." },
      { status: 400 }
    );
  }

  // 1. Primary lookup via bharat-pincode
  const bharatResult = bharatPincode.lookup(rawCode);
  if (bharatResult) {
    const dist =
      rawCode === HUB_PIN
        ? 0
        : bharatPincode.distanceBetween(HUB_PIN, rawCode) ??
          haversineKm(HUB_LAT, HUB_LNG, bharatResult.lat, bharatResult.lng);
    const estimate = getDeliveryEstimate(dist);

    return NextResponse.json({
      valid: true,
      pincode: bharatResult.pincode,
      city: bharatResult.city,
      state: bharatResult.state,
      district: bharatResult.district,
      distanceKm: dist,
      ...estimate,
    });
  }

  // 2. Full All-India offline dataset lookup (165,000+ post offices / 19,500+ pincodes)
  try {
    const indiaDb = getIndiaPincode();
    const summary = indiaDb.getPincodeSummary(rawCode);

    if (summary.success && summary.data) {
      const data = summary.data;
      const areaWithCoords = data.areas.find(
        (a) => typeof a.latitude === "number" && typeof a.longitude === "number"
      );
      const dist =
        areaWithCoords &&
        areaWithCoords.latitude !== null &&
        areaWithCoords.longitude !== null
          ? haversineKm(HUB_LAT, HUB_LNG, areaWithCoords.latitude, areaWithCoords.longitude)
          : null;

      return NextResponse.json({
        valid: true,
        pincode: data.pincode,
        city: normalizeCityName(data.district, data.areas[0]?.area),
        state: toTitleCase(data.state),
        district: toTitleCase(data.district),
        distanceKm: dist,
        ...getDeliveryEstimate(dist),
      });
    }
  } catch {
    // Fall back to direct process.cwd() gz lookup if __dirname differs under bundler
  }

  try {
    const map = getFallbackPincodeMap();
    const entries = map.get(rawCode);
    if (!entries || entries.length === 0) {
      return NextResponse.json(
        { valid: false, error: `PIN code ${rawCode} not found. Please check and try again.` },
        { status: 404 }
      );
    }

    const first = entries[0];
    let dist: number | null = null;
    for (const item of entries) {
      const lat = Number(item.a);
      const lng = Number(item.n);
      if (Number.isFinite(lat) && Number.isFinite(lng) && lat !== 0 && lng !== 0) {
        dist = haversineKm(HUB_LAT, HUB_LNG, lat, lng);
        break;
      }
    }

    return NextResponse.json({
      valid: true,
      pincode: rawCode,
      city: normalizeCityName(first.i, first.o),
      state: toTitleCase(first.s),
      district: toTitleCase(first.i),
      distanceKm: dist,
      ...getDeliveryEstimate(dist),
    });
  } catch (err) {
    console.error("Failed to lookup pincode:", err);
    return NextResponse.json(
      { valid: false, error: "Unable to verify PIN code right now. Please try again." },
      { status: 500 }
    );
  }
}
