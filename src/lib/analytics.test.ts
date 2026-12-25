import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");

describe("analytics wiring", () => {
  it("GA4 loads only when a measurement ID is configured", () => {
    expect(read("src/lib/analytics.ts")).toContain("VITE_GA4_MEASUREMENT_ID");
    // Official snippet lives in __root <head>; dynamic injection never
    // fires /g/collect (GrabnGear lesson, 2026-12-09).
    const root = read("src/routes/__root.tsx");
    expect(root).toContain("googletagmanager.com/gtag/js");
    expect(root).toContain("send_page_view: false");
  });

  it("ecommerce events are wired", () => {
    expect(read("src/routes/__root.tsx")).toContain("trackPageView");
    expect(read("src/routes/product.tsx")).toContain("trackViewItem");
    expect(read("src/routes/product.tsx")).toContain("trackAddToCart");
    expect(read("src/routes/checkout.tsx")).toContain("trackBeginCheckout");
    expect(read("src/routes/order-success.tsx")).toContain("trackPurchase");
  });

  it("admin has an analytics page in the nav", () => {
    expect(read("src/routes/_authenticated/admin.tsx")).toContain("/admin/analytics");
    expect(fs.existsSync(path.join(process.cwd(), "src/routes/_authenticated/admin.analytics.tsx"))).toBe(true);
  });

  it("PostHog + Clarity are env-gated, masked and wired", () => {
    expect(read("src/lib/posthog.ts")).toContain("VITE_POSTHOG_KEY");
    expect(read("src/lib/posthog.ts")).toContain("autocapture: false");
    expect(read("src/lib/posthog.ts")).toContain("maskAllInputs: true");
    expect(read("src/lib/clarity.ts")).toContain("VITE_CLARITY_PROJECT_ID");
    expect(read("src/lib/clarity.ts")).toContain("clarity.ms/tag/");
    expect(read("src/routes/checkout.tsx")).toContain("trackSlipUploaded");
    expect(read("src/routes/checkout.tsx")).toContain("trackCheckoutFailed");
    expect(read("src/routes/checkout.tsx")).toContain('data-clarity-mask="true"');
    expect(read("src/routes/product.tsx")).toContain("trackPackSelected");
    const dash = read("src/routes/_authenticated/admin.analytics.tsx");
    expect(dash).toContain("What visitors are doing");
    expect(dash).toContain("Where customers stop");
    expect(dash).toContain("Latest visitor activity");
    expect(dash).toContain("Tracking systems");
    const vs = read("src/lib/visitor-stats.functions.ts");
    expect(vs).toContain("POSTHOG_PERSONAL_API_KEY");
    expect(vs).toContain("visitorsNow");
    expect(vs).toContain("$geoip_country_name");
    const csp = read("vercel.json");
    expect(csp).toContain("us.i.posthog.com");
    expect(csp).toContain("www.clarity.ms");
  });
});
