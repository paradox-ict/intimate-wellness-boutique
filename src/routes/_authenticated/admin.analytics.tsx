import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  Activity,
  BarChart3,
  ExternalLink,
  Eye,
  Globe,
  Loader2,
  MonitorSmartphone,
  Package,
  RefreshCw,
  ShoppingBag,
  TrendingDown,
  Users,
  Video,
  Wallet,
} from "lucide-react";
import { ordersQuery, type Order } from "@/lib/admin-queries";
import { formatPKR } from "@/lib/format";
import { analyticsEnabled } from "@/lib/analytics";
import { isPostHogConfigured } from "@/lib/posthog";
import { isClarityConfigured } from "@/lib/clarity";
import { supabase } from "@/integrations/supabase/client";
import { getVisitorStats, type LiveVisitorStats, type VisitorStats } from "@/lib/visitor-stats.functions";

export const Route = createFileRoute("/_authenticated/admin/analytics")({
  component: AnalyticsPage,
});

const DAY = 24 * 60 * 60 * 1000;
const isPaid = (o: Order) => o.status === "delivered" || o.payment_status === "verified";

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
  refetchIntervalInBackground: false,
  refetchOnWindowFocus: true,
};

const EVENT_LABEL: Record<string, string> = {
  $pageview: "Opened a page",
  product_viewed: "Saw the product",
  pack_selected: "Selected a pack",
  add_to_cart: "Added to bag",
  checkout_started: "Started checkout",
  payment_method_selected: "Chose payment",
  slip_uploaded: "Uploaded payment slip",
  checkout_failed: "Checkout stopped",
  purchase: "Placed an order",
};

function timeAgo(iso: string): string {
  const mins = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hr ago`;
  return `${Math.floor(hrs / 24)} day ago`;
}

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-3xl border border-border bg-card p-4 shadow-card sm:p-5 ${className}`}>
      {children}
    </section>
  );
}

function BigNumber({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-2xl bg-muted/60 p-3.5">
      <p className="text-3xl font-light leading-none sm:text-4xl">{value}</p>
      <p className="mt-1.5 text-xs font-medium text-muted-foreground">{label}</p>
      {sub ? <p className="text-xs text-muted-foreground">{sub}</p> : null}
    </div>
  );
}

