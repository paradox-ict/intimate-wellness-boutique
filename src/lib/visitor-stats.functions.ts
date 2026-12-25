import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/**
 * Visitor + funnel numbers for the admin Analytics dashboard, read
 * server-side from PostHog (HogQL Query API). Needs a PostHog personal
 * API key in POSTHOG_PERSONAL_API_KEY (server-only env, never shipped
 * to the browser). Without it this returns { configured: false } and
 * the dashboard shows an honest connect state instead of fake numbers.
 * Caller must be a signed-in admin (same pattern as notifyOrderStatus).
 */

export type VisitorStats =
  | { configured: false }
  | {
      configured: true;
      pageviews24h: number;
      visitors24h: number;
      pageviews7d: number;
      visitors7d: number;
      funnel: { step: string; count: number }[];
      topPages: { path: string; views: number }[];
      sources: { source: string; visitors: number }[];
    };

const schema = z.object({ accessToken: z.string().min(10).max(5000) });

async function hogql(key: string, projectId: string, query: string): Promise<unknown[][]> {
  const res = await fetch(`https://us.posthog.com/api/projects/${projectId}/query/`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query: { kind: "HogQLQuery", query } }),
  });
  if (!res.ok) throw new Error(`PostHog query failed: ${res.status}`);
  const json = (await res.json()) as { results?: unknown[][] };
  return json.results ?? [];
}

const num = (v: unknown) => (typeof v === "number" ? v : Number(v) || 0);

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

    const [totals, funnelRows, pageRows, sourceRows] = await Promise.all([
      hogql(
        key,
        projectId,
        `SELECT
           countIf(event = '$pageview' AND timestamp > now() - INTERVAL 1 DAY),
           uniqIf(person_id, event = '$pageview' AND timestamp > now() - INTERVAL 1 DAY),
           countIf(event = '$pageview' AND timestamp > now() - INTERVAL 7 DAY),
           uniqIf(person_id, event = '$pageview' AND timestamp > now() - INTERVAL 7 DAY)
         FROM events WHERE timestamp > now() - INTERVAL 7 DAY`,
      ),
      hogql(
        key,
        projectId,
        `SELECT event, uniq(person_id) FROM events
         WHERE timestamp > now() - INTERVAL 7 DAY
           AND event IN ('$pageview','product_viewed','pack_selected','checkout_started','payment_method_selected','purchase')
         GROUP BY event`,
      ),
      hogql(
        key,
        projectId,
        `SELECT properties.$pathname AS path, count() AS views FROM events
         WHERE event = '$pageview' AND timestamp > now() - INTERVAL 7 DAY
         GROUP BY path ORDER BY views DESC LIMIT 5`,
      ),
      hogql(
        key,
        projectId,
        `SELECT coalesce(nullIf(properties.$referring_domain, ''), 'Direct') AS source,
                uniq(person_id) AS visitors FROM events
         WHERE event = '$pageview' AND timestamp > now() - INTERVAL 7 DAY
         GROUP BY source ORDER BY visitors DESC LIMIT 5`,
      ),
    ]);

    const t = totals[0] ?? [];
    const byEvent = new Map(funnelRows.map((r) => [String(r[0]), num(r[1])]));
    const steps: [string, string][] = [
      ["Visited site", "$pageview"],
      ["Viewed product", "product_viewed"],
      ["Selected a pack", "pack_selected"],
      ["Started checkout", "checkout_started"],
      ["Chose payment", "payment_method_selected"],
      ["Purchased", "purchase"],
    ];
    return {
      configured: true,
      pageviews24h: num(t[0]),
      visitors24h: num(t[1]),
      pageviews7d: num(t[2]),
      visitors7d: num(t[3]),
      funnel: steps.map(([step, ev]) => ({ step, count: byEvent.get(ev) ?? 0 })),
      topPages: pageRows.map((r) => ({ path: String(r[0] ?? "/"), views: num(r[1]) })),
      sources: sourceRows.map((r) => ({ source: String(r[0] ?? "Direct"), visitors: num(r[1]) })),
    };
  });
