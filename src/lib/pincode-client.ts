"use client";

export interface PinDeliveryInfo {
  valid: boolean;
  pincode: string;
  city: string;
  state: string;
  district?: string;
  deliveryType: string;
  eta: string;
  fast: boolean;
  distanceKm?: number | null;
}

const STORAGE_KEY = "royalspares_delivery_pin";

export function getSavedDeliveryPin(): PinDeliveryInfo | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PinDeliveryInfo;
    if (parsed && parsed.valid && parsed.pincode && parsed.city && parsed.state) {
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function saveDeliveryPin(info: PinDeliveryInfo): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(info));
    window.dispatchEvent(new CustomEvent("pincode-change", { detail: info }));
  } catch {
    // ignore storage errors
  }
}

export async function checkDeliveryPincode(
  rawPin: string
): Promise<{ data?: PinDeliveryInfo; error?: string }> {
  const clean = rawPin.trim();
  if (!/^[1-9]\d{5}$/.test(clean)) {
    return { error: "Please enter a valid 6-digit Indian PIN code." };
  }

  try {
    const res = await fetch(`/api/pincode?code=${encodeURIComponent(clean)}`);
    const json = await res.json();

    if (!res.ok || !json.valid) {
      return { error: json.error || `PIN code ${clean} is not serviceable.` };
    }

    const info = json as PinDeliveryInfo;
    saveDeliveryPin(info);
    return { data: info };
  } catch {
    return { error: "Unable to verify PIN code right now. Please try again." };
  }
}

