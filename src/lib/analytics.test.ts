import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");

describe("analytics wiring", () => {
  it("GA4 loads only when a measurement ID is configured", () => {
    const src = read("src/lib/analytics.ts");
    expect(src).toContain("VITE_GA4_MEASUREMENT_ID");
    expect(src).toContain("googletagmanager.com/gtag/js");
    expect(src).toContain("send_page_view: false");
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
});
