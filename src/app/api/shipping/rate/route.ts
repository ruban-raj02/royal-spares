// Place at: app/api/shipping/rate/route.ts
//
// Env (server only, never NEXT_PUBLIC_):
//   DELHIVERY_API_TOKEN      your Delhivery API token
//   SHIPPING_ORIGIN_PIN      6-digit PIN of the warehouse you dispatch from
//   DELHIVERY_API_BASE_URL   optional, defaults to https://track.delhivery.com
//   DELHIVERY_SHIPPING_MODE  optional, "E" (express, default) or "S" (surface)

import { NextRequest, NextResponse } from "next/server";

// Indian PIN codes are 6 digits and never start with 0.
const IN_PIN = /^[1-9]\d{5}$/;
const MAX_GRAMS = 30_000;
const FLAT_FALLBACK_INR = 50;

export async function GET(req: NextRequest) {
  const pin = req.nextUrl.searchParams.get("pin") ?? "";
  const grams = Math.round(Number(req.nextUrl.searchParams.get("grams")));

  // India-only guard. Delhivery's domestic API is the only carrier used here.
  if (!IN_PIN.test(pin)) {
    return NextResponse.json(
      { error: "We deliver only within India. Enter a valid 6-digit PIN code." },
      { status: 400 }
    );
  }
  if (!Number.isFinite(grams) || grams < 1) {
    return NextResponse.json({ error: "Invalid cart weight." }, { status: 400 });
  }
  if (grams > MAX_GRAMS) {
    return NextResponse.json(
      { error: "Large order. Delivery charge is confirmed at checkout." },
      { status: 400 }
    );
  }

  const fallback = () =>
    NextResponse.json(
      { charge: FLAT_FALLBACK_INR, estimated: true },
      { headers: { "Cache-Control": "no-store" } }
    );

  const token = process.env.DELHIVERY_API_TOKEN;
  const origin = process.env.SHIPPING_ORIGIN_PIN ?? "";
  if (!token || !IN_PIN.test(origin)) {
    console.warn("Delhivery rate lookup skipped: set DELHIVERY_API_TOKEN and SHIPPING_ORIGIN_PIN");
    return fallback();
  }

  const base = process.env.DELHIVERY_API_BASE_URL ?? "https://track.delhivery.com";
  const url = new URL("/api/kinko/v1/invoice/charges/.json", base);
  url.searchParams.set("md", process.env.DELHIVERY_SHIPPING_MODE === "S" ? "S" : "E");
  url.searchParams.set("ss", "Delivered");
  url.searchParams.set("o_pin", origin);
  url.searchParams.set("d_pin", pin);
  url.searchParams.set("cgm", String(grams));
  url.searchParams.set("pt", "Pre-paid");
  url.searchParams.set("cod", "0");

  try {
    const res = await fetch(url, {
      headers: { Authorization: `Token ${token}`, Accept: "application/json" },
      signal: AbortSignal.timeout(6000),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`Delhivery responded ${res.status}`);

    const json = await res.json();
    const row = Array.isArray(json) ? json[0] : json;
    const amount = Number(row?.total_amount ?? row?.gross_amount);
    if (!Number.isFinite(amount) || amount <= 0) throw new Error("No charge in response");

    return NextResponse.json(
      { charge: Math.ceil(amount) },
      { headers: { "Cache-Control": "private, max-age=300" } }
    );
  } catch (err) {
    console.error("Delhivery rate lookup failed:", err);
    return fallback();
  }
}