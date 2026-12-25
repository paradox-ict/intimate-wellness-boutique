import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import {
  BarChart3,
  ExternalLink,
  Eye,
  Filter,
  Loader2,
  Package,
  RefreshCw,
  ShoppingCart,
  Users,
  Wallet,
} from "lucide-react";
import { ordersQuery, type Order } from "@/lib/admin-queries";
import { formatPKR } from "@/lib/format";
import { analyticsEnabled } from "@/lib/analytics";
import { isPostHogConfigured } from "@/lib/posthog";
import { isClarityConfigured } from "@/lib/clarity";
import { supabase } from "@/integrations/supabase/client";
import { getVisitorStats, type VisitorStats } from "@/lib/visitor-stats.functions";

export const Route = createFileRoute("/_authenticated/admin/analytics")({
  component: AnalyticsPage,
});

const DAY = 24 * 60 * 60 * 1000;

function isPaid(o: Order): boolean {
  return o.status === "delivered" || o.payment_status === "verified";
}

const visitorStatsQuery = {
  queryKey: ["admin", "visitor-stats"],
  queryFn: async (): Promise<VisitorStats> => {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return { configured: false };
    return getVisitorStats({ data: { accessToken: token } });
  },
  staleTime: 0,
  refetchInterval: 15_000,
  refetchOnWindowFocus: true,
};

