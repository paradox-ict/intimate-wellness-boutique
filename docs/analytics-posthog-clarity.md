# RoseCare analytics — GA4 + PostHog + Microsoft Clarity

Owner instruction 2026-12-25. All three systems are env-gated: without
their key in Vercel they are safe no-ops and load no third-party script.

| System | Env vars (Vercel) | Purpose |
| --- | --- | --- |
| GA4 | `VITE_GA4_MEASUREMENT_ID` (G-G6F41H8D4H, live) | Visitors, sources, ecommerce funnel |
| PostHog | `VITE_POSTHOG_KEY` (phc_…), `VITE_POSTHOG_HOST` | Events, funnels, session recording |
| Clarity | `VITE_CLARITY_PROJECT_ID` | Heatmaps, recordings, rage/dead clicks |

The PostHog project key and Clarity project ID are public by design.
Never put a PostHog personal API key (phx_…) in frontend env.

## Events (src/lib/analytics.ts, dual-sent to GA4 + PostHog)

- `$pageview` / `page_view` — SPA route changes, query string stripped
  (track/success links carry the customer's phone in the query).
- `product_viewed` / `view_item` — pack name + price.
- `pack_selected` / `select_item` — Single/Double/Trio tap.
- `add_to_cart` — Buy Now / Add to Bag.
- `checkout_started` / `begin_checkout` — pack + order value.
- `payment_method_selected` / `add_payment_info` — cod | easypaisa.
- `slip_uploaded` — event only, never the image or filename.
- `checkout_failed` — fixed reason codes only (slip_missing,
  invalid_phone, validation, server_rejected, network_error).
- `purchase` — only on genuine successful order, deduped by order
  number (sessionStorage), revenue + payment method. Revisiting the
  success page never re-fires it.

## Funnels to create in PostHog (2 minutes once the account exists)

1. Visit → Product → Checkout → Purchase:
   `$pageview` → `product_viewed` → `checkout_started` → `purchase`
2. Pack select → Checkout → Payment → Purchase:
   `pack_selected` → `checkout_started` → `payment_method_selected`
   → `slip_uploaded` → `purchase`

## Privacy

- PostHog autocapture OFF; session recording masks all inputs and
  `[data-ph-mask]` elements; URL query strings stripped in
  `sanitize_properties`; PII-named properties dropped.
- Clarity: checkout, track and admin login forms carry
  `data-clarity-mask="true"`.
- Never sent: name, phone, email, address, password, OTP, payment
  details, slip contents.
- CSP in vercel.json allows only the analytics hosts above.
