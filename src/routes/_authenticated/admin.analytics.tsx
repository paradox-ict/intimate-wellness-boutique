import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { BarChart3, Loader2, Package, RefreshCw, Wallet } from "lucide-react";
import { ordersQuery, type Order } from "@/lib/admin-queries";
import { formatPKR } from "@/lib/format";
import { analyticsEnabled } from "@/lib/analytics";
import { isPostHogConfigured } from "@/lib/posthog";
import { isClarityConfigured } from "@/lib/clarity";

export const Route = createFileRoute("/_authenticated/admin/analytics")({
  component: AnalyticsPage,
});

const DAY = 24 * 60 * 60 * 1000;

function isPaid(o: Order): boolean {
  return o.status === "delivered" || o.payment_status === "verified";
}

function AnalyticsPage() {
  const { data: orders, isLoading, error, dataUpdatedAt, isFetching, refetch } =
    useQuery(ordersQuery);

  const stats = useMemo(() => {
    const list = (orders ?? []).filter((o) => o.status !== "cancelled");
    const now = Date.now();
    const inWindow = (ms: number) =>
      list.filter((o) => now - new Date(o.created_at).getTime() <= ms);
    const sum = (rows: Order[]) => rows.reduce((s, o) => s + o.total, 0);
    const paidSum = (rows: Order[]) => sum(rows.filter(isPaid));

    const windows = [
      { label: "Last 24 hours", rows: inWindow(DAY) },
      { label: "Last 7 days", rows: inWindow(7 * DAY) },
      { label: "Last 30 days", rows: inWindow(30 * DAY) },
      { label: "All time", rows: list },
    ].map((w) => ({
      label: w.label,
      orders: w.rows.length,
      revenue: sum(w.rows),
      paid: paidSum(w.rows),
    }));

    const byPack = new Map<string, { orders: number; revenue: number }>();
    const byPayment = new Map<string, number>();
    const byStatus = new Map<string, number>();
    for (const o of list) {
      const pack = byPack.get(o.bundle_name) ?? { orders: 0, revenue: 0 };
      pack.orders += 1;
      pack.revenue += o.total;
      byPack.set(o.bundle_name, pack);
      byPayment.set(o.payment_method, (byPayment.get(o.payment_method) ?? 0) + 1);
      byStatus.set(o.status, (byStatus.get(o.status) ?? 0) + 1);
    }

    const days = Array.from({ length: 14 }, (_, i) => {
      const start = new Date(now - (13 - i) * DAY);
      start.setHours(0, 0, 0, 0);
      const end = start.getTime() + DAY;
      const rows = list.filter((o) => {
        const t = new Date(o.created_at).getTime();
        return t >= start.getTime() && t < end;
      });
      return {
        label: start.toLocaleDateString("en-PK", { day: "numeric", month: "short" }),
        orders: rows.length,
        revenue: sum(rows),
      };
    });
    const maxDay = Math.max(1, ...days.map((d) => d.orders));

    return {
      windows,
      byPack: [...byPack.entries()].sort((a, b) => b[1].orders - a[1].orders),
      byPayment: [...byPayment.entries()],
      byStatus: [...byStatus.entries()],
      days,
      maxDay,
      avgOrder: list.length ? Math.round(sum(list) / list.length) : 0,
      pendingShare: list.length
        ? Math.round(
            (list.filter((o) => o.status === "pending").length / list.length) * 100,
          )
        : 0,
    };
  }, [orders]);

  if (isLoading) {
    return (
      <div className="grid place-items-center py-24">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }
  if (error) {
    return <p className="py-12 text-center text-sm text-destructive">Could not load analytics.</p>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-light sm:text-4xl">Analytics</h1>
        <p className="text-sm text-muted-foreground">
          Orders and revenue from the store database. Cancelled orders are excluded; “paid” counts
          delivered or payment-verified orders only.
        </p>
        <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
            Live · auto-refreshes every 30 seconds
            {dataUpdatedAt
              ? ` · last updated ${new Date(dataUpdatedAt).toLocaleTimeString("en-PK", { hour: "numeric", minute: "2-digit", second: "2-digit" })}`
              : ""}
          </span>
          <button
            type="button"
            onClick={() => void refetch()}
            className="inline-flex min-h-8 items-center gap-1 rounded-full border border-border px-3 py-1 font-medium text-foreground transition-colors hover:border-primary/40"
          >
            <RefreshCw className={isFetching ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"} />
            Refresh now
          </button>
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.windows.map((w) => (
          <div key={w.label} className="rounded-3xl border border-border bg-card p-4 shadow-card">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {w.label}
            </p>
            <p className="mt-2 text-2xl font-light">{w.orders} orders</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {formatPKR(w.revenue)} total · {formatPKR(w.paid)} paid
            </p>
          </div>
        ))}
      </div>

      <div className="rounded-3xl border border-border bg-card p-4 shadow-card sm:p-5">
        <h2 className="flex items-center gap-2 text-lg font-medium">
          <BarChart3 className="h-5 w-5 text-primary" /> Orders — last 14 days
        </h2>
        <div className="mt-4 flex h-32 items-end gap-1.5">
          {stats.days.map((d) => (
            <div key={d.label} className="flex min-w-0 flex-1 flex-col items-center gap-1">
              <span className="text-[10px] font-semibold">{d.orders || ""}</span>
              <div
                className="w-full rounded-t-md bg-primary/80 transition-all"
                style={{ height: `${Math.max(4, (d.orders / stats.maxDay) * 88)}px` }}
                title={`${d.label}: ${d.orders} orders, ${formatPKR(d.revenue)}`}
              />
              <span className="hidden text-[10px] text-muted-foreground sm:block">{d.label}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <div className="rounded-3xl border border-border bg-card p-4 shadow-card sm:p-5">
          <h2 className="flex items-center gap-2 text-lg font-medium">
            <Package className="h-5 w-5 text-primary" /> By pack
          </h2>
          <ul className="mt-3 space-y-2 text-sm">
            {stats.byPack.length === 0 && <li className="text-muted-foreground">No orders yet.</li>}
            {stats.byPack.map(([name, v]) => (
              <li key={name} className="flex justify-between gap-3">
                <span>{name}</span>
                <span className="text-muted-foreground">
                  {v.orders} · {formatPKR(v.revenue)}
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-3xl border border-border bg-card p-4 shadow-card sm:p-5">
          <h2 className="flex items-center gap-2 text-lg font-medium">
            <Wallet className="h-5 w-5 text-primary" /> Payment & status
          </h2>
          <ul className="mt-3 space-y-2 text-sm">
            {stats.byPayment.map(([name, n]) => (
              <li key={name} className="flex justify-between gap-3">
                <span className="capitalize">{name === "cod" ? "Cash on Delivery" : name}</span>
                <span className="text-muted-foreground">{n}</span>
              </li>
            ))}
            {stats.byStatus.map(([name, n]) => (
              <li key={name} className="flex justify-between gap-3">
                <span className="capitalize">{name.replace(/_/g, " ")}</span>
                <span className="text-muted-foreground">{n}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-3xl border border-border bg-card p-4 shadow-card sm:p-5">
          <h2 className="text-lg font-medium">Visitors</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Average order value: <strong className="text-foreground">{formatPKR(stats.avgOrder)}</strong>
          </p>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Pending (unconfirmed) orders:{" "}
            <strong className="text-foreground">{stats.pendingShare}%</strong> of all orders.
            Checkout abandonment (started vs purchased) is measured in PostHog/GA4 funnels once
            visitor data accumulates — it is not guessed here.
          </p>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {analyticsEnabled()
              ? "Google Analytics is connected — visitor, traffic source and funnel data is in GA4 (view item, add to cart, begin checkout, purchase events are firing)."
              : "Google Analytics events (page views, view item, add to cart, begin checkout, purchase) are built in and will start recording as soon as the RoseCare GA4 measurement ID is added to the deployment. Until then, visitor numbers are not collected."}
          </p>
        </div>
      </div>

      <div className="rounded-3xl border border-border bg-card p-4 shadow-card sm:p-5">
        <h2 className="text-lg font-medium">Analytics systems</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {[
            ["Google Analytics (GA4)", analyticsEnabled()],
            ["PostHog (events, funnels, recordings)", isPostHogConfigured()],
            ["Microsoft Clarity (heatmaps, recordings)", isClarityConfigured()],
          ].map(([name, live]) => (
            <li key={name as string} className="flex items-center justify-between gap-3">
              <span>{name}</span>
              <span
                className={
                  live
                    ? "rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800"
                    : "rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800"
                }
              >
                {live ? "Live" : "Waiting for key"}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          Funnels: Visit → Product → Checkout → Purchase and Pack select → Checkout → Payment →
          Purchase. Customer names, phone numbers, emails, addresses and payment details are
          never sent to analytics; checkout forms are masked in recordings.
        </p>
      </div>
    </div>
  );
}
