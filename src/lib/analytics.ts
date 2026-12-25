// GA4 analytics — active only when VITE_GA4_MEASUREMENT_ID is set in the
// deployment environment (e.g. G-XXXXXXXXXX). Until the owner creates the
// RoseCare GA4 property and the ID is added, every call is a safe no-op and
// no third-party script loads, so the storefront stays exactly as fast.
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

let started = false;

export function analyticsEnabled(): boolean {
  return !!MEASUREMENT_ID && /^G-[A-Z0-9]+$/i.test(MEASUREMENT_ID);
}

export function initAnalytics(): void {
  if (started || !analyticsEnabled() || typeof window === "undefined") return;
  started = true;
  window.dataLayer = window.dataLayer ?? [];
  window.gtag = (...args: unknown[]) => {
    window.dataLayer?.push(args);
  };
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${MEASUREMENT_ID}`;
  document.head.appendChild(script);
  window.gtag("js", new Date());
  // Page views are sent manually on route change (SPA), not by config.
  window.gtag("config", MEASUREMENT_ID, { send_page_view: false });
}

export function trackPageView(path: string): void {
  if (!analyticsEnabled() || typeof window === "undefined") return;
  initAnalytics();
  window.gtag?.("event", "page_view", {
    page_path: path,
    page_location: window.location.href,
    page_title: document.title,
  });
}

export type AnalyticsItem = {
  item_id: string;
  item_name: string;
  price: number;
  quantity?: number;
};

function track(event: string, params: Record<string, unknown>): void {
  if (!analyticsEnabled() || typeof window === "undefined") return;
  initAnalytics();
  window.gtag?.("event", event, { currency: "PKR", ...params });
}

export function trackViewItem(item: AnalyticsItem): void {
  track("view_item", { value: item.price, items: [item] });
}

export function trackAddToCart(item: AnalyticsItem): void {
  track("add_to_cart", {
    value: item.price * (item.quantity ?? 1),
    items: [item],
  });
}

export function trackBeginCheckout(item: AnalyticsItem, value: number): void {
  track("begin_checkout", { value, items: [item] });
}

export function trackPurchase(orderNumber: string, value: number): void {
  track("purchase", { transaction_id: orderNumber, value });
}

export function trackAddPaymentInfo(method: string, value: number): void {
  track("add_payment_info", { payment_type: method, value });
}
