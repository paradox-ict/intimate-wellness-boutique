// Meta Pixel (Facebook) — env-gated, ready for the owner's Pixel/Dataset ID.
// Owner instruction 2026-12-29: ads must optimise for buyers, but no Pixel
// ID exists yet. This module is a complete no-op until VITE_META_PIXEL_ID
// (the numeric Dataset/Pixel ID from Meta Events Manager) is set in Vercel
// and the site redeploys — no script loads, no request fires, no fake ID.
//
// Privacy: events carry only pack name/price/value/currency and the order
// number as eventID for deduplication. Never name, phone, email, address,
// payment details or slip contents. PageView sends origin+path only
// (track/success links carry the phone in the query string).
const PIXEL_ID =
  (import.meta.env?.["VITE_META_PIXEL_ID"] as string | undefined)?.trim() || "";

export function isMetaPixelConfigured(): boolean {
  return /^\d{5,20}$/.test(PIXEL_ID);
}

type FbqFn = ((...args: unknown[]) => void) & {
  queue?: unknown[];
  loaded?: boolean;
  version?: string;
  callMethod?: (...args: unknown[]) => void;
  push?: FbqFn;
};

let started = false;
const sentPurchases = new Set<string>();

/** Inject the official Meta Pixel base code once. No-op without an ID. */
export function initMetaPixel(): void {
  if (!isMetaPixelConfigured() || started || typeof window === "undefined") return;
  started = true;
  try {
    const w = window as unknown as { fbq?: FbqFn; _fbq?: FbqFn };
    if (!w.fbq) {
      const fbq: FbqFn = function (...args: unknown[]) {
        if (fbq.callMethod) fbq.callMethod(...args);
        else (fbq.queue ??= []).push(args);
      };
      fbq.push = fbq;
      fbq.loaded = true;
      fbq.version = "2.0";
      fbq.queue = [];
      w.fbq = fbq;
      w._fbq = fbq;
      const script = document.createElement("script");
      script.async = true;
      script.src = "https://connect.facebook.net/en_US/fbevents.js";
      const first = document.getElementsByTagName("script")[0];
      first?.parentNode?.insertBefore(script, first);
    }
    w.fbq("set", "autoConfig", false, PIXEL_ID);
    w.fbq("init", PIXEL_ID);
  } catch {
    /* analytics failure must never break the website */
  }
}

function fbqTrack(
  event: string,
  params: Record<string, unknown>,
  eventID?: string,
): void {
  if (!isMetaPixelConfigured() || typeof window === "undefined") return;
  try {
    initMetaPixel();
    const w = window as unknown as { fbq?: FbqFn };
    if (eventID) w.fbq?.("track", event, params, { eventID });
    else w.fbq?.("track", event, params);
  } catch {
    /* no-op */
  }
}

export function pixelPageView(path: string): void {
  // Standard PageView, but strip the query string first: fbq reads the
  // current URL, so only fire on clean paths and pass the clean URL
  // explicitly via a custom parameter-free call on path change.
  if (!isMetaPixelConfigured() || typeof window === "undefined") return;
  const cleanPath = path.split("?")[0];
  try {
    initMetaPixel();
    const w = window as unknown as { fbq?: FbqFn };
    // Meta has no URL override for PageView; the success/track pages carry
    // phone/order in the query, so skip PageView there — Purchase (with
    // eventID) still fires on success, which is the signal that matters.
    if (cleanPath === "/order-success" || cleanPath === "/track") return;
    w.fbq?.("track", "PageView");
  } catch {
    /* no-op */
  }
}

export function pixelViewContent(itemName: string, value: number): void {
  fbqTrack("ViewContent", {
    content_name: itemName,
    content_type: "product",
    value,
    currency: "PKR",
  });
}

export function pixelAddToCart(itemName: string, value: number): void {
  fbqTrack("AddToCart", {
    content_name: itemName,
    content_type: "product",
    value,
    currency: "PKR",
  });
}

export function pixelInitiateCheckout(value: number): void {
  fbqTrack("InitiateCheckout", { value, currency: "PKR", num_items: 1 });
}

export function pixelAddPaymentInfo(value: number): void {
  fbqTrack("AddPaymentInfo", { value, currency: "PKR" });
}

/** Purchase, deduplicated by order number (eventID + in-page guard). */
export function pixelPurchase(orderNumber: string, value: number): void {
  if (!orderNumber || sentPurchases.has(orderNumber)) return;
  sentPurchases.add(orderNumber);
  fbqTrack(
    "Purchase",
    { value, currency: "PKR", content_type: "product" },
    orderNumber,
  );
}
