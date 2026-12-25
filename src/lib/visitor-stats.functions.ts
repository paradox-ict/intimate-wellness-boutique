import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/**
 * Visitor activity for the admin Analytics dashboard, read server-side
 * from PostHog (HogQL Query API). Needs a PostHog personal API key in
 * POSTHOG_PERSONAL_API_KEY (server-only env, never shipped to the
 * browser; scope needed: query:read on project 844463). Without it
 * this returns { configured: false } and the dashboard shows an honest
 * connect state instead of fake numbers. Caller must be a signed-in
 * admin. Only anonymous aggregates leave PostHog — no names, phones,
 * emails or addresses are ever queried.
 */

export type FunnelStep = { step: string; count: number };
export type ActivityItem = {
  event: string;
  at: string;
  path: string | null;
  pack: string | null;
  detail: string | null;
};

export type LiveVisitorStats = {
      configured: true;
      visitorsNow: number;
      visitorsToday: number;
      pageviewsToday: number;
      visitors24h: number;
      pageviews24h: number;
      visitors7d: number;
      pageviews7d: number;
      funnelToday: FunnelStep[];
      funnel7d: FunnelStep[];
      topPages: { path: string; views: number }[];
      sources: { source: string; visitors: number }[];
      devices: { device: string; visitors: number }[];
      countries: { country: string; visitors: number }[];
      activity: ActivityItem[];
    };

export type VisitorStats =
  | { configured: false }
  | { configured: true; error: string }
  | LiveVisitorStats;

const schema = z.object({ accessToken: z.string().min(10).max(5000) });

async function hogql(key: string, projectId: string, query: string): Promise<unknown[][]> {
  const res = await fetch(`https://us.posthog.com/api/projects/${projectId}/query/`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query: { kind: "HogQLQuery", query } }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`PostHog query failed (${res.status}) ${body.slice(0, 160)}`);
  }
  const json = (await res.json()) as { results?: unknown[][] };
  return json.results ?? [];
}

const num = (v: unknown) => (typeof v === "number" ? v : Number(v) || 0);
const str = (v: unknown) => (v == null || v === "" ? null : String(v));

// Pakistan is UTC+5 year-round: start of today in PKT, expressed in UTC.
const TODAY_PKT = "toStartOfDay(now() + INTERVAL 5 HOUR) - INTERVAL 5 HOUR";
const FUNNEL_EVENTS =
  "'$pageview','product_viewed','pack_selected','checkout_started','payment_method_selected','purchase'";
const STEPS: [string, string][] = [
  ["Visited the store", "$pageview"],
  ["Saw the product", "product_viewed"],
  ["Selected a pack", "pack_selected"],
  ["Started checkout", "checkout_started"],
  ["Chose payment", "payment_method_selected"],
  ["Placed the order", "purchase"],
];

function toFunnel(rows: unknown[][]): FunnelStep[] {
  const byEvent = new Map(rows.map((r) => [String(r[0]), num(r[1])]));
  return STEPS.map(([step, ev]) => ({ step, count: byEvent.get(ev) ?? 0 }));
}

