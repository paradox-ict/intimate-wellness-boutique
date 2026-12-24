import type { ReactNode } from "react";
import { useLocation } from "@tanstack/react-router";
import { SiteHeader } from "./SiteHeader";
import { SiteFooter } from "./SiteFooter";
import { CartDrawer } from "./CartDrawer";
import { StickyBuyBar } from "./landing/StickyBuyBar";
import { FloatingWhatsApp } from "./FloatingWhatsApp";

export function StoreShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  // Checkout has its own fixed Place Order button on mobile — never show
  // a second fixed bar there.
  const hideBar = pathname === "/checkout";
  return (
    <div className="flex min-h-screen flex-col">
      <div className="bg-ink py-2 text-center text-[11px] font-medium tracking-[0.16em] text-ink-foreground/85 uppercase">
        Discreet delivery<span className="hidden sm:inline"> across Pakistan</span> · Cash on
        Delivery
      </div>
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
      {/* Checkout's fixed Place Order bar must never cover the footer's
          last lines at max scroll. */}
      {hideBar && <div className="h-24 bg-ink md:hidden" aria-hidden="true" />}
      <CartDrawer />
      {!hideBar && <StickyBuyBar />}
      <FloatingWhatsApp />
    </div>
  );
}
