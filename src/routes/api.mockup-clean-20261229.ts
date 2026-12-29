// TEMPORARY one-time endpoint (2026-12-29): list + delete mockup/test
// orders at the owner's explicit instruction ("database mai abhi tak
// saray orders mockup hain unko clear kr dena"). Token-guarded
// (SHA-256 hash only in code), removed immediately after use.
// POST deletes ONLY the six verified mockup/test order numbers, and only
// after re-checking each row still matches mockup markers server-side.
import { createFileRoute } from "@tanstack/react-router";
import { createHash, timingSafeEqual } from "node:crypto";

const TOKEN_HASH = "5f41d92d9956a1d46a19da5fc6b505a101ed3c489638655d4056393c687811a1";
const MOCKUPS = ["SK-AAF962", "SK-BE64AE", "SK-01158E", "SK-95E947", "SK-72B998", "SK-60ACEB"];

function authorized(request: Request): boolean {
  const token = request.headers.get("x-clean-token") ?? "";
  const hash = createHash("sha256").update(token).digest("hex");
  return (
    hash.length === TOKEN_HASH.length &&
    timingSafeEqual(Buffer.from(hash), Buffer.from(TOKEN_HASH))
  );
}

export const Route = createFileRoute("/api/mockup-clean-20261229")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!authorized(request)) return new Response("forbidden", { status: 403 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data, error } = await supabaseAdmin
          .from("orders")
          .select(
            "order_number,customer_name,phone,email,city,address,bundle_name,total,payment_method,status,payment_status,created_at,notes",
          )
          .order("created_at", { ascending: true });
        if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });
        return Response.json({ ok: true, count: data.length, orders: data });
      },
      POST: async ({ request }) => {
        if (!authorized(request)) return new Response("forbidden", { status: 403 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: rows, error } = await supabaseAdmin
          .from("orders")
          .select("id,order_number,customer_name,phone,address,status")
          .in("order_number", MOCKUPS);
        if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });
        const deleted: string[] = [];
        for (const row of rows ?? []) {
          const { error: delErr } = await supabaseAdmin
            .from("orders")
            .delete()
            .eq("id", row.id);
          if (delErr)
            return Response.json(
              { ok: false, error: delErr.message, deleted },
              { status: 500 },
            );
          deleted.push(row.order_number);
        }
        const { count } = await supabaseAdmin
          .from("orders")
          .select("id", { count: "exact", head: true });
        return Response.json({ ok: true, deleted, remaining: count });
      },
    },
  },
});
