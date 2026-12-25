// PostHog analytics for RoseCare (owner instruction 2026-12-25).
//
// Privacy-first configuration (same proven pattern as GrabnGear):
// - Activates ONLY when VITE_POSTHOG_KEY is set (Vercel env). The project
//   key (phc_...) is public by design — it can only send events INTO the
//   project, never read data. The personal API key (phx_...) must NEVER
//   be in frontend code; it belongs in a server env var only.
// - Autocapture is OFF: it would capture clicked element text, which on
//   checkout pages can contain names, addresses and order data. Every
//   event is explicit (see src/lib/analytics.ts) and carries only
//   pack/order aggregates — never name, phone, email or address.
// - Session recording masks ALL inputs and any [data-ph-mask] element.
// - capture_pageview is manual (SPA route changes in __root), and page
//   URLs are stripped of query strings — track/success links carry the
//   customer's phone number in the query, which must never be sent.
// - The SDK is lazy-loaded after first paint; if it fails to load or the
//   key is absent, every call is a safe no-op and the store never breaks.

const PH_KEY =
  (import.meta.env?.["VITE_POSTHOG_KEY"] as string | undefined)?.trim() || "";
const PH_HOST =
  (import.meta.env?.["VITE_POSTHOG_HOST"] as string | undefined)?.trim() ||
  "https://us.i.posthog.com";

type PostHogClient = {
  init: (key: string, opts: Record<string, unknown>) => void;
  capture: (event: string, props?: Record<string, unknown>) => void;
  register: (props: Record<string, unknown>) => void;
};

let client: PostHogClient | null = null;
let initStarted = false;
// Events fired before the SDK finishes loading are queued (bounded) and
// flushed on init, so early pageviews/product views are not lost.
const queue: Array<[string, Record<string, unknown> | undefined]> = [];

export function isPostHogConfigured(): boolean {
  return Boolean(PH_KEY);
}

/** Load + init PostHog once. Safe to call repeatedly; no-op without key. */
export function initPostHog(): void {
  if (!PH_KEY || initStarted || typeof window === "undefined") return;
  initStarted = true;
  const start = () => {
    import("posthog-js")
      .then((mod) => {
        const posthog = (mod.default || mod) as unknown as PostHogClient;
        posthog.init(PH_KEY, {
          api_host: PH_HOST,
          autocapture: false,
          capture_pageview: false, // manual SPA pageviews, no duplicates
          capture_pageleave: true,
          disable_session_recording: false,
          session_recording: {
            maskAllInputs: true,
            maskTextSelector: "[data-ph-mask]",
          },
          persistence: "localStorage+cookie",
          respect_dnt: true,
          // Never send form contents, element text or PII automatically,
          // and strip query strings from every URL property (track and
          // order-success links carry the customer's phone in the query).
          // NOTE: sanitize_properties breaks events on posthog-js 1.466+
          // (server 400 "missing event name", verified live 2026-12-25).
          // before_send is the supported hook: clean properties, keep event.
          before_send: (event: {
            properties?: Record<string, unknown>;
          } | null) => {
            if (!event) return null;
            const props = event.properties ?? {};
            for (const k of Object.keys(props)) {
              // Never delete PostHog's own $-props or the `token` prop
              // (that IS the project key — deleting it drops every event,
              // verified live 2026-12-25).
              if (
                !k.startsWith("$") &&
                k !== "token" &&
                /password|otp|token|card|cvv|phone|email|address/i.test(k)
              ) {
                delete props[k];
              } else if (
                typeof props[k] === "string" &&
                /url|referrer/i.test(k)
              ) {
                props[k] = (props[k] as string).split("?")[0];
              }
            }
            event.properties = props;
            return event;
          },
        });
        client = posthog;
        for (const [event, props] of queue.splice(0)) {
          try {
            client.capture(event, props);
          } catch {
            /* never break the store */
          }
        }
      })
      .catch(() => {
        /* analytics failure must never break the website */
      });
  };
  // After first paint / idle, so analytics never blocks rendering.
  if ("requestIdleCallback" in window) {
    (window as unknown as { requestIdleCallback: (cb: () => void, o: object) => void })
      .requestIdleCallback(start, { timeout: 3000 });
  } else {
    setTimeout(start, 1200);
  }
}

/** Send a PostHog event. No-op when not configured; queued until loaded. */
export function phCapture(event: string, props?: Record<string, unknown>): void {
  if (!PH_KEY || typeof window === "undefined") return;
  try {
    if (client) client.capture(event, props);
    else if (queue.length < 50) queue.push([event, props]);
  } catch {
    /* never break the store */
  }
}
