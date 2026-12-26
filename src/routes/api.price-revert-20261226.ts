// TEMPORARY one-time endpoint (2026-12-26): revert bundle prices to the
// pre-24-Dec values at the owner's instruction. Token-guarded (SHA-256 hash
// only in code), idempotent, removed immediately after use.
import { createFileRoute } from "@tanstack/react-router";
import { createHash, timingSafeEqual } from "node:crypto";

const TOKEN_HASH = "3b6e26f7521b9541cff37b04ef626f88c530f1f92d1289429861dced5017fc86";

const TARGETS = [
  { id: "18267908-29a7-426f-91c1-17a83249d5f0", price: 1950, compare_at_price: 3200 },
  { id: "49dbcb5b-e1e3-49d0-8866-530f265219f2", price: 3450, compare_at_price: 6400 },
  { id: "5f240f5a-0f6e-44f5-a4c4-1d97b4fe813e", price: 4850, compare_at_price: 9600 },
];

export const Route = createFileRoute("/api/price-revert-20261226")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const token = request.headers.get("x-revert-token") ?? "";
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
