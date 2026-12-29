// TEMPORARY one-time endpoint (2026-12-29): reduce bundle prices at the
// owner's instruction (Single Rs 1,250). Token-guarded (SHA-256 hash only
// in code), idempotent, removed immediately after use.
import { createFileRoute } from "@tanstack/react-router";
import { createHash, timingSafeEqual } from "node:crypto";

const TOKEN_HASH = "a66bba5df6c0da3c09ac51a7e6fa71723531d6de221bc5f1c4c6ef04d3795f55";

const TARGETS = [
  { id: "18267908-29a7-426f-91c1-17a83249d5f0", price: 1250, compare_at_price: 2500 },
  { id: "49dbcb5b-e1e3-49d0-8866-530f265219f2", price: 2050, compare_at_price: 5000 },
  { id: "5f240f5a-0f6e-44f5-a4c4-1d97b4fe813e", price: 2750, compare_at_price: 7500 },
];

export const Route = createFileRoute("/api/price-reduce-20261229")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const token = request.headers.get("x-price-token") ?? "";
        const hash = createHash("sha256").update(token).digest("hex");
        const ok =
          hash.length === TOKEN_HASH.length &&
          timingSafeEqual(Buffer.from(hash), Buffer.from(TOKEN_HASH));
        if (!ok) return new Response("forbidden", { status: 403 });

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const results = [];
        for (const t of TARGETS) {
          const { data, error } = await supabaseAdmin
            .from("bundles")
            .update({ price: t.price, compare_at_price: t.compare_at_price })
            .eq("id", t.id)
            .select("id,name,pieces,price,compare_at_price,free_delivery")
            .single();
          if (error) {
            return Response.json({ ok: false, error: error.message, results }, { status: 500 });
          }
          results.push(data);
        }
        return Response.json({ ok: true, bundles: results });
      },
    },
  },
});