export const getVisitorStats = createServerFn({ method: "POST" })
  .validator((data: z.infer<typeof schema>) => schema.parse(data))
  .handler(async ({ data }): Promise<VisitorStats> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const {
      data: { user },
      error: authErr,
    } = await supabaseAdmin.auth.getUser(data.accessToken);
    if (authErr || !user) return { configured: false };
    const { data: isAdmin } = await supabaseAdmin.rpc("has_role", {
      _user_id: user.id,
      _role: "admin",
    });
    if (!isAdmin) return { configured: false };

    const key = process.env["POSTHOG_PERSONAL_API_KEY"]?.trim();
    if (!key) return { configured: false };
    const projectId = process.env["POSTHOG_PROJECT_ID"]?.trim() || "844463";

    try {
      const [totals, funnelTodayRows, funnel7dRows, pageRows, sourceRows, deviceRows, countryRows, activityRows] =
        await Promise.all([
          hogql(
            key,
            projectId,
            `SELECT
               uniqIf(person_id, event = '$pageview' AND timestamp > now() - INTERVAL 30 MINUTE),
               uniqIf(person_id, event = '$pageview' AND timestamp >= ${TODAY_PKT}),
               countIf(event = '$pageview' AND timestamp >= ${TODAY_PKT}),
               uniqIf(person_id, event = '$pageview' AND timestamp > now() - INTERVAL 1 DAY),
               countIf(event = '$pageview' AND timestamp > now() - INTERVAL 1 DAY),
               uniqIf(person_id, event = '$pageview'),
               countIf(event = '$pageview')
             FROM events WHERE timestamp > now() - INTERVAL 7 DAY`,
          ),
          hogql(
            key,
            projectId,
            `SELECT event, uniq(person_id) FROM events
             WHERE timestamp >= ${TODAY_PKT} AND event IN (${FUNNEL_EVENTS})
             GROUP BY event`,
          ),
          hogql(
            key,
            projectId,
            `SELECT event, uniq(person_id) FROM events
             WHERE timestamp > now() - INTERVAL 7 DAY AND event IN (${FUNNEL_EVENTS})
             GROUP BY event`,
          ),
          hogql(
            key,
            projectId,
            `SELECT coalesce(nullIf(properties.path, ''), properties.$pathname, '/') AS path,
                    count() AS views
             FROM events
             WHERE event = '$pageview' AND timestamp > now() - INTERVAL 7 DAY
             GROUP BY path ORDER BY views DESC LIMIT 6`,
          ),
          hogql(
            key,
            projectId,
            `SELECT coalesce(nullIf(properties.$referring_domain, ''), 'Direct / WhatsApp') AS source,
                    uniq(person_id) AS visitors
             FROM events
             WHERE event = '$pageview' AND timestamp > now() - INTERVAL 7 DAY
             GROUP BY source ORDER BY visitors DESC LIMIT 5`,
          ),
          hogql(
            key,
            projectId,
            `SELECT coalesce(nullIf(properties.$device_type, ''), 'Unknown') AS device,
                    uniq(person_id) AS visitors
             FROM events
             WHERE event = '$pageview' AND timestamp > now() - INTERVAL 7 DAY
             GROUP BY device ORDER BY visitors DESC LIMIT 5`,
          ),
          hogql(
            key,
            projectId,
            `SELECT coalesce(nullIf(properties.$geoip_country_name, ''), 'Unknown') AS country,
                    uniq(person_id) AS visitors
             FROM events
             WHERE event = '$pageview' AND timestamp > now() - INTERVAL 7 DAY
             GROUP BY country ORDER BY visitors DESC LIMIT 5`,
          ),
          hogql(
            key,
            projectId,
            `SELECT event, timestamp,
                    coalesce(nullIf(properties.path, ''), properties.$pathname) AS path,
                    properties.pack_name AS pack,
                    coalesce(properties.payment_method, properties.reason) AS detail
             FROM events
             WHERE timestamp > now() - INTERVAL 7 DAY
               AND event IN (${FUNNEL_EVENTS},'add_to_cart','slip_uploaded','checkout_failed')
             ORDER BY timestamp DESC LIMIT 25`,
          ),
        ]);

      const t = totals[0] ?? [];
      return {
        configured: true,
        visitorsNow: num(t[0]),
        visitorsToday: num(t[1]),
        pageviewsToday: num(t[2]),
        visitors24h: num(t[3]),
        pageviews24h: num(t[4]),
        visitors7d: num(t[5]),
        pageviews7d: num(t[6]),
        funnelToday: toFunnel(funnelTodayRows),
        funnel7d: toFunnel(funnel7dRows),
        topPages: pageRows.map((r) => ({ path: String(r[0] ?? "/"), views: num(r[1]) })),
        sources: sourceRows.map((r) => ({ source: String(r[0] ?? "Direct"), visitors: num(r[1]) })),
        devices: deviceRows.map((r) => ({ device: String(r[0] ?? "Unknown"), visitors: num(r[1]) })),
        countries: countryRows.map((r) => ({ country: String(r[0] ?? "Unknown"), visitors: num(r[1]) })),
        activity: activityRows.map((r) => ({
          event: String(r[0]),
          at: String(r[1]),
          path: str(r[2]),
          pack: str(r[3]),
          detail: str(r[4]),
        })),
      };
    } catch (e) {
      return {
        configured: true,
        error: e instanceof Error ? e.message : "PostHog query failed",
      };
    }
  });