function AnalyticsPage() {
  const { data: orders, isLoading, error, dataUpdatedAt, isFetching, refetch } =
    useQuery({ ...ordersQuery, refetchInterval: 15_000 });
  const visitors = useQuery(visitorStatsQuery);

  const stats = useMemo(() => {
    const all = orders ?? [];
    const list = all.filter((o) => o.status !== "cancelled");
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
      recent: all.slice(0, 8),
      avgOrder: list.length ? Math.round(sum(list) / list.length) : 0,
      pending: list.filter((o) => o.status === "pending").length,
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
    return (
      <div className="py-12 text-center">
        <p className="text-sm text-destructive">Could not load analytics.</p>
        <button
          type="button"
          onClick={() => void refetch()}
          className="mt-3 inline-flex min-h-10 items-center gap-1.5 rounded-full border border-border px-4 py-2 text-sm font-medium"
        >
          <RefreshCw className="h-4 w-4" /> Try again
        </button>
      </div>
    );
  }

  const v = visitors.data;
  const funnelMax = v?.configured ? Math.max(1, ...v.funnel.map((f) => f.count)) : 1;

  return (
    <div className="space-y-4 tabular-nums sm:space-y-6">
      <div>
        <h1 className="text-3xl font-light sm:text-4xl">Analytics</h1>
        <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
            Live · refreshes every 15 seconds
            {dataUpdatedAt
              ? ` · updated ${new Date(dataUpdatedAt).toLocaleTimeString("en-PK", { hour: "numeric", minute: "2-digit", second: "2-digit" })}`
              : ""}
          </span>
          <button
            type="button"
            onClick={() => {
              void refetch();
              void visitors.refetch();
            }}
            className="inline-flex min-h-8 items-center gap-1 rounded-full border border-border px-3 py-1 font-medium text-foreground transition-colors hover:border-primary/40"
          >
            <RefreshCw className={isFetching ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"} />
            Refresh now
          </button>
        </p>
      </div>

      {/* Visitors + funnel (PostHog) */}
      <div className="grid gap-3 lg:grid-cols-2">
        <div className="rounded-3xl border border-border bg-card p-4 shadow-card sm:p-5">
          <h2 className="flex items-center gap-2 text-lg font-medium">
            <Users className="h-5 w-5 text-primary" /> Visitors
          </h2>
          {visitors.isLoading ? (
            <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading visitor data…
            </p>
          ) : v?.configured ? (
            <>
              <div className="mt-3 grid grid-cols-2 gap-3">
                {[
                  ["Visitors · 24h", v.visitors24h],
                  ["Page views · 24h", v.pageviews24h],
                  ["Visitors · 7 days", v.visitors7d],
                  ["Page views · 7 days", v.pageviews7d],
                ].map(([label, n]) => (
                  <div key={label as string} className="rounded-2xl bg-muted/60 p-3">
                    <p className="text-2xl font-light">{n as number}</p>
                    <p className="text-xs text-muted-foreground">{label}</p>
                  </div>
                ))}
              </div>
              {v.topPages.length > 0 && (
                <ul className="mt-4 space-y-1.5 text-sm">
                  {v.topPages.map((p) => (
                    <li key={p.path} className="flex justify-between gap-3">
                      <span className="min-w-0 truncate">{p.path}</span>
                      <span className="text-muted-foreground">{p.views} views</span>
                    </li>
                  ))}
                </ul>
              )}
              {v.sources.length > 0 && (
                <p className="mt-3 text-xs text-muted-foreground">
                  Sources (7d): {v.sources.map((s) => `${s.source} ${s.visitors}`).join(" · ")}
                </p>
              )}
            </>
          ) : (
            <div className="mt-3 space-y-3 text-sm leading-relaxed text-muted-foreground">
              <p>
                Visitor tracking is <strong className="text-foreground">live on the store</strong>{" "}
                (GA4, PostHog and Clarity are recording). Showing those numbers inside this
                dashboard needs one server key that is not set yet — until then, open them
                directly:
              </p>
              <div className="flex flex-wrap gap-2">
                {[
                  ["PostHog", "https://us.posthog.com/project/844463"],
                  ["Google Analytics", "https://analytics.google.com/"],
                  ["Clarity recordings", "https://clarity.microsoft.com/projects/view/zyh1cxa8o8"],
                ].map(([label, href]) => (
                  <a
                    key={label}
                    href={href}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-border px-4 py-2 font-medium text-foreground transition-colors hover:border-primary/40"
                  >
                    {label} <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="rounded-3xl border border-border bg-card p-4 shadow-card sm:p-5">
          <h2 className="flex items-center gap-2 text-lg font-medium">
            <Filter className="h-5 w-5 text-primary" /> Customer funnel · 7 days
          </h2>
          {v?.configured ? (
            <ul className="mt-4 space-y-2.5">
              {v.funnel.map((f, i) => {
                const prev = i === 0 ? f.count : (v.funnel[i - 1]?.count ?? 0);
                const pct = prev > 0 ? Math.round((f.count / prev) * 100) : 0;
                return (
                  <li key={f.step}>
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span>{f.step}</span>
                      <span className="text-muted-foreground">
                        {f.count} people{i > 0 ? ` · ${pct}% of previous` : ""}
                      </span>
                    </div>
                    <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary/80 transition-all"
                        style={{ width: `${Math.max(2, (f.count / funnelMax) * 100)}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              The funnel (visit → product → pack → checkout → payment → purchase) is being
              recorded in PostHog and GA4 from 25 Dec. It will appear here once the dashboard
              key is set; until then it is visible in PostHog under Funnels. No numbers are
              guessed here.
            </p>
          )}
          <p className="mt-4 text-sm text-muted-foreground">
            Average order value:{" "}
            <strong className="text-foreground">{formatPKR(stats.avgOrder)}</strong> · Pending
            orders waiting: <strong className="text-foreground">{stats.pending}</strong>
          </p>
        </div>
      </div>

      {/* Orders windows */}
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
        <p className="mt-2 text-xs text-muted-foreground">
          Cancelled orders excluded. “Paid” = delivered or payment-verified only.
        </p>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <div className="rounded-3xl border border-border bg-card p-4 shadow-card sm:p-5">
          <h2 className="flex items-center gap-2 text-lg font-medium">
            <Package className="h-5 w-5 text-primary" /> By pack
          </h2>
          <ul className="mt-3 space-y-2 text-sm">
            {stats.byPack.length === 0 && <li className="text-muted-foreground">No orders yet.</li>}
            {stats.byPack.map(([name, val]) => (
              <li key={name} className="flex justify-between gap-3">
                <span>{name}</span>
                <span className="text-muted-foreground">
                  {val.orders} · {formatPKR(val.revenue)}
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
            {stats.byPayment.length === 0 && (
              <li className="text-muted-foreground">No orders yet.</li>
            )}
          </ul>
        </div>
        <div className="rounded-3xl border border-border bg-card p-4 shadow-card sm:p-5">
          <h2 className="flex items-center gap-2 text-lg font-medium">
            <ShoppingCart className="h-5 w-5 text-primary" /> Latest orders
          </h2>
          <ul className="mt-3 space-y-2 text-sm">
            {stats.recent.length === 0 && (
              <li className="text-muted-foreground">No orders yet.</li>
            )}
            {stats.recent.map((o) => (
              <li key={o.id} className="flex items-baseline justify-between gap-3">
                <span className="min-w-0">
                  <span className="font-medium">{o.order_number}</span>{" "}
                  <span className="text-muted-foreground">
                    {o.bundle_name} · {o.city}
                  </span>
                </span>
                <span className="shrink-0 text-muted-foreground">
                  {formatPKR(o.total)} · {o.status}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="rounded-3xl border border-border bg-card p-4 shadow-card sm:p-5">
        <h2 className="flex items-center gap-2 text-lg font-medium">
          <Eye className="h-5 w-5 text-primary" /> Analytics systems
        </h2>
        <ul className="mt-3 space-y-2 text-sm">
          {(
            [
              ["Google Analytics (GA4)", analyticsEnabled(), "https://analytics.google.com/"],
              ["PostHog (events, funnels)", isPostHogConfigured(), "https://us.posthog.com/project/844463"],
              ["Microsoft Clarity (heatmaps, recordings)", isClarityConfigured(), "https://clarity.microsoft.com/projects/view/zyh1cxa8o8"],
            ] as const
          ).map(([name, live, href]) => (
            <li key={name} className="flex items-center justify-between gap-3">
              <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 hover:text-primary">
                {name} <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
              </a>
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
          Customer names, phone numbers, emails, addresses and payment details are never sent
          to analytics; checkout forms are masked in recordings.
        </p>
      </div>
    </div>
  );
}
