// Microsoft Clarity for RoseCare (owner instruction 2026-12-25):
// session recordings, click/scroll heatmaps, rage/dead-click and
// excessive-scroll detection — all provided by Clarity itself once the
// official tag loads. Same proven pattern as GrabnGear.
//
// Privacy:
// - Activates ONLY when VITE_CLARITY_PROJECT_ID is set (Vercel env).
//   The project ID is public by design (it is in every page's HTML).
// - Clarity masks sensitive input content by default; on top of that,
//   checkout/track/admin/login forms carry data-clarity-mask="true" so
//   names, phone numbers, emails and addresses are never recorded.
// - The tag loads async after first paint; failure is a silent no-op.

const CLARITY_ID =
  (import.meta.env?.["VITE_CLARITY_PROJECT_ID"] as string | undefined)?.trim() || "";

let started = false;

export function isClarityConfigured(): boolean {
  return Boolean(CLARITY_ID);
}

type ClarityFn = ((...args: unknown[]) => void) & { q?: unknown[] };

/** Inject the official Clarity tag once. No-op without a project ID. */
export function initClarity(): void {
  if (!CLARITY_ID || started || typeof window === "undefined") return;
  started = true;
  // Create the stub immediately so early clarityTag() calls queue
  // instead of being lost while the script loads on idle.
  try {
    const w = window as unknown as { clarity?: ClarityFn };
    w.clarity =
      w.clarity ||
      function (...args: unknown[]) {
        (w.clarity!.q = w.clarity!.q || []).push(args);
      };
  } catch {
    /* no-op */
  }
  const start = () => {
    try {
      const w = window as unknown as { clarity?: ClarityFn };
      w.clarity =
        w.clarity ||
        function (...args: unknown[]) {
          (w.clarity!.q = w.clarity!.q || []).push(args);
        };
      const script = document.createElement("script");
      script.async = true;
      script.src = `https://www.clarity.ms/tag/${CLARITY_ID}`;
      const first = document.getElementsByTagName("script")[0];
      first?.parentNode?.insertBefore(script, first);
      // Tell Clarity consent is granted for analytics cookies; masking
      // above still protects every personal field.
      w.clarity("consent");
    } catch {
      /* analytics failure must never break the website */
    }
  };
  if ("requestIdleCallback" in window) {
    (window as unknown as { requestIdleCallback: (cb: () => void, o: object) => void })
      .requestIdleCallback(start, { timeout: 3000 });
  } else {
    setTimeout(start, 1200);
  }
}

/** Tag the current Clarity session (e.g. funnel stage). No PII, ever. */
export function clarityTag(key: string, value: string): void {
  if (!CLARITY_ID || typeof window === "undefined") return;
  try {
    (window as unknown as { clarity?: ClarityFn }).clarity?.("set", key, value);
  } catch {
    /* no-op */
  }
}