function RankList({ rows, unit }: { rows: { name: string; n: number }[]; unit: string }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  if (rows.length === 0)
    return <p className="mt-3 text-sm text-muted-foreground">No data yet — collecting since 25 Dec.</p>;
  return (
    <ul className="mt-3 space-y-2.5">
      {rows.map((r) => (
        <li key={r.name}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate">{r.name}</span>
            <span className="shrink-0 text-muted-foreground">
              {r.n} {unit}
            </span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-primary/70" style={{ width: `${(r.n / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function AnalyticsPage() {
  const { data: orders, isLoading, error, dataUpdatedAt, isFetching, refetch } =
    useQuery({ ...ordersQuery, refetchInterval: 15_000, refetchIntervalInBackground: false });
  const visitors = useQuery(visitorStatsQuery);
  const [funnelRange, setFunnelRange] = useState<"today" | "7d">("7d");

  const stats = useMemo(() => {
    const all = orders ?? [];
    const list = all.filter((o) => o.status !== "cancelled");
    const now = Date.now();
    const inWindow = (ms: number) => list.filter((o) => now - new Date(o.created_at).getTime() <= ms);
    const sum = (rows: Order[]) => rows.reduce((s, o) => s + o.total, 0);
    const windows = [
      { label: "Today (24h)", rows: inWindow(DAY) },
      { label: "Last 7 days", rows: inWindow(7 * DAY) },
      { label: "Last 30 days", rows: inWindow(30 * DAY) },
      { label: "All time", rows: list },
    ].map((w) => ({
      label: w.label,
      orders: w.rows.length,
      revenue: sum(w.rows),
      paid: sum(w.rows.filter(isPaid)),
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
      const rows = list.filter((o) => {
        const t = new Date(o.created_at).getTime();
        return t >= start.getTime() && t < start.getTime() + DAY;
      });
      return {
        label: start.toLocaleDateString("en-PK", { day: "numeric", month: "short" }),
        orders: rows.length,
        revenue: sum(rows),
      };
    });
    return {
      windows,
      byPack: [...byPack.entries()].sort((a, b) => b[1].orders - a[1].orders),
      byPayment: [...byPayment.entries()],
      byStatus: [...byStatus.entries()],
      days,
      maxDay: Math.max(1, ...days.map((d) => d.orders)),
      recent: all.slice(0, 8),
      avgOrder: list.length ? Math.round(sum(list) / list.length) : 0,
      pending: list.filter((o) => o.status === "pending").length,
      ordersToday: windows[0]?.orders ?? 0,
    };
  }, [orders]);

  if (isLoading)
    return (
      <div className="grid place-items-center py-24">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  if (error)
    return (
      <div className="py-12 text-center">
        <p className="text-sm text-destructive">Could not load analytics.</p>
        <button
          type="button"
          onClick={() => void refetch()}
          className="mt-3 inline-flex min-h-12 items-center gap-1.5 rounded-full border border-border px-5 text-sm font-medium"
        >
          <RefreshCw className="h-4 w-4" /> Try again
        </button>
      </div>
    );

  const v = visitors.data;
  const live: LiveVisitorStats | null = v?.configured && !("error" in v) ? v : null;
  const funnel = live ? (funnelRange === "today" ? live.funnelToday : live.funnel7d) : [];
  const funnelMax = Math.max(1, ...funnel.map((f) => f.count));
  const updatedAt = Math.max(dataUpdatedAt || 0, visitors.dataUpdatedAt || 0);

  return (
    <div className="space-y-4 tabular-nums sm:space-y-5">
      <div>
        <h1 className="text-3xl font-light sm:text-4xl">What visitors are doing</h1>
        <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
            Live · updates every 15 seconds
            {updatedAt
              ? ` · updated ${new Date(updatedAt).toLocaleTimeString("en-PK", { hour: "numeric", minute: "2-digit", second: "2-digit" })}`
              : ""}
          </span>
          <button
            type="button"
            onClick={() => {
              void refetch();
              void visitors.refetch();
            }}
            className="inline-flex min-h-9 items-center gap-1 rounded-full border border-border px-3 font-medium text-foreground hover:border-primary/40"
          >
            <RefreshCw className={isFetching || visitors.isFetching ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"} />
            Refresh now
          </button>
        </p>
      </div>

      {/* ── Visitors right now ─────────────────────────────── */}
      <Card>
        <h2 className="flex items-center gap-2 text-lg font-medium">
          <Users className="h-5 w-5 text-primary" /> Visitors
        </h2>
        {visitors.isLoading ? (
          <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading visitor data…
          </p>
        ) : live ? (
          <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <BigNumber label="On the store now" sub="last 30 minutes" value={String(live.visitorsNow)} />
            <BigNumber label="Visitors today" value={String(live.visitorsToday)} />
            <BigNumber label="Pages opened today" value={String(live.pageviewsToday)} />
            <BigNumber label="Orders today" value={String(stats.ordersToday)} />
            <BigNumber label="Visitors · 7 days" value={String(live.visitors7d)} />
            <BigNumber label="Pages opened · 7 days" value={String(live.pageviews7d)} />
            <BigNumber label="Visitors · 24 hours" value={String(live.visitors24h)} />
            <BigNumber label="Waiting orders" sub="pending" value={String(stats.pending)} />
          </div>
        ) : (
          <div className="mt-3 space-y-3 text-sm leading-relaxed text-muted-foreground">
            <p>
              {v?.configured && "error" in v
                ? "Visitor data could not load right now. Tracking on the store is still recording — try Refresh, or open it directly:"
                : "Visitor tracking is live on the store and recording since 25 Dec. Numbers appear here once the dashboard key is set — until then, open them directly:"}
            </p>
            <div className="flex flex-wrap gap-2">
              {[
                ["PostHog visitors", "https://us.posthog.com/project/844463"],
                ["Google Analytics", "https://analytics.google.com/"],
                ["Clarity recordings", "https://clarity.microsoft.com/projects/view/zyh1cxa8o8"],
              ].map(([label, href]) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-12 items-center gap-1.5 rounded-full border border-border px-4 font-medium text-foreground hover:border-primary/40"
                >
                  {label} <ExternalLink className="h-3.5 w-3.5" />
                </a>
              ))}
            </div>
          </div>
        )}
      </Card>

      {/* ── Funnel: where people stop ──────────────────────── */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-medium">
            <TrendingDown className="h-5 w-5 text-primary" /> Where customers stop
          </h2>
          <div className="flex rounded-full border border-border p-1 text-sm">
            {(["today", "7d"] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setFunnelRange(r)}
                className={`min-h-9 rounded-full px-3.5 font-medium ${funnelRange === r ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
              >
                {r === "today" ? "Today" : "7 days"}
              </button>
            ))}
          </div>
        </div>
        {live ? (
          funnel.every((f) => f.count === 0) ? (
            <p className="mt-3 text-sm text-muted-foreground">
              No visitor activity in this period yet — data is collecting since 25 Dec.
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {funnel.map((f, i) => {
                const prev = i === 0 ? f.count : (funnel[i - 1]?.count ?? 0);
                const kept = prev > 0 ? Math.round((f.count / prev) * 100) : 0;
                const dropped = i > 0 ? Math.max(0, prev - f.count) : 0;
                return (
                  <li key={f.step}>
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="font-medium">
                        {i + 1}. {f.step}
                      </span>
                      <span className="shrink-0 text-muted-foreground">
                        <strong className="text-base text-foreground">{f.count}</strong> people
                        {i > 0 ? ` · ${kept}% continued` : ""}
                      </span>
                    </div>
                    <div className="mt-1 h-3 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary/80 transition-all duration-500"
                        style={{ width: `${Math.max(f.count ? 3 : 0, (f.count / funnelMax) * 100)}%` }}
                      />
                    </div>
                    {dropped > 0 ? (
                      <p className="mt-1 text-xs text-destructive">
                        {dropped} {dropped === 1 ? "person" : "people"} stopped before this step
                      </p>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">
            Visit → product → pack → checkout → payment → order. This fills in here once the
            dashboard key is set; it is already recording in PostHog.
          </p>
        )}
      </Card>

      {/* ── Live activity feed ─────────────────────────────── */}
      <Card>
        <h2 className="flex items-center gap-2 text-lg font-medium">
          <Activity className="h-5 w-5 text-primary" /> Latest visitor activity
        </h2>
        {live && live.activity.length > 0 ? (
          <ul className="mt-3 divide-y divide-border/60">
            {live.activity.map((a, i) => (
              <li key={`${a.at}-${i}`} className="flex items-baseline justify-between gap-3 py-2 text-sm">
                <span className="min-w-0">
                  <span className="font-medium">{EVENT_LABEL[a.event] ?? a.event}</span>
                  {a.pack ? <span className="text-muted-foreground"> · {a.pack}</span> : null}
                  {a.path ? <span className="text-muted-foreground"> · {a.path}</span> : null}
                  {a.detail ? <span className="text-muted-foreground"> · {a.detail.replace(/_/g, " ")}</span> : null}
                </span>
                <span className="shrink-0 text-xs text-muted-foreground">{timeAgo(a.at)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">
            {live
              ? "Nothing yet — activity will appear here as visitors browse."
              : "Visitor actions will appear here once the dashboard key is set. Names and phone numbers are never shown."}
          </p>
        )}
        <a
          href="https://clarity.microsoft.com/projects/view/zyh1cxa8o8"
          target="_blank"
          rel="noreferrer"
          className="mt-3 inline-flex min-h-12 items-center gap-2 rounded-full border border-border px-4 text-sm font-medium hover:border-primary/40"
        >
          <Video className="h-4 w-4 text-primary" /> Watch visitor recordings & heatmaps (Clarity)
          <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
        </a>
      </Card>

      {/* ── Pages / sources / devices / countries ──────────── */}
      <div className="grid gap-3 sm:grid-cols-2">
        <Card>
          <h2 className="flex items-center gap-2 text-lg font-medium">
            <Eye className="h-5 w-5 text-primary" /> Most opened pages
          </h2>
          <RankList rows={(live?.topPages ?? []).map((p) => ({ name: p.path, n: p.views }))} unit="views" />
        </Card>
        <Card>
          <h2 className="flex items-center gap-2 text-lg font-medium">
            <Globe className="h-5 w-5 text-primary" /> Where visitors come from
          </h2>
          <RankList rows={(live?.sources ?? []).map((s) => ({ name: s.source, n: s.visitors }))} unit="visitors" />
        </Card>
        <Card>
          <h2 className="flex items-center gap-2 text-lg font-medium">
            <MonitorSmartphone className="h-5 w-5 text-primary" /> Phone or computer
          </h2>
          <RankList rows={(live?.devices ?? []).map((d) => ({ name: d.device, n: d.visitors }))} unit="visitors" />
        </Card>
        <Card>
          <h2 className="flex items-center gap-2 text-lg font-medium">
            <Globe className="h-5 w-5 text-primary" /> Countries
          </h2>
          <RankList rows={(live?.countries ?? []).map((c) => ({ name: c.country, n: c.visitors }))} unit="visitors" />
        </Card>
      </div>

      {/* ── Orders ─────────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.windows.map((w) => (
          <Card key={w.label} className="!p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{w.label}</p>
            <p className="mt-2 text-2xl font-light">{w.orders} orders</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {formatPKR(w.revenue)} total · {formatPKR(w.paid)} paid
            </p>
          </Card>
        ))}
      </div>

      <Card>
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
          Average order {formatPKR(stats.avgOrder)}. Cancelled excluded; “paid” = delivered or
          payment-verified.
        </p>
      </Card>

      <div className="grid gap-3 md:grid-cols-3">
        <Card>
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
        </Card>
        <Card>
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
            {stats.byPayment.length === 0 && <li className="text-muted-foreground">No orders yet.</li>}
          </ul>
        </Card>
        <Card>
          <h2 className="flex items-center gap-2 text-lg font-medium">
            <ShoppingBag className="h-5 w-5 text-primary" /> Latest orders
          </h2>
          <ul className="mt-3 space-y-2 text-sm">
            {stats.recent.length === 0 && <li className="text-muted-foreground">No orders yet.</li>}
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
        </Card>
      </div>

      <Card>
        <h2 className="flex items-center gap-2 text-lg font-medium">
          <Eye className="h-5 w-5 text-primary" /> Tracking systems
        </h2>
        <ul className="mt-3 space-y-2 text-sm">
          {(
            [
              ["Google Analytics", analyticsEnabled(), "https://analytics.google.com/"],
              ["PostHog — visitors & funnel", isPostHogConfigured(), "https://us.posthog.com/project/844463"],
              ["Clarity — recordings & heatmaps", isClarityConfigured(), "https://clarity.microsoft.com/projects/view/zyh1cxa8o8"],
            ] as const
          ).map(([name, on, href]) => (
            <li key={name} className="flex items-center justify-between gap-3">
              <a href={href} target="_blank" rel="noreferrer" className="inline-flex min-h-9 items-center gap-1.5 hover:text-primary">
                {name} <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
              </a>
              <span
                className={
                  on
                    ? "rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800"
                    : "rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800"
                }
              >
                {on ? "Live" : "Waiting for key"}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-muted-foreground">
          Names, phone numbers, emails, addresses and payment details are never sent to
          analytics; checkout forms are masked in recordings.
        </p>
      </Card>
    </div>
  );
}
