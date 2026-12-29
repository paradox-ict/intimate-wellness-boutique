// Storefront analytics — GA4 + PostHog + Microsoft Clarity + Meta Pixel
// (Pixel env-gated on VITE_META_PIXEL_ID, no-op until owner provides ID).
// Owner instruction 2026-12-25: professional analytics on RoseCare.
//
// - GA4 active only when VITE_GA4_MEASUREMENT_ID is set; the official
//   gtag snippet lives in __root.tsx <head> (dynamic injection never
//   fires /g/collect — GrabnGear lesson, 2026-12-09).
// - PostHog active only when VITE_POSTHOG_KEY is set (src/lib/posthog.ts).
// - Clarity active only when VITE_CLARITY_PROJECT_ID is set
//   (src/lib/clarity.ts).
// Until a key is added in Vercel, that system is a safe no-op and no
// third-party script loads, so the storefront stays exactly as fast.
// Events carry only pack/order aggregates — never name, phone, email,
// address, payment details or slip contents. Page URLs are sent without
// query strings (track/success links carry the phone in the query).
import { initPostHog, phCapture } from "@/lib/posthog";
import { clarityTag, initClarity } from "@/lib/clarity";
import {
  initMetaPixel,
  pixelAddPaymentInfo,
  pixelAddToCart,
  pixelInitiateCheckout,
  pixelPageView,
  pixelPurchase,
  pixelViewContent,
} from "@/lib/meta-pixel";

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

const MEASUREMENT_ID =
  typeof import.meta !== "undefined"
    ? (import.meta.env?.["VITE_GA4_MEASUREMENT_ID"] as string | undefined)
    : undefined;

export function analyticsEnabled(): boolean {
  return !!MEASUREMENT_ID && /^G-[A-Z0-9]+$/i.test(MEASUREMENT_ID);
}

export function initAnalytics(): void {
  // GA4: the official gtag snippet in __root.tsx <head> loads the
  // library and runs config. Do NOT inject the script here.
  initPostHog();
  initClarity();
  initMetaPixel();
}

let lastPageView = { path: "", at: 0 };

export function trackPageView(path: string): void {
  if (typeof window === "undefined") return;
  initAnalytics();
  const cleanPath = path.split("?")[0];
  // Owner/admin visits are not customers — never count them.
  if (cleanPath.startsWith("/admin") || cleanPath === "/auth") return;
  // Dedupe: __root fires once on mount and the router's onResolved can
  // fire for the same initial route — same path within 2s counts once.
  const now = Date.now();
  if (lastPageView.path === cleanPath && now - lastPageView.at < 2000) return;
  lastPageView = { path: cleanPath, at: now };
  if (analyticsEnabled()) {
    window.gtag?.("event", "page_view", {
      page_path: cleanPath,
      // Origin + path only — never the query string (phone rides there).
      page_location: window.location.origin + cleanPath,
      page_title: document.title,
    });
  }
  pixelPageView(cleanPath);
  phCapture("$pageview", {
    $current_url: window.location.origin + cleanPath,
    path: cleanPath,
  });
}

export type AnalyticsItem = {
  item_id: string;
  item_name: string;
  price: number;
  quantity?: number;
};

function gaTrack(event: string, params: Record<string, unknown>): void {
  if (!analyticsEnabled() || typeof window === "undefined") return;
  window.gtag?.("event", event, { currency: "PKR", ...params });
}

function itemProps(item: AnalyticsItem): Record<string, unknown> {
  return {
    pack_id: item.item_id,
    pack_name: item.item_name,
    price: item.price,
    quantity: item.quantity ?? 1,
    currency: "PKR",
  };
}

export function trackViewItem(item: AnalyticsItem): void {
  gaTrack("view_item", { value: item.price, items: [item] });
  phCapture("product_viewed", { ...itemProps(item), value: item.price });
  pixelViewContent(item.item_name, item.price);
  clarityTag("funnel_stage", "product_viewed");
}

/** Customer tapped a pack (Single/Double/Trio) to select it. */
export function trackPackSelected(item: AnalyticsItem): void {
  gaTrack("select_item", { items: [item] });
  phCapture("pack_selected", itemProps(item));
}

export function trackAddToCart(item: AnalyticsItem): void {
  const value = item.price * (item.quantity ?? 1);
  gaTrack("add_to_cart", { value, items: [item] });
  phCapture("add_to_cart", { ...itemProps(item), value });
  pixelAddToCart(item.item_name, value);
  clarityTag("funnel_stage", "add_to_cart");
}

export function trackBeginCheckout(item: AnalyticsItem, value: number): void {
  gaTrack("begin_checkout", { value, items: [item] });
  phCapture("checkout_started", { ...itemProps(item), value });
  pixelInitiateCheckout(value);
  clarityTag("funnel_stage", "checkout_started");
}

export function trackAddPaymentInfo(method: string, value: number): void {
  gaTrack("add_payment_info", { payment_type: method, value });
  phCapture("payment_method_selected", { payment_method: method, value, currency: "PKR" });
  pixelAddPaymentInfo(value);
  clarityTag("funnel_stage", "payment_method_selected");
}

/** Slip attached — event only, never the image, filename or contents. */
export function trackSlipUploaded(method: string): void {
  gaTrack("slip_uploaded", { payment_type: method });
  phCapture("slip_uploaded", { payment_method: method });
  clarityTag("funnel_stage", "slip_uploaded");
}

/** Checkout blocked/failed. Reason is a fixed code, never user input. */
export function trackCheckoutFailed(reason: string, method?: string): void {
  gaTrack("checkout_failed", { reason, payment_type: method });
  phCapture("checkout_failed", { reason, payment_method: method });
}

export function trackPurchase(
  orderNumber: string,
  value: number,
  extra?: { paymentMethod?: string; packName?: string },
): void {
  gaTrack("purchase", { transaction_id: orderNumber, value });
  phCapture("purchase", {
    order_id: orderNumber,
    revenue: value,
    value,
    currency: "PKR",
    payment_method: extra?.paymentMethod,
    pack_name: extra?.packName,
  });
  clarityTag("funnel_stage", "purchase");
  pixelPurchase(orderNumber, value);
}
